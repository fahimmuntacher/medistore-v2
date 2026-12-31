import { describe, expect, it } from "vitest";
import {
  prescriptionKeyPrefix,
  presignPrescriptionInput,
  reviewPrescriptionInput,
  submitPrescriptionInput,
} from "./index.js";

describe("prescription inputs", () => {
  it("accepts images and PDFs up to 10 MB", () => {
    expect(
      presignPrescriptionInput.safeParse({ contentType: "application/pdf", size: 1 }).success,
    ).toBe(true);
    expect(presignPrescriptionInput.safeParse({ contentType: "image/gif", size: 1 }).success).toBe(
      false,
    );
    expect(
      presignPrescriptionInput.safeParse({ contentType: "image/png", size: 10 * 1024 * 1024 + 1 })
        .success,
    ).toBe(false);
  });

  it("needs a reason to reject, but not to approve", () => {
    expect(reviewPrescriptionInput.parse({ decision: "approve", note: "  " })).toEqual({
      decision: "approve",
    });
    expect(reviewPrescriptionInput.safeParse({ decision: "reject" }).success).toBe(false);
    expect(reviewPrescriptionInput.safeParse({ decision: "reject", note: "   " }).success).toBe(
      false,
    );
    expect(reviewPrescriptionInput.parse({ decision: "reject", note: " Expired " })).toEqual({
      decision: "reject",
      note: "Expired",
    });
  });

  it("trims the file name and keeps keys under each order's prefix", () => {
    expect(submitPrescriptionInput.parse({ key: "k", fileName: "  rx.pdf " }).fileName).toBe(
      "rx.pdf",
    );
    expect(submitPrescriptionInput.safeParse({ key: "k", fileName: "  " }).success).toBe(false);
    expect(prescriptionKeyPrefix("abc")).toBe("prescriptions/abc/");
  });
});
