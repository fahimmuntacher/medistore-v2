import {
  MAX_PRESCRIPTION_BYTES,
  PRESCRIPTION_CONTENT_TYPES,
  type PrescriptionContentType,
  type PrivateUpload,
} from "@medistore/validators";

/** Why a file can't be used as a prescription, or null when it can. */
export function prescriptionFileProblem(file: File): string | null {
  if (!PRESCRIPTION_CONTENT_TYPES.includes(file.type as PrescriptionContentType)) {
    return "Use a JPEG, PNG or WebP photo, or a PDF";
  }
  if (file.size > MAX_PRESCRIPTION_BYTES) return "Prescriptions must be 10 MB or smaller";
  return null;
}

/** Sends a file straight to object storage with a presigned upload. */
export async function putFile(upload: PrivateUpload, file: File): Promise<void> {
  const response = await fetch(upload.uploadUrl, {
    method: "PUT",
    headers: upload.headers,
    body: file,
  });
  if (!response.ok) throw new Error(`Upload failed (${response.status})`);
}
