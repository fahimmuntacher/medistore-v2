import { randomUUID } from "node:crypto";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type {
  PresignedUpload,
  PresignImageInput,
  PresignPrescriptionInput,
  PrivateUpload,
} from "@medistore/validators";
import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Env } from "../config/env";

const EXTENSIONS: Record<PresignImageInput["contentType"], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const PRESCRIPTION_EXTENSIONS: Record<PresignPrescriptionInput["contentType"], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const UPLOAD_URL_TTL_SECONDS = 5 * 60;
/** Signed links to private files are short-lived: long enough to open, not to pass around. */
const DOWNLOAD_URL_TTL_SECONDS = 2 * 60;

export interface PrivateObjectInfo {
  size: number;
  contentType: string | undefined;
}

/** S3-compatible object storage (RustFS in dev, R2/S3 in prod). */
@Injectable()
export class StorageService implements OnModuleDestroy {
  private readonly logger = new Logger(StorageService.name);
  readonly client: S3Client;
  readonly publicBucket: string;
  readonly privateBucket: string;
  private readonly publicBaseUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.client = new S3Client({
      endpoint: config.get("S3_ENDPOINT", { infer: true }),
      region: config.get("S3_REGION", { infer: true }),
      forcePathStyle: true,
      // The SDK otherwise signs a CRC32 of an empty body into presigned PUT URLs,
      // so every browser upload with a real file fails with BadDigest.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: config.get("S3_ACCESS_KEY_ID", { infer: true }),
        secretAccessKey: config.get("S3_SECRET_ACCESS_KEY", { infer: true }),
      },
    });
    this.publicBucket = config.get("S3_PUBLIC_BUCKET", { infer: true });
    this.privateBucket = config.get("S3_PRIVATE_BUCKET", { infer: true });
    this.publicBaseUrl = config.get("S3_PUBLIC_URL", { infer: true });
  }

  publicUrl(key: string): string {
    return `${this.publicBaseUrl}/${key}`;
  }

  /**
   * A presigned PUT for one product image. Content type and length are signed,
   * so the client can't upload something else or something bigger.
   */
  async presignProductImage(sellerId: string, input: PresignImageInput): Promise<PresignedUpload> {
    const key = `products/${sellerId}/${randomUUID()}.${EXTENSIONS[input.contentType]}`;
    const command = new PutObjectCommand({
      Bucket: this.publicBucket,
      Key: key,
      ContentType: input.contentType,
      ContentLength: input.size,
      CacheControl: "public, max-age=31536000, immutable",
    });
    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: UPLOAD_URL_TTL_SECONDS,
      signableHeaders: new Set(["content-type", "content-length", "cache-control"]),
    });
    return {
      key,
      uploadUrl,
      publicUrl: this.publicUrl(key),
      headers: {
        "Content-Type": input.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
      expiresIn: UPLOAD_URL_TTL_SECONDS,
    };
  }

  /** A presigned PUT for one prescription file, into the private bucket under `prefix`. */
  async presignPrescription(
    prefix: string,
    input: PresignPrescriptionInput,
  ): Promise<PrivateUpload> {
    const key = `${prefix}${randomUUID()}.${PRESCRIPTION_EXTENSIONS[input.contentType]}`;
    const command = new PutObjectCommand({
      Bucket: this.privateBucket,
      Key: key,
      ContentType: input.contentType,
      ContentLength: input.size,
    });
    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: UPLOAD_URL_TTL_SECONDS,
      signableHeaders: new Set(["content-type", "content-length"]),
    });
    return {
      key,
      uploadUrl,
      headers: { "Content-Type": input.contentType },
      expiresIn: UPLOAD_URL_TTL_SECONDS,
    };
  }

  /** Size and type of an object in the private bucket, or null if it isn't there. */
  async privateObjectInfo(key: string): Promise<PrivateObjectInfo | null> {
    try {
      const head = await this.client.send(
        new HeadObjectCommand({ Bucket: this.privateBucket, Key: key }),
      );
      return { size: head.ContentLength ?? 0, contentType: head.ContentType };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata
        ?.httpStatusCode;
      if (status === 404 || status === 403) return null;
      throw error;
    }
  }

  /** The bytes of a private object. Callers check its size first. */
  async readPrivateObject(key: string): Promise<Uint8Array> {
    const object = await this.client.send(
      new GetObjectCommand({ Bucket: this.privateBucket, Key: key }),
    );
    if (!object.Body) throw new Error("Empty response from object storage");
    return object.Body.transformToByteArray();
  }

  /** A short-lived link that opens a private file inline under its original name. */
  async privateDownloadUrl(key: string, fileName: string): Promise<string> {
    // Header-safe: printable ASCII without quotes or backslashes.
    const safeName = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.privateBucket,
        Key: key,
        ResponseContentDisposition: `inline; filename="${safeName}"`,
      }),
      { expiresIn: DOWNLOAD_URL_TTL_SECONDS },
    );
  }

  /** Best effort: a failed cleanup only leaves orphaned objects behind. */
  async deletePublicObjects(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    try {
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.publicBucket,
          Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
        }),
      );
    } catch (error) {
      this.logger.warn(`Could not delete ${keys.length} object(s): ${String(error)}`);
    }
  }

  onModuleDestroy() {
    this.client.destroy();
  }
}
