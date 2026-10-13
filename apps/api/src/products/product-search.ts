import { Prisma } from "@medistore/db";
import type { ProductListQuery } from "@medistore/validators";

export interface ProductScope {
  /** Only this seller's products. */
  sellerId?: string;
  /** Include deactivated products (seller dashboards). */
  includeInactive?: boolean;
}

// The catalog query in SQL: full-text search (generated `search` tsvector) with a
// trigram fallback for partial and misspelled names, plus filters and sorting.
// Prisma's query builder can't express either, so this returns one page of ids.

const effectivePrice = Prisma.sql`COALESCE(p."salePriceMinor", p."priceMinor")`;

function tsQuery(q: string) {
  return Prisma.sql`(websearch_to_tsquery('simple', ${q}) || websearch_to_tsquery('english', ${q}))`;
}

function nameSimilarity(q: string) {
  return Prisma.sql`GREATEST(word_similarity(${q}, p."name"), word_similarity(${q}, p."genericName"))`;
}

export function productWhere(query: ProductListQuery, scope: ProductScope): Prisma.Sql {
  const conditions: Prisma.Sql[] = [];

  if (!scope.includeInactive) conditions.push(Prisma.sql`p."isActive" = true`);
  if (scope.sellerId) conditions.push(Prisma.sql`p."sellerId" = ${scope.sellerId}`);
  if (query.q) {
    conditions.push(
      Prisma.sql`(p."search" @@ ${tsQuery(query.q)} OR ${nameSimilarity(query.q)} >= 0.45)`,
    );
  }
  if (query.category) {
    conditions.push(Prisma.sql`p."categoryId" IN (
      WITH RECURSIVE tree AS (
        SELECT c.id FROM category c WHERE c.slug = ${query.category}
        UNION ALL
        SELECT child.id FROM category child JOIN tree ON child."parentId" = tree.id
      )
      SELECT id FROM tree
    )`);
  }
  if (query.minPrice !== undefined)
    conditions.push(Prisma.sql`${effectivePrice} >= ${query.minPrice}`);
  if (query.maxPrice !== undefined)
    conditions.push(Prisma.sql`${effectivePrice} <= ${query.maxPrice}`);
  if (query.rx !== undefined) conditions.push(Prisma.sql`p."requiresPrescription" = ${query.rx}`);
  if (query.inStock) conditions.push(Prisma.sql`p."stock" > 0`);
  if (query.form) conditions.push(Prisma.sql`p."dosageForm" = ${query.form}::"DosageForm"`);

  return conditions.length ? Prisma.join(conditions, " AND ") : Prisma.sql`TRUE`;
}

export function productOrderBy(query: ProductListQuery): Prisma.Sql {
  switch (query.sort) {
    case "price_asc":
      return Prisma.sql`${effectivePrice} ASC, p."id" ASC`;
    case "price_desc":
      return Prisma.sql`${effectivePrice} DESC, p."id" ASC`;
    case "name_asc":
      return Prisma.sql`p."name" ASC, p."id" ASC`;
    case "relevance":
      if (query.q) {
        return Prisma.sql`(ts_rank_cd(p."search", ${tsQuery(query.q)}) + ${nameSimilarity(query.q)}) DESC, p."createdAt" DESC, p."id" ASC`;
      }
      return Prisma.sql`p."createdAt" DESC, p."id" ASC`;
    case "newest":
      return Prisma.sql`p."createdAt" DESC, p."id" ASC`;
  }
}
