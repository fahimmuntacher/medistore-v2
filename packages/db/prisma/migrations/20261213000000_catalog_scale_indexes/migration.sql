-- Catalog scale: support filter/sort combinations without table scans.
-- The effective-price index uses the same COALESCE expression as product-search.ts.

CREATE INDEX IF NOT EXISTS "product_active_created_at_id_idx"
  ON "product" ("isActive", "createdAt", "id");

CREATE INDEX IF NOT EXISTS "product_active_category_created_at_id_idx"
  ON "product" ("isActive", "categoryId", "createdAt", "id");

CREATE INDEX IF NOT EXISTS "product_active_category_price_idx"
  ON "product" ("isActive", "categoryId", "priceMinor");

CREATE INDEX IF NOT EXISTS "product_active_category_sale_price_idx"
  ON "product" ("isActive", "categoryId", "salePriceMinor");

CREATE INDEX IF NOT EXISTS "product_active_category_stock_idx"
  ON "product" ("isActive", "categoryId", "stock");

CREATE INDEX IF NOT EXISTS "product_active_stock_idx"
  ON "product" ("isActive", "stock");

CREATE INDEX IF NOT EXISTS "product_active_name_idx"
  ON "product" ("isActive", "name", "id");

CREATE INDEX IF NOT EXISTS "product_active_price_idx"
  ON "product" ("isActive", "priceMinor");

CREATE INDEX IF NOT EXISTS "product_active_sale_price_idx"
  ON "product" ("isActive", "salePriceMinor");

CREATE INDEX IF NOT EXISTS "product_active_effective_price_idx"
  ON "product" ("isActive", COALESCE("salePriceMinor", "priceMinor"));

CREATE INDEX IF NOT EXISTS "product_seller_active_idx"
  ON "product" ("sellerId", "isActive");

CREATE INDEX IF NOT EXISTS "category_parent_name_idx"
  ON "category" ("parentId", "name");