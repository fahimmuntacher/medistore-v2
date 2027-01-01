import type { Prisma } from "@medistore/db";
import type {
  Order,
  PrescriptionListQuery,
  PrescriptionReviewItem,
  PrescriptionReviewList,
  PresignPrescriptionInput,
  PrivateUpload,
  ReviewedLineInput,
  SubmitPrescriptionInput,
} from "@medistore/validators";
import { prescriptionKeyPrefix, type reviewPrescriptionInput } from "@medistore/validators";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { z } from "zod";
import type { Env } from "../config/env";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";
import { isStrongMatch, parseCandidates } from "../scans/match";
import { assertUploadedFile } from "../storage/prescription-file";
import { StorageService } from "../storage/storage.service";
import { canMoveOrder } from "./order-state";
import { OrdersService } from "./orders.service";
import { canUploadPrescription, toPrescription } from "./prescription-view";

const reviewInclude = {
  reviewer: { select: { id: true, name: true } },
  scan: { select: { reader: true, lines: { orderBy: { position: "asc" } } } },
  order: {
    select: {
      number: true,
      status: true,
      createdAt: true,
      customer: { select: { id: true, name: true, email: true } },
      items: {
        where: { requiresPrescription: true },
        select: { productId: true, productName: true, quantity: true },
        orderBy: { createdAt: "asc" },
      },
    },
  },
} satisfies Prisma.PrescriptionInclude;

type ReviewRow = Prisma.PrescriptionGetPayload<{ include: typeof reviewInclude }>;

