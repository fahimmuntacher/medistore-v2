import { z } from "zod";
import { idSchema, isoDateTime } from "./common.js";
import {
  prescriptionStatusSchema,
  presignPrescriptionInput,
  submitPrescriptionInput,
} from "./prescription.js";
import { dosageFormSchema, productSummarySchema } from "./product.js";

// Prescription scans: a customer uploads a photo before ordering, the AI service
// reads it, and each line is matched to the catalog. The customer picks what to buy
// and a pharmacist still checks the prescription before anything ships.

export const SCAN_STATUSES = ["processing", "ready", "failed"] as const;
export const scanStatusSchema = z.enum(SCAN_STATUSES);
export type ScanStatus = z.infer<typeof scanStatusSchema>;

/** Below this, a line is shown as uncertain and never preselected. */
export const LOW_CONFIDENCE = 0.75;

/** Where a customer's scans go in the private bucket. */
export function scanKeyPrefix(customerId: string): string {
  return `prescriptions/scans/${customerId}/`;
}

// ─── Writes ──────────────────────────────────────────────────────────────────

export const presignScanInput = presignPrescriptionInput;
export const createScanInput = submitPrescriptionInput;

/** What the pharmacist says a line is. Equal to the reader's values when it got them right. */
export const reviewedLineInput = z.object({
  id: idSchema,
  name: z.string().trim().min(1, "Enter the medicine's name").max(160),
  strength: z
    .string()
    .trim()
    .max(60)
    .nullable()
    .transform((value) => value || null),
});
export type ReviewedLineInput = z.infer<typeof reviewedLineInput>;

// ─── Responses ───────────────────────────────────────────────────────────────

/** "different" is never suggested: the wrong strength is a dosing error, not a near match. */
export const strengthMatchSchema = z.enum(["same", "different", "unknown"]);
export type StrengthMatch = z.infer<typeof strengthMatchSchema>;

const scanLineBase = z.object({
  id: idSchema,
  /** The line exactly as the reader saw it. */
  rawText: z.string(),
  name: z.string(),
  strength: z.string().nullable(),
  dosageForm: dosageFormSchema.nullable(),
  directions: z.string().nullable(),
  /** The reader's own confidence, 0 to 1. */
  confidence: z.number(),
});

export const scanMatchSchema = z
  .object({
    product: productSummarySchema,
    strength: strengthMatchSchema,
    /** True for the one product we'd pick, when a single one clearly fits. */
    suggested: z.boolean(),
  })
  .meta({ id: "ScanMatch" });

export const scanLineSchema = scanLineBase
  .extend({ matches: z.array(scanMatchSchema) })
  .meta({ id: "ScanLine" });
export type ScanLine = z.infer<typeof scanLineSchema>;

export const scanSchema = z.object({
  id: idSchema,
  status: scanStatusSchema,
  fileName: z.string(),
  contentType: z.string(),
  /** "demo" for the sample reader, otherwise the model that read it. */
  reader: z.string().nullable(),
  failureReason: z.string().nullable(),
  lines: z.array(scanLineSchema),
  createdAt: isoDateTime,
});
export type Scan = z.output<typeof scanSchema>;

export const scanSummarySchema = z.object({
  id: idSchema,
  status: scanStatusSchema,
  fileName: z.string(),
  lineCount: z.int(),
  /** The order it was sent with. A scan covers one order. */
  orderNumber: z.string().nullable(),
  prescriptionStatus: prescriptionStatusSchema.nullable(),
  createdAt: isoDateTime,
});
export type ScanSummary = z.output<typeof scanSummarySchema>;

export const scanListSchema = z.object({
  items: z.array(scanSummarySchema.meta({ id: "ScanSummary" })),
});

/** A scanned line as the pharmacist sees it, next to the photo. */
export const reviewScanLineSchema = scanLineBase
  .extend({ reviewedName: z.string().nullable(), reviewedStrength: z.string().nullable() })
  .meta({ id: "ReviewScanLine" });
export type ReviewScanLine = z.infer<typeof reviewScanLineSchema>;
