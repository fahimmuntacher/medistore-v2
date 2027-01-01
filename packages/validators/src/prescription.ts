import { z } from "zod";
import { idSchema, isoDateTime, paginationQuery } from "./common.js";

// Prescriptions: the customer uploads one for an order with Rx items, a pharmacist
// (or admin) approves or rejects it, and only an approved order reaches the sellers.

export const PRESCRIPTION_STATUSES = ["pending", "approved", "rejected"] as const;
export const prescriptionStatusSchema = z.enum(PRESCRIPTION_STATUSES);
export type PrescriptionStatus = z.infer<typeof prescriptionStatusSchema>;

export const PRESCRIPTION_STATUS_LABELS: Record<PrescriptionStatus, string> = {
  pending: "Under review",
  approved: "Approved",
  rejected: "Rejected",
};

export const PRESCRIPTION_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
export type PrescriptionContentType = (typeof PRESCRIPTION_CONTENT_TYPES)[number];
export const MAX_PRESCRIPTION_BYTES = 10 * 1024 * 1024;

/** Where an order's prescription files go in the private bucket. */
export function prescriptionKeyPrefix(orderId: string): string {
  return `prescriptions/${orderId}/`;
}

// ─── Writes ──────────────────────────────────────────────────────────────────

export const presignPrescriptionInput = z.object({
  contentType: z.enum(PRESCRIPTION_CONTENT_TYPES),
  size: z.int().positive().max(MAX_PRESCRIPTION_BYTES, "Prescriptions must be 10 MB or smaller"),
});
export type PresignPrescriptionInput = z.infer<typeof presignPrescriptionInput>;

/** A presigned PUT into the private bucket (no public URL: the file is never public). */
export const privateUploadSchema = z.object({
  key: z.string(),
  uploadUrl: z.string(),
  /** Headers the PUT must send exactly as given (they are part of the signature). */
  headers: z.record(z.string(), z.string()),
  expiresIn: z.int(),
});
export type PrivateUpload = z.infer<typeof privateUploadSchema>;

/** Confirms an upload: the key from the presign step and the file's own name. */
export const submitPrescriptionInput = z.object({
  key: z.string().trim().min(1).max(300),
  fileName: z.string().trim().min(1).max(200),
});
export type SubmitPrescriptionInput = z.infer<typeof submitPrescriptionInput>;

export const reviewPrescriptionFields = z.object({
  decision: z.enum(["approve", "reject"]),
  /** Shown to the customer. Required when rejecting, so they know what to fix. */
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value) => value || undefined),
});

/** Arguments for `.refine()` on a schema with the fields above. */
export const rejectionNeedsNote: [
  (value: { decision: "approve" | "reject"; note?: string | undefined }) => boolean,
  { message: string; path: string[] },
] = [
  (value) => value.decision === "approve" || value.note !== undefined,
  { message: "Tell the customer why the prescription was rejected", path: ["note"] },
];

// ─── Queries ─────────────────────────────────────────────────────────────────

export const prescriptionListQuery = paginationQuery.extend({
  status: prescriptionStatusSchema.default("pending"),
});
export type PrescriptionListQuery = z.infer<typeof prescriptionListQuery>;

// ─── Responses ───────────────────────────────────────────────────────────────

/** A prescription as the customer and reviewers see it. The file opens through its own endpoint. */
export const prescriptionBaseSchema = z.object({
  id: idSchema,
  status: prescriptionStatusSchema,
  fileName: z.string(),
  contentType: z.string(),
  size: z.int(),
  reviewNote: z.string().nullable(),
  reviewedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
});
export const prescriptionSchema = prescriptionBaseSchema.meta({ id: "Prescription" });
export type Prescription = z.output<typeof prescriptionSchema>;
