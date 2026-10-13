"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@medistore/ui/components/select";
import type { ProductSort } from "@medistore/validators";
import { useQueryStates } from "nuqs";
import { shopSearchParams } from "@/lib/search-params";

const LABELS: Record<ProductSort, string> = {
  relevance: "Best match",
  newest: "Newest",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  name_asc: "Name: A to Z",
};

export function SortSelect() {
  const [{ sort }, setParams] = useQueryStates(
    { sort: shopSearchParams.sort, page: shopSearchParams.page },
    { shallow: false },
  );
  return (
    <Select
      value={sort}
      onValueChange={(value) => void setParams({ sort: value as ProductSort, page: null })}
    >
      <SelectTrigger className="w-48" aria-label="Sort products">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {Object.entries(LABELS).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
