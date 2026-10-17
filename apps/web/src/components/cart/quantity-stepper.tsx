"use client";

import { Button } from "@medistore/ui/components/button";
import { Minus, Plus } from "lucide-react";

export function QuantityStepper({
  value,
  max,
  onChange,
  disabled,
  label,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  /** What is being counted, for screen readers. */
  label: string;
}) {
  return (
    <div className="inline-flex items-center rounded-md border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8"
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
        aria-label={`Decrease ${label}`}
      >
        <Minus />
      </Button>
      <output className="w-8 text-center text-sm tabular-nums" aria-label={label}>
        {value}
      </output>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        aria-label={`Increase ${label}`}
      >
        <Plus />
      </Button>
    </div>
  );
}
