import { describe, expect, it } from "vitest";
import {
  adminProductListQuery,
  createProductInput,
  formatMoney,
  productListQuery,
  slugify,
  toMinor,
  updateProductInput,
} from "./index.js";

const validProduct = {
  name: "Napa Extra",
  genericName: "Paracetamol + Caffeine",
  dosageForm: "tablet",
  manufacturer: "Beximco Pharmaceuticals",
  description: "For fever and mild to moderate pain.",
  priceMinor: 2500,
  stock: 10,
  categoryId: "0199a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
};

describe("productListQuery", () => {
  it("parses query-string booleans by value, not truthiness", () => {
    const q = productListQuery.parse({ rx: "false", inStock: "true" });
    expect(q).toMatchObject({ rx: false, inStock: true, page: 1, limit: 20, sort: "relevance" });
  });

  it("coerces numbers and caps the page size", () => {
    expect(productListQuery.parse({ page: "3", minPrice: "100" })).toMatchObject({
      page: 3,
      minPrice: 100,
    });
    expect(productListQuery.safeParse({ limit: "500" }).success).toBe(false);
  });
});

describe("adminProductListQuery", () => {
  it("defaults to active products and newest first", () => {
    expect(adminProductListQuery.parse({})).toMatchObject({
      page: 1,
      limit: 20,
      status: "active",
      sort: "newest",
    });
  });

  it("parses query-string booleans and status filters", () => {
    expect(
      adminProductListQuery.parse({ inStock: "true", status: "inactive", page: "3" }),
    ).toMatchObject({ inStock: true, status: "inactive", page: 3 });
  });

  it("rejects invalid statuses", () => {
    expect(adminProductListQuery.safeParse({ status: "archived" }).success).toBe(false);
  });
});

describe("createProductInput", () => {
  it("fills defaults", () => {
    expect(createProductInput.parse(validProduct)).toMatchObject({
      strength: null,
      salePriceMinor: null,
      requiresPrescription: false,
      isActive: true,
      images: [],
    });
  });

  it("rejects a sale price that is not below the price", () => {
    const result = createProductInput.safeParse({ ...validProduct, salePriceMinor: 2500 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["salePriceMinor"]);
  });

  it("rejects image keys that weren't issued by the upload endpoint", () => {
    const result = createProductInput.safeParse({
      ...validProduct,
      images: [{ key: "../private/rx.pdf" }],
    });
    expect(result.success).toBe(false);
  });
});

describe("updateProductInput", () => {
  it("applies no defaults, so omitted fields stay unchanged", () => {
    expect(updateProductInput.parse({ stock: 5 })).toEqual({ stock: 5 });
  });
});

describe("money", () => {
  it("converts between major and minor units without float drift", () => {
    expect(toMinor("19.99")).toBe(1999);
    expect(toMinor(0.1 + 0.2)).toBe(30);
    expect(Number.isNaN(toMinor("abc"))).toBe(true);
  });

  it("formats taka", () => {
    expect(formatMoney(123456)).toBe("৳1,234.56");
  });
});

describe("slugify", () => {
  it("makes URL-safe slugs", () => {
    expect(slugify("  Napa Extra 500mg + Caffeine ")).toBe("napa-extra-500mg-caffeine");
    expect(slugify("Crème Brûlée")).toBe("creme-brulee");
  });
});
