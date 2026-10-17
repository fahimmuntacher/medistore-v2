import { describe, expect, it } from "vitest";
import { addressInput, bdPhoneSchema, menuUrlSchema, priceLines, reviewerName } from "./index.js";

describe("priceLines", () => {
  const shipping = { flatMinor: 6000, freeOverMinor: 100000 };

  it("totals list price, sale savings and the flat delivery charge", () => {
    const totals = priceLines(
      [
        { listPriceMinor: 2500, unitPriceMinor: 2500, quantity: 2 },
        { listPriceMinor: 10000, unitPriceMinor: 9000, quantity: 1 },
      ],
      shipping,
    );
    expect(totals).toEqual({
      subtotalMinor: 15000,
      discountMinor: 1000,
      shippingMinor: 6000,
      totalMinor: 20000,
    });
  });

  it("ships free once the sale-aware item total reaches the threshold", () => {
    const below = priceLines(
      [{ listPriceMinor: 110000, unitPriceMinor: 99999, quantity: 1 }],
      shipping,
    );
    expect(below.shippingMinor).toBe(6000);
    const at = priceLines(
      [{ listPriceMinor: 110000, unitPriceMinor: 100000, quantity: 1 }],
      shipping,
    );
    expect(at.shippingMinor).toBe(0);
    expect(at.totalMinor).toBe(100000);
  });

  it("charges nothing for an empty cart and never ships free when the threshold is off", () => {
    expect(priceLines([], shipping).totalMinor).toBe(0);
    const line = { listPriceMinor: 900000, unitPriceMinor: 900000, quantity: 1 };
    expect(priceLines([line], { flatMinor: 5000, freeOverMinor: null }).shippingMinor).toBe(5000);
  });
});

describe("bdPhoneSchema", () => {
  it("normalises Bangladeshi mobile numbers to 01XXXXXXXXX", () => {
    expect(bdPhoneSchema.parse("+880 1711-000000")).toBe("01711000000");
    expect(bdPhoneSchema.parse("8801911223344")).toBe("01911223344");
    expect(bdPhoneSchema.parse("01811 223344")).toBe("01811223344");
  });

  it("rejects landlines and short numbers", () => {
    expect(bdPhoneSchema.safeParse("0211223344").success).toBe(false);
    expect(bdPhoneSchema.safeParse("0171100000").success).toBe(false);
  });
});

describe("addressInput", () => {
  it("drops empty optional fields", () => {
    const parsed = addressInput.parse({
      label: "",
      recipient: "Rahim Uddin",
      phone: "01711000000",
      line1: "House 12, Road 5",
      line2: "",
      area: "Dhanmondi",
      city: "Dhaka",
      postalCode: "",
    });
    expect(parsed).toMatchObject({ label: undefined, line2: undefined, postalCode: undefined });
    expect(parsed.isDefault).toBe(false);
  });
});

describe("menuUrlSchema", () => {
  it("accepts site paths and http(s) URLs only", () => {
    expect(menuUrlSchema.safeParse("/shop?rx=false").success).toBe(true);
    expect(menuUrlSchema.safeParse("https://dgda.gov.bd").success).toBe(true);
    expect(menuUrlSchema.safeParse("//evil.example").success).toBe(false);
    expect(menuUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
  });
});

describe("reviewerName", () => {
  it("shows the first name and last initial", () => {
    expect(reviewerName("Rahim Uddin Khan")).toBe("Rahim K.");
    expect(reviewerName("Nadia")).toBe("Nadia");
    expect(reviewerName("  ")).toBe("Customer");
  });
});
