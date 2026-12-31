import { randomUUID } from "node:crypto";
import { DeleteObjectsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { PresignedUpload, PresignImageInput } from "@medistore/validators";
import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Env } from "../config/env";

const EXTENSIONS: Record<PresignImageInput["contentType"], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const UPLOAD_URL_TTL_SECONDS = 5 * 60;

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