/** Prescription upload (customers) and review (pharmacists and admins). */
@Injectable()
export class PrescriptionsService {
  private readonly logger = new Logger(PrescriptionsService.name);
  private readonly webUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly orders: OrdersService,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.webUrl = config.get("WEB_URL", { infer: true });
  }

  // ─── Customers ─────────────────────────────────────────────────────────────

  async presign(
    userId: string,
    number: string,
    input: PresignPrescriptionInput,
  ): Promise<PrivateUpload> {
    const order = await this.customerOrder(userId, number);
    this.assertCanUpload(order.status, order.latest);
    return this.storage.presignPrescription(prescriptionKeyPrefix(order.id), input);
  }

  /**
   * Records an uploaded file as the order's prescription. The key must sit under
   * this order's prefix and the object must exist, so a customer can't attach
   * someone else's file or a file that was never uploaded.
   */
  async submit(userId: string, number: string, input: SubmitPrescriptionInput): Promise<Order> {
    const order = await this.customerOrder(userId, number);
    const { contentType, size } = await assertUploadedFile(
      this.storage,
      prescriptionKeyPrefix(order.id),
      input.key,
    );

    await this.prisma.$transaction(async (tx) => {
      // Locked so two uploads at once can't both start a review.
      await tx.$queryRaw`SELECT id FROM "order" WHERE id = ${order.id}::uuid FOR UPDATE`;
      const current = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
        select: {
          status: true,
          prescriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
        },
      });
      this.assertCanUpload(current.status, current.prescriptions[0]?.status ?? null);
      await tx.prescription.create({
        data: {
          orderId: order.id,
          customerId: userId,
          key: input.key,
          fileName: input.fileName,
          contentType,
          size,
        },
      });
    });
    return this.orders.getForCustomer(userId, number);
  }

  /** A short-lived link to the customer's own newest prescription file. */
  async customerFileUrl(userId: string, number: string): Promise<string> {
    const row = await this.prisma.prescription.findFirst({
      where: { order: { number, customerId: userId } },
      orderBy: { createdAt: "desc" },
      select: { key: true, fileName: true },
    });
    if (!row) throw new NotFoundException("No prescription on this order");
    return this.storage.privateDownloadUrl(row.key, row.fileName);
  }

  // ─── Reviewers ─────────────────────────────────────────────────────────────

  async list(query: PrescriptionListQuery): Promise<PrescriptionReviewList> {
    const where: Prisma.PrescriptionWhereInput = { status: query.status };
    const [rows, total] = await Promise.all([
      this.prisma.prescription.findMany({
        where,
        include: reviewInclude,
        // Oldest first while waiting (a queue); newest first once decided.
        orderBy: { createdAt: query.status === "pending" ? "asc" : "desc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.prescription.count({ where }),
    ]);
    return {
      items: rows.map(toReviewItem),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async fileUrl(id: string): Promise<string> {
    const row = await this.prisma.prescription.findUnique({
      where: { id },
      select: { key: true, fileName: true },
    });
    if (!row) throw new NotFoundException("Prescription not found");
    return this.storage.privateDownloadUrl(row.key, row.fileName);
  }

  /**
   * Approves or rejects a pending prescription. Approval moves the order on to the
   * sellers; after a rejection the customer can upload a new one.
   */
  async review(
    reviewerId: string,
    id: string,
    input: z.output<typeof reviewPrescriptionInput>,
  ): Promise<PrescriptionReviewItem> {
    const target = await this.prisma.prescription.findUnique({
      where: { id },
      select: { orderId: true },
    });
    if (!target) throw new NotFoundException("Prescription not found");

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "order" WHERE id = ${target.orderId}::uuid FOR UPDATE`;
      const order = await tx.order.findUniqueOrThrow({
        where: { id: target.orderId },
        select: {
          status: true,
          prescriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true } },
        },
      });
      const prescription = await tx.prescription.findUniqueOrThrow({ where: { id } });
      if (prescription.status !== "pending") {
        throw new ConflictException(`This prescription was already ${prescription.status}`);
      }
      if (order.prescriptions[0]?.id !== id) {
        throw new ConflictException("The customer has uploaded a newer prescription");
      }
      if (order.status !== "awaiting_rx") {
        throw new ConflictException("The order is no longer waiting on a prescription");
      }

      if (input.lines) await saveReviewedLines(tx, prescription.scanId, input.lines);

      const approve = input.decision === "approve";
      await tx.prescription.update({
        where: { id },
        data: {
          status: approve ? "approved" : "rejected",
          reviewNote: input.note ?? null,
          reviewerId,
          reviewedAt: new Date(),
        },
      });
      if (approve) {
        if (!canMoveOrder(order.status, "rx_approved")) {
          throw new ConflictException("The order can't be approved now");
        }
        await tx.order.update({ where: { id: target.orderId }, data: { status: "rx_approved" } });
      }
    });

    const row = await this.prisma.prescription.findUniqueOrThrow({
      where: { id },
      include: reviewInclude,
    });
    await this.notifyCustomer(row);
    return toReviewItem(row);
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private async customerOrder(userId: string, number: string) {
    const order = await this.prisma.order.findFirst({
      where: { number, customerId: userId },
      select: {
        id: true,
        status: true,
        prescriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
      },
    });
    if (!order) throw new NotFoundException("Order not found");
    return { id: order.id, status: order.status, latest: order.prescriptions[0]?.status ?? null };
  }

  private assertCanUpload(
    status: Order["status"],
    latest: NonNullable<Order["prescription"]>["status"] | null,
  ) {
    if (canUploadPrescription(status, latest)) return;
    if (latest === "pending") {
      throw new ConflictException("Your prescription is already being reviewed");
    }
    throw new BadRequestException("This order doesn't need a prescription now");
  }

  /** Best effort: the decision stands even if the mail fails. */
  private async notifyCustomer(row: ReviewRow) {
    const { number, customer } = row.order;
    const link = `${this.webUrl}/account/orders/${number}`;
    const approved = row.status === "approved";
    const subject = approved
      ? `Prescription approved for order ${number}`
      : `New prescription needed for order ${number}`;
    const text = approved
      ? `Hi ${customer.name},\n\nYour prescription for order ${number} was approved. The pharmacies will prepare your order now.\n\n${link}\n`
      : `Hi ${customer.name},\n\nWe couldn't accept the prescription you uploaded for order ${number}.\n\nReason: ${row.reviewNote ?? "Not given"}\n\nYou can upload a new one here: ${link}\n`;
    try {
      await this.mail.send({
        to: customer.email,
        subject,
        text,
        html: `<p>${escapeHtml(text).replace(/\n/g, "<br>")}</p>`,
      });
    } catch (error) {
      this.logger.warn(`Could not send "${subject}": ${String(error)}`);
    }
  }
}

/** Records what each line really says. Lines must belong to this prescription's scan. */
async function saveReviewedLines(
  tx: Prisma.TransactionClient,
  scanId: string | null,
  lines: ReviewedLineInput[],
) {
  for (const line of lines) {
    const { count } = scanId
      ? await tx.prescriptionScanLine.updateMany({
          where: { id: line.id, scanId },
          data: { reviewedName: line.name, reviewedStrength: line.strength },
        })
      : { count: 0 };
    if (count === 0) throw new BadRequestException("That line isn't on this prescription");
  }
}

function toReviewItem(row: ReviewRow): PrescriptionReviewItem {
  const { scan } = row;
  const matched = new Set(
    scan?.lines.flatMap((line) =>
      parseCandidates(line.candidates)
        .filter(isStrongMatch)
        .map((candidate) => candidate.productId),
    ),
  );
  return {
    ...toPrescription(row),
    order: {
      number: row.order.number,
      status: row.order.status,
      createdAt: row.order.createdAt,
      customer: row.order.customer,
      rxItems: row.order.items.map(({ productId, productName, quantity }) => ({
        productName,
        quantity,
        onPrescription: scan ? productId !== null && matched.has(productId) : null,
      })),
    },
    scan: scan && {
      reader: scan.reader,
      lines: scan.lines.map((line) => ({
        id: line.id,
        rawText: line.rawText,
        name: line.name,
        strength: line.strength,
        dosageForm: line.dosageForm,
        directions: line.directions,
        confidence: line.confidence,
        reviewedName: line.reviewedName,
        reviewedStrength: line.reviewedStrength,
      })),
    },
    reviewer: row.reviewer,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
