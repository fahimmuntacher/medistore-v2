import { describe, expect, it } from "vitest";
import {
  adminBulkProductsInput,
  adminProductImportQuery,
  adminProductListQuery,
  createProductInput,
  formatMoney,
  productCsvRowSchema,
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

describe("productCsvRowSchema", () => {
  const valid = {
    name: "Napa Extra 500mg",
    genericName: "Paracetamol",
    strength: "500mg",
    dosageForm: "tablet",
    manufacturer: "Beximco Pharmaceuticals",
    description: "For fever and mild to moderate pain.",
    price: "5.00",
    salePrice: "",
    stock: "100",
    requiresPrescription: "false",
    categoryPath: "Analgesics / Paracetamol",
    isActive: "true",
  };

  it("normalizes prices, stock, and booleans", () => {
    expect(productCsvRowSchema.parse(valid)).toMatchObject({
      priceMinor: 500,
      salePriceMinor: null,
      stock: 100,
      requiresPrescription: false,
      isActive: true,
      strength: "500mg",
    });
  });

  it("rejects a sale price that is not lower than the price", () => {
    const result = productCsvRowSchema.safeParse({ ...valid, salePrice: "5.00" });
    expect(result.success).toBe(false);
  });

  it("rejects non-numeric stock", () => {
    expect(productCsvRowSchema.safeParse({ ...valid, stock: "many" }).success).toBe(false);
  });
});

describe("adminProductImportQuery", () => {
  it("parses the seller and dry-run flag", () => {
    expect(
      adminProductImportQuery.parse({
        sellerId: "0199a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
        dryRun: "true",
      }),
    ).toMatchObject({ dryRun: true });
  });
});

describe("adminBulkProductsInput", () => {
  const ids = ["0199a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b"];

  it("accepts activation and stock updates", () => {
    expect(adminBulkProductsInput.parse({ ids, action: "activate" })).toMatchObject({
      action: "activate",
    });
    expect(adminBulkProductsInput.parse({ ids, action: "setStock", stock: 12 })).toMatchObject({
      stock: 12,
    });
  });

  it("requires a category for setCategory", () => {
    expect(adminBulkProductsInput.safeParse({ ids, action: "setCategory" }).success).toBe(false);
  });

  it("requires stock for setStock", () => {
    expect(adminBulkProductsInput.safeParse({ ids, action: "setStock" }).success).toBe(false);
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
