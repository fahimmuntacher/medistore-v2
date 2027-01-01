"use client";

import type { components } from "@medistore/api-client";
import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@medistore/ui/components/dialog";
import { Skeleton } from "@medistore/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@medistore/ui/components/table";
import { Textarea } from "@medistore/ui/components/textarea";
import { cn } from "@medistore/ui/lib/utils";
import {
  PRESCRIPTION_STATUS_LABELS,
  PRESCRIPTION_STATUSES,
  type PrescriptionStatus,
} from "@medistore/validators";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, ExternalLink, ScanText, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useId, useState } from "react";
import { toast } from "sonner";
import { PrescriptionBadge } from "@/components/orders/prescription-card";
import { type ReviewDecision, ScanReviewDialog } from "@/components/pharmacist/scan-review-dialog";
import { api, apiErrorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

type Item = components["schemas"]["PrescriptionReviewItem"];

const PAGE_SIZE = 20;

/** The pharmacist's queue: open each file, then approve it or reject it with a reason. */
export function PrescriptionQueue({ canOpenOrders }: { canOpenOrders: boolean }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [{ status, page }, setParams] = useQueryStates({
    status: parseAsStringLiteral(PRESCRIPTION_STATUSES).withDefault("pending"),
    page: parseAsInteger.withDefault(1),
  });
  const [rejecting, setRejecting] = useState<Item | null>(null);
  const [checking, setChecking] = useState<Item | null>(null);

  const queue = useQuery({
    queryKey: ["prescriptions", { status, page }],
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/prescriptions", {
        params: { query: { status, page, limit: PAGE_SIZE } },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not load prescriptions"));
      return data;
    },
    placeholderData: keepPreviousData,
  });

  const review = useMutation({
    mutationFn: async (input: { id: string } & ReviewDecision) => {
      const { data, error } = await api.POST("/api/v1/prescriptions/{id}/review", {
        params: { path: { id: input.id } },
        body: { decision: input.decision, note: input.note, lines: input.lines },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not save the review"));
      return data;
    },
    onSuccess: async (data) => {
      toast.success(
        `Order ${data.order.number}: prescription ${data.status === "approved" ? "approved" : "rejected"}`,
      );
      setRejecting(null);
      setChecking(null);
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
      // The counts above the queue are rendered on the server.
      router.refresh();
    },
    onError: async (error) => {
      toast.error(error.message);
      // Someone else may have reviewed it, or the customer cancelled: show what's current.
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
    },
  });

  const data = queue.data;
  return (
    <div className="space-y-4">
      <div
        className="inline-flex rounded-md border bg-muted p-1"
        role="tablist"
        aria-label="Prescription status"
      >
        {PRESCRIPTION_STATUSES.map((s: PrescriptionStatus) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            onClick={() => void setParams({ status: s, page: null })}
            className={cn(
              "rounded px-3 py-1 font-medium text-sm transition-colors",
              status === s
                ? "bg-background shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s === "pending" ? "To review" : PRESCRIPTION_STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Prescription items</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead className="w-56" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {queue.isPending ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Skeleton className="h-16 w-full" />
                </TableCell>
              </TableRow>
            ) : null}
            {queue.isError ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-destructive">
                  {queue.error.message}
                </TableCell>
              </TableRow>
            ) : null}
            {data?.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  {status === "pending"
                    ? "Nothing to review right now."
                    : `No ${PRESCRIPTION_STATUS_LABELS[status].toLowerCase()} prescriptions.`}
                </TableCell>
              </TableRow>
            ) : null}
            {data?.items.map((item) => (
              <TableRow key={item.id} className="align-top">
                <TableCell>
                  {canOpenOrders ? (
                    <Link
                      href={`/dashboard/admin/orders/${item.order.number}`}
                      className="font-medium font-mono hover:text-primary"
                    >
                      {item.order.number}
                    </Link>
                  ) : (
                    <span className="font-medium font-mono">{item.order.number}</span>
                  )}
                  <p className="text-muted-foreground text-xs">
                    Ordered {formatDateTime(item.order.createdAt)}
                  </p>
                </TableCell>
                <TableCell>
                  <p>{item.order.customer.name}</p>
                  <p className="text-muted-foreground text-xs">{item.order.customer.email}</p>
                </TableCell>
                <TableCell>
                  <ul className="space-y-0.5 text-sm">
                    {item.order.rxItems.map((rx) => (
                      <li key={rx.productName}>
                        {rx.quantity} × {rx.productName}
                        {rx.onPrescription === false ? (
                          <Badge variant="warning" className="ml-2">
                            Not on prescription
                          </Badge>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  {item.status === "rejected" && item.reviewNote ? (
                    <p className="mt-1 text-muted-foreground text-xs">Reason: {item.reviewNote}</p>
                  ) : null}
                </TableCell>
                <TableCell className="text-sm">
                  {formatDateTime(item.createdAt)}
                  {item.reviewer && item.reviewedAt ? (
                    <p className="text-muted-foreground text-xs">
                      Reviewed by {item.reviewer.name}, {formatDateTime(item.reviewedAt)}
                    </p>
                  ) : null}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={`/api/v1/prescriptions/${item.id}/file`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink /> Open file
                      </a>
                    </Button>
                    {item.status === "pending" && item.scan ? (
                      <Button size="sm" onClick={() => setChecking(item)}>
                        <ScanText /> Check and decide
                      </Button>
                    ) : item.status === "pending" ? (
                      <>
                        <Button
                          size="sm"
                          disabled={review.isPending}
                          onClick={() => review.mutate({ id: item.id, decision: "approve" })}
                        >
                          <Check /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={review.isPending}
                          onClick={() => setRejecting(item)}
                        >
                          <X /> Reject
                        </Button>
                      </>
                    ) : (
                      <PrescriptionBadge status={item.status} />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {data && data.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {data.page} of {data.totalPages} · {data.total} prescriptions
          </span>
          <Button
            variant="outline"
            size="icon"
            disabled={page <= 1}
            onClick={() => void setParams({ page: page - 1 })}
            aria-label="Previous page"
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={page >= data.totalPages}
            onClick={() => void setParams({ page: page + 1 })}
            aria-label="Next page"
          >
            <ChevronRight />
          </Button>
        </div>
      ) : null}

      {checking ? (
        <ScanReviewDialog
          key={checking.id}
          item={checking}
          pending={review.isPending}
          onClose={() => setChecking(null)}
          onDecide={(decision) => review.mutate({ id: checking.id, ...decision })}
        />
      ) : null}
      <RejectDialog
        item={rejecting}
        pending={review.isPending}
        onClose={() => setRejecting(null)}
        onReject={(note) => {
          if (rejecting) review.mutate({ id: rejecting.id, decision: "reject", note });
        }}
      />
    </div>
  );
}

function RejectDialog({
  item,
  pending,
  onClose,
  onReject,
}: {
  item: Item | null;
  pending: boolean;
  onClose: () => void;
  onReject: (note: string) => void;
}) {
  const noteId = useId();
  const [note, setNote] = useState("");
  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) {
          setNote("");
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject the prescription for {item?.order.number}?</DialogTitle>
          <DialogDescription>
            The customer gets an email with your reason and can upload a new prescription.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <label htmlFor={noteId} className="font-medium text-sm">
            Reason
          </label>
          <Textarea
            id={noteId}
            maxLength={500}
            placeholder="For example: the prescription is older than six months."
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Keep it
          </Button>
          <Button
            className="bg-destructive text-white hover:bg-destructive/90"
            disabled={pending || note.trim().length === 0}
            onClick={() => onReject(note.trim())}
          >
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
