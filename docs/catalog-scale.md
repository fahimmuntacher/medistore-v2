# Catalog scale plan

The storefront and admin catalog already paginate server-side and use Postgres
full-text/trigram search. This note keeps the next large-catalog changes
deliberate instead of letting the UI load thousands of rows at once.

## Current foundation

- `Product` and `Category` are normalised; categories are two-level with a
  nullable `parentId`.
- Product search uses a maintained `search` text column and a trigram index on
  `name`.
- Shop pages paginate with `page`/`limit` (default 20) and filter by category,
  price, prescription flag, stock, dosage form, and sort order.
- The admin catalog uses the same filters and adds active/inactive/all status.
  The newest migration adds composite indexes for the common filter/sort
  combinations, including an effective-price expression index.

## Implemented in this step

- Admin bulk edit: `PATCH /api/v1/admin/products/bulk` activates/deactivates up
  to 500 IDs or moves them to a category / sets stock in one call. The admin
  page supports select-all/current-page and a persistent selection bar.
- CSV import: validates a narrow schema, resolves nested category paths,
  detects duplicates by name/generic name/manufacturer/strength, and offers a
  dry run. A commit is transactional and returns total/valid/created/invalid
  counts. See `docs/product-import.csv` for the column order.

## What changes when the catalog reaches thousands of SKUs

### Data model

- Add a stable `sku` and optional `barcode` with unique indexes; these are the
  keys for supplier files and warehouse/scanning.
- Keep category hierarchy explicit, but add a materialised `path` (for example
  `vitamins/b-complex`) or closure columns for tree/filter queries once the
  category tree is deep or wide. A recursive CTE is fine for small trees.
- Consider a `category_id` denormalisation on products if filtering by a
  subcategory and its descendants becomes a hot path; the current recursive
  query handles normal category sizes.
- Separate stock from `stock` if you need reservations, batches, expiry dates,
  or per-location inventory. For a single warehouse, keep `stock` and add
  reserved/held counts before adding full inventory tables.
- Add supplier/manufacturer and unit/package fields if catalog imports need
  them; the current `manufacturer` is text.

### Query strategy

- Shop/SEO pages: keep offset pagination; users and search engines expect page
  numbers and stable URLs. Add a stable `createdAt`/`id` tie-breaker (already in
  the indexes).
- Admin bulk work and infinite scroll: switch to keyset pagination
  (`WHERE (sortValue, id) < (lastSortValue, lastId) ORDER BY ... LIMIT n`).
  Offset pages get slower as the catalog and page depth grow.
- Avoid `COUNT(*)` on very large tables for every admin view. Use an exact count
  for small filtered sets and an approximate count or "load more" for huge
  catalogs.
- Keep the `search` column updated in the same transaction as product writes.
  If search quality outgrows Postgres, move to Meilisearch/OpenSearch and use
  Postgres as the source of truth.

### Admin operations

- Server-side filters/pagination are in place. Bulk select, status, category,
  and stock edits are implemented; per-product price edits, duplicate product,
  and archive (soft-delete) remain.
- CSV import: implemented with a narrow schema, dry run, category path
  resolution, duplicate detection, and a transaction. Remaining: asynchronous
  progress for very large files and a downloadable error report.
- Images: upload through presigned URLs, generate thumbnails/derivatives, and
  serve them through a CDN. Never expose prescription files publicly; keep those
  in a separate private bucket/prefix with short-lived signed URLs.

### Performance and operations

- Use a managed Postgres connection pooler in front of the API; keep migrations
  as a separate deploy step with a backup.
- Add slow-query logging and monitor `product` scans, index usage, and API p95
  latency. The composite indexes target the shop/admin filter/sort combinations.
- Cache category/catalog metadata where appropriate, but invalidate on product
  writes. Do not cache authorization decisions.
- Backups, point-in-time recovery, and a tested restore are part of "thousands
  of medicines" because a bad import or migration is the realistic failure mode.

## Rollout order

1. Indexes + admin catalog browsing (done in this change).
2. Bulk actions and CSV import with dry-run/validation (done in this step).
3. Keyset pagination for admin/infinite scroll and optional approximate counts.
4. Materialised category paths / inventory reservations only after the real
   catalog shape and import volume are known.