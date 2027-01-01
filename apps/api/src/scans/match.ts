import type { DosageForm, StrengthMatch } from "@medistore/validators";
import { strengthMatchSchema } from "@medistore/validators";
import { z } from "zod";

// Ranks catalog products against one line of a prescription. Pure functions: the SQL
// query only narrows the catalog down, and every decision about a match is made here.

const candidateSchema = z.object({
  productId: z.string(),
  /** How close the names are, 0 to 1. */
  score: z.number(),
  strength: strengthMatchSchema,
});
/** A match as stored on the line. Products are loaded fresh, so prices and stock are current. */
export type Candidate = z.infer<typeof candidateSchema>;

export function parseCandidates(value: unknown): Candidate[] {
  return z.array(candidateSchema).parse(value);
}

export interface WrittenLine {
  name: string;
  strength: string | null;
  dosageForm: DosageForm | null;
}

export interface CatalogRow {
  id: string;
  name: string;
  genericName: string;
  strength: string | null;
  dosageForm: DosageForm;
}

const MAX_CANDIDATES = 5;
/** Names less alike than this aren't worth showing. */
const MIN_SCORE = 0.6;
/** Names at least this alike count as the same medicine (one slip in a short name). */
const STRONG_SCORE = 0.7;
/** The best match must beat the next by this much to be suggested. */
const CLEAR_LEAD = 0.05;
const WRONG_FORM_PENALTY = 0.15;
/**
 * Different drugs have look-alike generic names (omeprazole and esomeprazole are 83%
 * alike), so a generic name has to be almost exact where a brand name may be misread.
 */
const MIN_GENERIC_SIMILARITY = 0.9;

export function rankProducts(line: WrittenLine, rows: CatalogRow[]): Candidate[] {
  const named = rows.map((row) => ({ row, name: productSimilarity(line.name, row) }));
  // A name we know exactly was read correctly, so its look-alikes aren't options.
  const exact = named.filter(({ name }) => name === 1);
  return (exact.length > 0 ? exact : named)
    .map(({ row, name }) => {
      const wrongForm = line.dosageForm !== null && line.dosageForm !== row.dosageForm;
      return {
        productId: row.id,
        score: Math.max(0, name - (wrongForm ? WRONG_FORM_PENALTY : 0)),
        strength: compareStrength(line.strength, row.strength),
      };
    })
    .filter((candidate) => candidate.score >= MIN_SCORE)
    .sort(
      (a, b) =>
        Number(a.strength === "different") - Number(b.strength === "different") ||
        b.score - a.score ||
        a.productId.localeCompare(b.productId),
    )
    .slice(0, MAX_CANDIDATES);
}

function productSimilarity(written: string, row: CatalogRow): number {
  const generic = nameSimilarity(written, row.genericName);
  return Math.max(
    nameSimilarity(written, row.name),
    generic >= MIN_GENERIC_SIMILARITY ? generic : 0,
  );
}

/** Close enough to treat as what was prescribed: the same name and the same strength. */
export function isStrongMatch(candidate: Candidate): boolean {
  return candidate.score >= STRONG_SCORE && candidate.strength === "same";
}

/** The one product to preselect, or null when none fits or several fit equally well. */
export function suggestedProduct(candidates: Candidate[]): string | null {
  const [best, next] = candidates.filter(isStrongMatch);
  if (!best) return null;
  if (next && best.score - next.score < CLEAR_LEAD) return null;
  return best.productId;
}

/** 1 for equal names, falling by one letter's share for every letter that differs. */
export function nameSimilarity(a: string, b: string): number {
  const left = normaliseName(a);
  const right = normaliseName(b);
  const longest = Math.max(left.length, right.length);
  return longest === 0 ? 0 : 1 - editDistance(left, right) / longest;
}

function normaliseName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Levenshtein distance, keeping only the previous row. */
function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

/**
 * Doctors often write "500" for "500 mg", so a missing unit still matches. A missing
 * strength does not: the customer has to choose.
 */
export function compareStrength(written: string | null, product: string | null): StrengthMatch {
  if (!written && !product) return "same";
  if (!written || !product) return "unknown";
  const left = parseAmounts(written);
  const right = parseAmounts(product);
  if (left.length === 0 || right.length === 0) return "unknown";
  const same =
    left.length === right.length &&
    left.every((amount, i) => {
      const other = right[i];
      if (!other) return false;
      // Without a unit, compare against the number printed on the pack.
      if (!amount.unit || !other.unit) return amount.written === other.written;
      return amount.unit === other.unit && Math.abs(amount.value - other.value) < 1e-9;
    });
  return same ? "same" : "different";
}

interface Amount {
  written: number;
  value: number;
  unit: string | null;
}

/** Units that convert into each other, as [base unit, factor]. */
const UNITS: Record<string, [string, number]> = {
  g: ["mg", 1000],
  gm: ["mg", 1000],
  mg: ["mg", 1],
  mcg: ["mg", 0.001],
  µg: ["mg", 0.001],
  ml: ["ml", 1],
  iu: ["iu", 1],
  "%": ["%", 1],
};

/** "500 mg + 65 mg" → two amounts; "120 mg/5 ml" → two amounts. */
function parseAmounts(value: string): Amount[] {
  const matches = value
    .toLowerCase()
    .replace(/(\d),(?=\d{3})/g, "$1")
    .matchAll(/(\d+(?:\.\d+)?)\s*([a-zµ%]+)?/g);
  return [...matches].map(([, digits, unit]) => {
    const written = Number(digits);
    const known = unit ? UNITS[unit] : undefined;
    return {
      written,
      value: written * (known?.[1] ?? 1),
      unit: known?.[0] ?? unit ?? null,
    };
  });
}
