"use client";

import { Button } from "@medistore/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@medistore/ui/components/dialog";
import { Spinner } from "@medistore/ui/components/spinner";
import { Textarea } from "@medistore/ui/components/textarea";
import { cn } from "@medistore/ui/lib/utils";
import { useMutation } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { api, apiErrorMessage } from "@/lib/api";
import type { OrderItem } from "@/lib/types";

/** Write a review for a delivered item, or edit the existing one. */
export function ReviewDialog({ item }: { item: OrderItem }) {
  const router = useRouter();
  const commentId = useId();
  const existing = item.review;
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(existing?.comment ?? "");

  const save = useMutation({
    mutationFn: async () => {
      const body = { rating, comment: comment.trim() || undefined };
      const { data, error } = existing
        ? await api.PUT("/api/v1/reviews/{id}", { params: { path: { id: existing.id } }, body })
        : await api.POST("/api/v1/reviews", { body: { ...body, orderItemId: item.id } });
      if (!data) throw new Error(apiErrorMessage(error, "Could not save your review"));
    },
    onSuccess: () => {
      toast.success(existing ? "Review updated" : "Thanks for your review");
      setOpen(false);
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  if (!existing && !item.canReview) return null;
  const shown = hover || rating;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="link" size="sm" className="h-auto p-0">
          {existing ? `Your review: ${existing.rating}★ · Edit` : "Write a review"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Review {item.productName}</DialogTitle>
          <DialogDescription>
            Your first name and last initial appear with the review.
          </DialogDescription>
        </DialogHeader>
        <fieldset className="space-y-2">
          <legend className="font-medium text-sm">Rating</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRating(value)}
                onMouseEnter={() => setHover(value)}
                onMouseLeave={() => setHover(0)}
                aria-label={`${value} star${value === 1 ? "" : "s"}`}
                aria-pressed={rating === value}
                className="rounded p-0.5 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Star
                  aria-hidden
                  className={cn(
                    "size-7 transition-colors",
                    shown >= value
                      ? "fill-amber-400 text-amber-400"
                      : "fill-transparent text-muted-foreground/40",
                  )}
                />
              </button>
            ))}
          </div>
        </fieldset>
        <div className="space-y-2">
          <label htmlFor={commentId} className="font-medium text-sm">
            Comment (optional)
          </label>
          <Textarea
            id={commentId}
            maxLength={2000}
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="How was the product and the delivery?"
          />
        </div>
        <DialogFooter>
          <Button disabled={rating === 0 || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Spinner /> : null} {existing ? "Update review" : "Post review"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
