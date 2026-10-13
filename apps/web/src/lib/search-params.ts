import { DOSAGE_FORMS, PRODUCT_SORTS } from "@medistore/validators";
import {
  createSearchParamsCache,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from "nuqs/server";

/** Shop filters live in the URL; shared by the server page and the client filter UI. */
export const shopSearchParams = {
  q: parseAsString.withDefault(""),
  category: parseAsString,
  /** Taka (major units) in the URL; converted to paisa for the API. */
  minPrice: parseAsInteger,
  maxPrice: parseAsInteger,
  rx: parseAsBoolean,
  inStock: parseAsBoolean.withDefault(false),
  form: parseAsStringLiteral(DOSAGE_FORMS),
  sort: parseAsStringLiteral(PRODUCT_SORTS).withDefault("relevance"),
  page: parseAsInteger.withDefault(1),
};

export const shopSearchParamsCache = createSearchParamsCache(shopSearchParams);
