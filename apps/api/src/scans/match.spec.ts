import { describe, expect, it } from "vitest";
import {
  type CatalogRow,
  compareStrength,
  nameSimilarity,
  rankProducts,
  suggestedProduct,
  type WrittenLine,
} from "./match";

const row = (
  id: string,
  name: string,
  genericName: string,
  strength: string | null,
  dosageForm: CatalogRow["dosageForm"] = "tablet",
): CatalogRow => ({ id, name, genericName, strength, dosageForm });

const CATALOG = [
  row("napa", "Napa", "Paracetamol", "500 mg"),
  row("napa-extend", "Napa Extend", "Paracetamol (extended release)", "665 mg"),
  row("napa-drops", "Napa Drops", "Paracetamol", "80 mg/ml", "drops"),
  row("amdocal", "Amdocal", "Amlodipine", "5 mg"),
  row("losectil", "Losectil", "Omeprazole", "20 mg", "capsule"),
  row("seclo", "Seclo", "Omeprazole", "20 mg", "capsule"),
  row("gripe", "Gripe Water", "Dill Oil + Sodium Bicarbonate", null, "solution"),
];

const line = (
  name: string,
  strength: string | null = null,
  dosageForm: WrittenLine["dosageForm"] = null,
): WrittenLine => ({ name, strength, dosageForm });

const suggest = (written: WrittenLine) => suggestedProduct(rankProducts(written, CATALOG));

describe("suggestedProduct", () => {
  it("sees through a misread letter", () => {
    expect(suggest(line("Npa", "500 mg", "tablet"))).toBe("napa");
    expect(suggest(line("Amdocl", "5mg", "tablet"))).toBe("amdocal");
  });

  it("never suggests another strength, but still lists the product", () => {
    const candidates = rankProducts(line("Napa", "250 mg"), CATALOG);
    expect(suggestedProduct(candidates)).toBeNull();
    expect(candidates).toContainEqual({ productId: "napa", score: 1, strength: "different" });
  });

  it("leaves the choice open when the strength is missing", () => {
    expect(suggest(line("Napa"))).toBeNull();
  });

  it("leaves the choice open between brands of the same generic", () => {
    const candidates = rankProducts(line("Omeprazole", "20 mg", "capsule"), CATALOG);
    expect(candidates.map((c) => c.productId)).toEqual(["losectil", "seclo"]);
    expect(suggestedProduct(candidates)).toBeNull();
  });

  it("never offers a look-alike generic, even when the real one isn't sold", () => {
    const esomeprazole = row("sergel", "Sergel", "Esomeprazole", "20 mg", "capsule");
    const written = line("Omeprazole", "20 mg", "capsule");
    expect(rankProducts(written, [esomeprazole])).toEqual([]);
    expect(rankProducts(written, [...CATALOG, esomeprazole]).map((c) => c.productId)).toEqual([
      "losectil",
      "seclo",
    ]);
    // One slip in a generic name is still understood.
    expect(
      rankProducts(line("Omeprazol", "20 mg", "capsule"), [...CATALOG, esomeprazole]),
    ).toHaveLength(2);
  });

  it("drops look-alike brands once the name is known exactly", () => {
    const lookalike = row("napo", "Napo", "Something else", "500 mg");
    expect(suggestedProduct(rankProducts(line("Napa", "500 mg"), [...CATALOG, lookalike]))).toBe(
      "napa",
    );
  });

  it("doesn't force a match for an unknown medicine", () => {
    expect(rankProducts(line("Zyrolin", "4 mg"), CATALOG)).toEqual([]);
  });

  it("matches products that have no strength at all", () => {
    expect(suggest(line("Gripe Water"))).toBe("gripe");
  });
});

describe("nameSimilarity", () => {
  it("ignores case and punctuation", () => {
    expect(nameSimilarity("NAPA-Extend", "Napa Extend")).toBe(1);
    expect(nameSimilarity("", "")).toBe(0);
  });
});

describe("compareStrength", () => {
  it.each([
    ["500", "500 mg", "same"],
    ["500mg", "500 mg", "same"],
    ["1 g", "1000 mg", "same"],
    ["500 mcg", "0.5 mg", "same"],
    ["20,000 IU", "20000 IU", "same"],
    ["500 mg", "500 mg + 65 mg", "different"],
    ["500 mcg", "500 mg", "different"],
    ["5 mg", "50 mg", "different"],
    [null, "5 mg", "unknown"],
    ["forte", "5 mg", "unknown"],
    [null, null, "same"],
  ])("%s against %s is %s", (written, product, expected) => {
    expect(compareStrength(written, product)).toBe(expected);
  });
});
