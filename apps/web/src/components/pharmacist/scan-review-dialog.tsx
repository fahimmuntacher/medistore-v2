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
import { Input } from "@medistore/ui/components/input";
import { Textarea } from "@medistore/ui/components/textarea";
import { cn } from "@medistore/ui/lib/utils";
import { LOW_CONFIDENCE } from "@medistore/validators";
import { Check, X } from "lucide-react";
import { useId, useState } from "react";
import { PrescriptionFile } from "@/components/scan/prescription-file";

type Item = components["schemas"]["PrescriptionReviewItem"];

export interface ReviewDecision {
  decision: "approve" | "reject";
  note?: string;
  lines?: { id: string; name: string; strength: string | null }[];
}

/** The photo beside what the reader saw. The pharmacist corrects the lines, then decides. */
export function ScanReviewDialog({
  item,
  pending,
  onClose,
  onDecide,
}: {
  item: Item;
  pending: boolean;
  onClose: () => void;
  onDecide: (decision: ReviewDecision) => void;
}) {
  const noteId = useId();
  const [note, setNote] = useState("");
  const scanned = item.scan?.lines ?? [];
  const [lines, setLines] = useState(() =>
    scanned.map(({ id, name, strength }) => ({ id, name, strength: strength ?? "" })),
  );
  const complete = lines.every((line) => line.name.trim() !== "");

  function decide(decision: "approve" | "reject") {
    onDecide({
      decision,
      note: note.trim() || undefined,
      lines: lines.map((line) => ({
        id: line.id,
        name: line.name.trim(),
        strength: line.strength.trim() || null,
      })),
    });
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Check the prescription for {item.order.number}</DialogTitle>
          <DialogDescription>
            Correct anything the reader got wrong, then approve or reject.
          </DialogDescription>
        </DialogHeader>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <PrescriptionFile
            href={`/api/v1/prescriptions/${item.id}/file`}
            contentType={item.contentType}
          />
          <div className="space-y-6">
            <section className="space-y-2">
              <h3 className="font-semibold text-sm">What the customer ordered</h3>
              <ul className="divide-y rounded-lg border text-sm">
                {item.order.rxItems.map((rx) => (
                  <li
                    key={rx.productName}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                  >
                    <span>
                      {rx.quantity} × {rx.productName}
                    </span>
                    {rx.onPrescription ? (
                      <Badge variant="success">Matches a line</Badge>
                    ) : (
                      <Badge variant="warning">Not on prescription</Badge>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            <section className="space-y-2">
              <h3 className="font-semibold text-sm">What the reader saw</h3>
              <ol className="space-y-3">
                {scanned.map((line, index) => {
                  const uncertain = line.confidence < LOW_CONFIDENCE;
                  const value = lines[index];
                  const change = (patch: { name?: string; strength?: string }) =>
                    setLines((all) => all.map((l) => (l.id === line.id ? { ...l, ...patch } : l)));
                  return (
                    <li
                      key={line.id}
                      className={cn(
                        "space-y-2 rounded-lg border p-3",
                        uncertain && "border-amber-500/60 bg-amber-500/5",
                      )}
                    >
                      <div className="grid grid-cols-[2fr_1fr] gap-2">
                        <Input
                          aria-label={`Medicine ${index + 1}`}
                          maxLength={160}
                          value={value?.name ?? ""}
                          onChange={(event) => change({ name: event.target.value })}
                        />
                        <Input
                          aria-label={`Strength ${index + 1}`}
                          placeholder="Strength"
                          maxLength={60}
                          value={value?.strength ?? ""}
                          onChange={(event) => change({ strength: event.target.value })}
                        />
                      </div>
                      <p className="flex flex-wrap justify-between gap-x-3 text-muted-foreground text-xs">
                        <span>{line.directions}</span>
                        <span className={cn(uncertain && "text-amber-800 dark:text-amber-300")}>
                          {Math.round(line.confidence * 100)}% sure
                        </span>
                      </p>
                    </li>
                  );
                })}
              </ol>
            </section>
            <div className="space-y-2">
              <label htmlFor={noteId} className="font-semibold text-sm">
                Note to the customer (needed to reject)
              </label>
              <Textarea
                id={noteId}
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={pending || !complete || note.trim() === ""}
            onClick={() => decide("reject")}
          >
            <X /> Reject
          </Button>
          <Button disabled={pending || !complete} onClick={() => decide("approve")}>
            <Check /> Approve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
