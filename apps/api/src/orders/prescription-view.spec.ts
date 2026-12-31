import { describe, expect, it } from "vitest";
import { canUploadPrescription } from "./prescription-view";

describe("canUploadPrescription", () => {
  it("allows a first upload and a new one after a rejection, while the order waits", () => {
    expect(canUploadPrescription("awaiting_rx", null)).toBe(true);
    expect(canUploadPrescription("awaiting_rx", "rejected")).toBe(true);
  });

  it("blocks uploads during a review, after approval, and on orders that don't wait", () => {
    expect(canUploadPrescription("awaiting_rx", "pending")).toBe(false);
    expect(canUploadPrescription("awaiting_rx", "approved")).toBe(false);
    expect(canUploadPrescription("placed", null)).toBe(false);
    expect(canUploadPrescription("rx_approved", "approved")).toBe(false);
    expect(canUploadPrescription("cancelled", "rejected")).toBe(false);
  });
});
