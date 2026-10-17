"use client";

import { cn } from "@medistore/ui/lib/utils";
import { formatMoney } from "@medistore/validators";
import { useState } from "react";

interface Point {
  date: string;
  salesMinor: number;
  orders: number;
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const dayLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const fullDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** 0 / ৳5K / ৳10K… — a round top value and four even steps. */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1, 2, 3, 4].map((i) => i * 2500);
  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * magnitude >= rough) ?? 10) * magnitude;
  return [0, 1, 2, 3, 4].map((i) => i * step);
}

const takaCompact = (minor: number) => `৳${compact.format(minor / 100)}`;

/** Daily sales as columns: one hue, hover tooltip, and a table view for screen readers. */
export function SalesChart({ points }: { points: Point[] }) {
  const [active, setActive] = useState<number | null>(null);
  const ticks = niceTicks(Math.max(...points.map((p) => p.salesMinor)));
  const top = ticks[ticks.length - 1] ?? 1;
  const hovered = active === null ? null : points[active];
  const labelEvery = Math.ceil(points.length / 6);

  return (
    <figure className="space-y-2">
      <div className="flex gap-2">
        {/* Y axis */}
        <div className="relative h-52 w-12 shrink-0 text-right text-muted-foreground text-xs tabular-nums">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2"
              style={{ bottom: `${(tick / top) * 100}%` }}
            >
              {takaCompact(tick)}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Gridlines */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-52" aria-hidden>
            {ticks.map((tick) => (
              <div
                key={tick}
                className="absolute inset-x-0 border-border border-t"
                style={{ bottom: `${(tick / top) * 100}%` }}
              />
            ))}
          </div>

          {/* Columns: the whole slot is the hover/focus target, the bar stays thin. */}
          <div className="relative flex h-52 items-end gap-0.5">
            {points.map((point, index) => (
              <button
                key={point.date}
                type="button"
                className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center focus-visible:outline-2 focus-visible:outline-ring"
                aria-label={`${fullDay.format(new Date(point.date))}: ${formatMoney(point.salesMinor)}, ${point.orders} orders`}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
                onBlur={() => setActive(null)}
              >
                <div
                  className={cn(
                    "w-full max-w-6 rounded-t bg-viz-series transition-opacity",
                    active !== null && active !== index && "opacity-40",
                  )}
                  style={{
                    height: `${(point.salesMinor / top) * 100}%`,
                    minHeight: point.salesMinor > 0 ? 2 : 0,
                  }}
                />
              </button>
            ))}

            {hovered && active !== null ? (
              <div
                className="pointer-events-none absolute top-0 z-10 rounded-md border bg-popover px-3 py-2 text-popover-foreground text-xs shadow-md"
                style={{
                  left: `${((active + 0.5) / points.length) * 100}%`,
                  transform: `translateX(${active > points.length / 2 ? "-105%" : "5%"})`,
                }}
              >
                <p className="font-medium">{fullDay.format(new Date(hovered.date))}</p>
                <p className="flex items-center gap-1.5">
                  <span className="size-2 rounded-sm bg-viz-series" aria-hidden />
                  {formatMoney(hovered.salesMinor)}
                </p>
                <p className="text-muted-foreground">
                  {hovered.orders} order{hovered.orders === 1 ? "" : "s"}
                </p>
              </div>
            ) : null}
          </div>

          {/* X axis */}
          <div className="relative mt-1 h-4 text-muted-foreground text-xs" aria-hidden>
            {points.map((point, index) => {
              const last = points.length - 1;
              // Every few days, plus the last day (skipping a label that would crowd it).
              const show =
                index === last || (index % labelEvery === 0 && last - index >= labelEvery / 2);
              return show ? (
                <span
                  key={point.date}
                  className="-translate-x-1/2 absolute whitespace-nowrap"
                  style={{ left: `${((index + 0.5) / points.length) * 100}%` }}
                >
                  {dayLabel.format(new Date(point.date))}
                </span>
              ) : null;
            })}
          </div>
        </div>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground text-xs hover:text-foreground">
          Show as table
        </summary>
        <div className="mt-2 max-h-64 overflow-y-auto rounded-md border">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-muted">
              <tr>
                <th className="px-3 py-1.5 text-left font-medium">Day</th>
                <th className="px-3 py-1.5 text-right font-medium">Sales</th>
                <th className="px-3 py-1.5 text-right font-medium">Orders</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date} className="border-t">
                  <td className="px-3 py-1">{fullDay.format(new Date(point.date))}</td>
                  <td className="px-3 py-1 text-right tabular-nums">
                    {formatMoney(point.salesMinor)}
                  </td>
                  <td className="px-3 py-1 text-right tabular-nums">{point.orders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
