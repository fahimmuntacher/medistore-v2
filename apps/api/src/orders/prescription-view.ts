import type { Prisma } from "@medistore/db";
import type { OrderStatus, Prescription, PrescriptionStatus } from "@medistore/validators";

type PrescriptionRow = Prisma.PrescriptionGetPayload<object>;

/**
 * A customer may upload while the order waits on a prescription and nothing is
 * under review: the first upload, or a new one after a rejection.
 */
export function canUploadPrescription(
  orderStatus: OrderStatus,
  latest: PrescriptionStatus | null,
): boolean {
  return orderStatus === "awaiting_rx" && latest !== "pending" && latest !== "approved";
}

export function toPrescription(row: PrescriptionRow): Prescription {
  return {
    id: row.id,
    status: row.status,
    fileName: row.fileName,
    contentType: row.contentType,
    size: row.size,
    reviewNote: row.reviewNote,
    reviewedAt: row.reviewedAt,
    createdAt: row.createdAt,
  };
}
