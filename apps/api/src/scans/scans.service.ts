import { Prisma } from "@medistore/db";
import type {
  PresignPrescriptionInput,
  PrivateUpload,
  Scan,
  ScanSummary,
  SubmitPrescriptionInput,
} from "@medistore/validators";
import { scanKeyPrefix } from "@medistore/validators";
import { HttpException, HttpStatus, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ProductsService } from "../products/products.service";
import { assertUploadedFile } from "../storage/prescription-file";
import { StorageService } from "../storage/storage.service";
import {
  type Candidate,
  type CatalogRow,
  parseCandidates,
  rankProducts,
  suggestedProduct,
  type WrittenLine,
} from "./match";
import { ReaderService, UnreadablePrescriptionError } from "./reader.service";

const LIST_SIZE = 10;
/** Reading costs money once a real model does it, so each customer gets a fair share. */
const SCANS_PER_HOUR = 20;
const HOUR_MS = 60 * 60 * 1000;
/** Longer than the reader's own timeout: a scan still processing after this was interrupted. */
const STALE_MS = 2 * 60 * 1000;
/** How many catalog rows SQL hands to the ranking in match.ts. */
const SHORTLIST = 40;

const scanInclude = {
  lines: { orderBy: { position: "asc" } },
} satisfies Prisma.PrescriptionScanInclude;
type ScanRow = Prisma.PrescriptionScanGetPayload<{ include: typeof scanInclude }>;

/** Reads prescriptions through the AI service and matches their lines to the catalog. */
@Injectable()
export class ScansService {
  private readonly logger = new Logger(ScansService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly products: ProductsService,
    private readonly reader: ReaderService,
  ) {}

  presign(userId: string, input: PresignPrescriptionInput): Promise<PrivateUpload> {
    return this.storage.presignPrescription(scanKeyPrefix(userId), input);
  }

  /** Records the scan and answers at once; reading carries on in the background. */
  async create(userId: string, input: SubmitPrescriptionInput): Promise<Scan> {
    const recent = await this.prisma.prescriptionScan.count({
      where: { customerId: userId, createdAt: { gt: new Date(Date.now() - HOUR_MS) } },
    });
    if (recent >= SCANS_PER_HOUR) {
      throw new HttpException(
        "You've scanned a lot of prescriptions. Try again in an hour.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const { contentType, size } = await assertUploadedFile(
      this.storage,
      scanKeyPrefix(userId),
      input.key,
    );
    const row = await this.prisma.prescriptionScan.create({
      data: { customerId: userId, key: input.key, fileName: input.fileName, contentType, size },
      include: scanInclude,
    });
    void this.process(row.id, input.key, contentType);
    return this.toScan(row);
  }

  async list(userId: string): Promise<{ items: ScanSummary[] }> {
    await this.failStale(userId);
    const rows = await this.prisma.prescriptionScan.findMany({
      where: { customerId: userId },
      orderBy: { createdAt: "desc" },
      take: LIST_SIZE,
      include: {
        _count: { select: { lines: true } },
        prescription: { select: { status: true, order: { select: { number: true } } } },
      },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        status: row.status,
        fileName: row.fileName,
        lineCount: row._count.lines,
        orderNumber: row.prescription?.order.number ?? null,
        prescriptionStatus: row.prescription?.status ?? null,
        createdAt: row.createdAt,
      })),
    };
  }

  async get(userId: string, id: string): Promise<Scan> {
    await this.failStale(userId);
    const row = await this.prisma.prescriptionScan.findFirst({
      where: { id, customerId: userId },
      include: scanInclude,
    });
    if (!row) throw new NotFoundException("Scan not found");
    return this.toScan(row);
  }

  async fileUrl(userId: string, id: string): Promise<string> {
    const row = await this.prisma.prescriptionScan.findFirst({
      where: { id, customerId: userId },
      select: { key: true, fileName: true },
    });
    if (!row) throw new NotFoundException("Scan not found");
    return this.storage.privateDownloadUrl(row.key, row.fileName);
  }

  // ─── Reading ───────────────────────────────────────────────────────────────

  /** Never throws: nobody awaits it, so every outcome is written to the scan. */
  private async process(id: string, key: string, contentType: string): Promise<void> {
    try {
      const content = await this.storage.readPrivateObject(key);
      const reading = await this.reader.read(content, contentType);
      const lines = await Promise.all(
        reading.lines.map(async (line, position) => ({
          ...line,
          position,
          candidates: (await this.match(line)) satisfies Prisma.InputJsonValue,
        })),
      );
      await this.prisma.prescriptionScan.update({
        where: { id, status: "processing" },
        data: { status: "ready", reader: reading.reader, lines: { create: lines } },
      });
    } catch (error) {
      const unreadable = error instanceof UnreadablePrescriptionError;
      // The prescription itself never goes to the logs.
      if (!unreadable) this.logger.error(`Scan ${id} failed: ${String(error)}`);
      await this.fail(
        { id },
        unreadable ? error.message : "We couldn't read this prescription just now. Try again.",
      ).catch((failure) => this.logger.error(`Scan ${id} left unfinished: ${String(failure)}`));
    }
  }

  /** Trigram similarity picks a shortlist; match.ts makes the decision. */
  private async match(line: WrittenLine): Promise<Candidate[]> {
    const similarity = Prisma.sql`GREATEST(similarity(p."name", ${line.name}), similarity(p."genericName", ${line.name}))`;
    const rows = await this.prisma.$queryRaw<CatalogRow[]>`
      SELECT p."id", p."name", p."genericName", p."strength", p."dosageForm"::text AS "dosageForm"
      FROM product p
      WHERE p."isActive" = true AND ${similarity} > 0.1
      ORDER BY ${similarity} DESC, p."id" ASC
      LIMIT ${SHORTLIST}`;
    return rankProducts(line, rows);
  }

  /** A restart loses scans in progress. Fail them, so the customer isn't left waiting. */
  private failStale(userId: string) {
    return this.fail(
      { customerId: userId, createdAt: { lt: new Date(Date.now() - STALE_MS) } },
      "Reading this prescription was interrupted. Try again.",
    );
  }

  private fail(where: Prisma.PrescriptionScanWhereInput, failureReason: string) {
    return this.prisma.prescriptionScan.updateMany({
      where: { ...where, status: "processing" },
      data: { status: "failed", failureReason },
    });
  }

  private async toScan(row: ScanRow): Promise<Scan> {
    const lines = row.lines.map((line) => ({ ...line, found: parseCandidates(line.candidates) }));
    const summaries = await this.products.summaries([
      ...new Set(lines.flatMap((line) => line.found.map((candidate) => candidate.productId))),
    ]);
    return {
      id: row.id,
      status: row.status,
      fileName: row.fileName,
      contentType: row.contentType,
      reader: row.reader,
      failureReason: row.failureReason,
      createdAt: row.createdAt,
      lines: lines.map((line) => {
        const suggested = suggestedProduct(line.found);
        return {
          id: line.id,
          rawText: line.rawText,
          name: line.name,
          strength: line.strength,
          dosageForm: line.dosageForm,
          directions: line.directions,
          confidence: line.confidence,
          matches: line.found.flatMap(({ productId, strength }) => {
            const product = summaries.get(productId);
            return product?.isActive
              ? [{ product, strength, suggested: productId === suggested }]
              : [];
          }),
        };
      }),
    };
  }
}
