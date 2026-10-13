"use client";

import { Button } from "@medistore/ui/components/button";
import { Checkbox } from "@medistore/ui/components/checkbox";
import { Input } from "@medistore/ui/components/input";
import { Label } from "@medistore/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@medistore/ui/components/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@medistore/ui/components/select";
import { Separator } from "@medistore/ui/components/separator";
import { cn } from "@medistore/ui/lib/utils";
import { DOSAGE_FORMS, type DosageForm } from "@medistore/validators";
import { useQueryStates } from "nuqs";
import { useEffect, useState, useTransition } from "react";
import { shopSearchParams } from "@/lib/search-params";

export interface FilterCategory {
  id: string;
  name: string;
  slug: string;
  productCount: number;
  children: { id: string; name: string; slug: string; productCount: number }[];
}

const ALL = "all";

/** Filter controls bound to the URL; changes re-render the server page. */
export function ShopFilters({ categories }: { categories: FilterCategory[] }) {
  const [isPending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(shopSearchParams, { shallow: false, startTransition });
  // `null` removes a key from the URL (and resets it to its default).
  const update = (patch: { [K in keyof typeof params]?: (typeof params)[K] | null }) =>
    void setParams({ ...patch, page: null });

  // Price inputs apply on submit, not on every keystroke.
  const [minPrice, setMinPrice] = useState(params.minPrice?.toString() ?? "");
  const [maxPrice, setMaxPrice] = useState(params.maxPrice?.toString() ?? "");
  useEffect(() => {
    setMinPrice(params.minPrice?.toString() ?? "");
    setMaxPrice(params.maxPrice?.toString() ?? "");
  }, [params.minPrice, params.maxPrice]);

  const rxValue = params.rx === null ? ALL : params.rx ? "rx" : "otc";

  return (
    <div
      className={cn("space-y-6 transition-opacity", isPending && "opacity-60")}
      aria-busy={isPending}
    >
      <section className="space-y-3">
        <h3 className="font-medium text-sm">Category</h3>
        <RadioGroup
          value={params.category ?? ALL}
          onValueChange={(value) => update({ category: value === ALL ? null : value })}
          className="gap-2"
        >
          <CategoryOption value={ALL} label="All categories" />
          {categories.map((category) => (
            <div key={category.id} className="space-y-2">
              <CategoryOption
                value={category.slug}
                label={category.name}
                count={category.productCount}
              />
              {category.children.map((child) => (
                <CategoryOption
                  key={child.id}
                  value={child.slug}
                  label={child.name}
                  count={child.productCount}
                  className="pl-6"
                />
              ))}
            </div>
          ))}
        </RadioGroup>
      </section>

      <Separator />

      <section className="space-y-3">
        <h3 className="font-medium text-sm">Prescription</h3>
        <RadioGroup
          value={rxValue}
          onValueChange={(value) => update({ rx: value === ALL ? null : value === "rx" })}
          className="gap-2"
        >
          <CategoryOption value={ALL} label="All" />
          <CategoryOption value="otc" label="Over-the-counter" />
          <CategoryOption value="rx" label="Prescription only" />
        </RadioGroup>
      </section>

      <Separator />

      <section className="space-y-3">
        <h3 className="font-medium text-sm">Dosage form</h3>
        <Select
          value={params.form ?? ALL}
          onValueChange={(value) => update({ form: value === ALL ? null : (value as DosageForm) })}
        >
          <SelectTrigger className="w-full" aria-label="Dosage form">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Any form</SelectItem>
            {DOSAGE_FORMS.map((form) => (
              <SelectItem key={form} value={form} className="capitalize">
                {form}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </section>

      <Separator />

      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const toInt = (v: string) =>
            v.trim() === "" ? null : Math.max(0, Math.floor(Number(v)));
          update({ minPrice: toInt(minPrice), maxPrice: toInt(maxPrice) });
        }}
      >
        <h3 className="font-medium text-sm">Price (৳)</h3>
        <div className="flex items-center gap-2">
          <Input
            inputMode="numeric"
            type="number"
            min={0}
            placeholder="Min"
            aria-label="Minimum price in taka"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
          <span className="text-muted-foreground">–</span>
          <Input
            inputMode="numeric"
            type="number"
            min={0}
            placeholder="Max"
            aria-label="Maximum price in taka"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" className="w-full">
          Apply price
        </Button>
      </form>

      <Separator />

      <div className="flex items-center gap-2">
        <Checkbox
          id="in-stock"
          checked={params.inStock}
          onCheckedChange={(checked) => update({ inStock: checked === true ? true : null })}
        />
        <Label htmlFor="in-stock">In stock only</Label>
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="w-full"
        onClick={() =>
          void setParams({
            category: null,
            rx: null,
            form: null,
            minPrice: null,
            maxPrice: null,
            inStock: null,
            page: null,
          })
        }
      >
        Clear filters
      </Button>
    </div>
  );
}

function CategoryOption({
  value,
  label,
  count,
  className,
}: {
  value: string;
  label: string;
  count?: number;
  className?: string;
}) {
  const id = `opt-${value}-${label}`.replace(/\W+/g, "-");
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <RadioGroupItem value={value} id={id} />
      <Label htmlFor={id} className="flex-1 font-normal">
        {label}
      </Label>
      {count !== undefined ? <span className="text-muted-foreground text-xs">{count}</span> : null}
    </div>
  );
}
