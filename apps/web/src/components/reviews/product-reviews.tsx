"use client";

import { Button } from "@medistore/ui/components/button";
import { Skeleton } from "@medistore/ui/components/skeleton";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, apiErrorMessage } from "@/lib/api";
import { Stars } from "./stars";

const PAGE_SIZE = 5;
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

/** Loaded on the client so the cached product page doesn't go stale on new reviews. */
export function ProductReviews({ slug }: { slug: string }) {
  const [page, setPage] = useState(1);
  const reviews = useQuery({
    queryKey: ["reviews", slug, page],
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/products/{slug}/reviews", {
        params: { path: { slug }, query: { page, limit: PAGE_SIZE } },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not load reviews"));
      return data;
    },
    placeholderData: keepPreviousData,
  });

  if (reviews.isPending) return <Skeleton className="h-32 w-full" />;
  if (reviews.isError)
    return <p className="text-muted-foreground text-sm">{reviews.error.message}</p>;

  const { summary, items, totalPages } = reviews.data;

  if (summary.count === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No reviews yet. Customers can review a product after it's delivered.
      </p>
    );
  }

  return (
    <div className="grid gap-8 md:grid-cols-[14rem_1fr]">
      <div className="space-y-3">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-4xl tabular-nums">{summary.average?.toFixed(1)}</span>
          <span className="text-muted-foreground text-sm">out of 5</span>
        </div>
        <Stars rating={summary.average ?? 0} />
        <p className="text-muted-foreground text-sm">
          {summary.count} verified review{summary.count === 1 ? "" : "s"}
        </p>
        <ul className="space-y-1" aria-label="Rating breakdown">
          {[5, 4, 3, 2, 1].map((stars) => {
            const count = summary.distribution[stars - 1] ?? 0;
            const share = summary.count ? (count / summary.count) * 100 : 0;
            return (
              <li key={stars} className="flex items-center gap-2 text-xs">
                <span className="w-3 tabular-nums">{stars}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-amber-400"
                    style={{ width: `${share}%` }}
                  />
                </span>
                <span className="w-6 text-right text-muted-foreground tabular-nums">{count}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="space-y-4">
        <ul className="divide-y">
          {items.map((review) => (
            <li key={review.id} className="space-y-1 py-4 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars rating={review.rating} size="size-3.5" />
                <span className="font-medium text-sm">{review.authorName}</span>
                <span className="text-muted-foreground text-xs">
                  {dateFormat.format(new Date(review.createdAt))} · Verified purchase
                </span>
              </div>
              {review.comment ? (
                <p className="whitespace-pre-line text-sm">{review.comment}</p>
              ) : null}
            </li>
          ))}
        </ul>
        {totalPages > 1 ? (
          <div className="flex items-center gap-2 text-sm">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Newer
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Older
            </Button>
            <span className="text-muted-foreground">
              Page {page} of {totalPages}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
