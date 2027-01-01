import { MAX_PRESCRIPTION_BYTES, PRESCRIPTION_CONTENT_TYPES } from "@medistore/validators";
import { BadRequestException } from "@nestjs/common";
import type { StorageService } from "./storage.service";

/**
 * Checks a presigned prescription upload before it is recorded. The key must sit under
 * `prefix` and the object must exist, so a customer can't attach someone else's file.
 */
export async function assertUploadedFile(
  storage: StorageService,
  prefix: string,
  key: string,
): Promise<{ contentType: string; size: number }> {
  if (!key.startsWith(prefix) || key.includes("..") || key.includes("//")) {
    throw new BadRequestException("That upload doesn't belong here");
  }
  const info = await storage.privateObjectInfo(key);
  if (!info) throw new BadRequestException("The file wasn't uploaded. Try again.");
  if (info.size > MAX_PRESCRIPTION_BYTES) {
    throw new BadRequestException("Prescriptions must be 10 MB or smaller");
  }
  const contentType = info.contentType ?? "";
  if (!(PRESCRIPTION_CONTENT_TYPES as readonly string[]).includes(contentType)) {
    throw new BadRequestException("Upload a JPEG, PNG or WebP image, or a PDF");
  }
  return { contentType, size: info.size };
}
