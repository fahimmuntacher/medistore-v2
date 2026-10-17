"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@medistore/ui/components/alert-dialog";
import { Button } from "@medistore/ui/components/button";
import { Textarea } from "@medistore/ui/components/textarea";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { api, apiErrorMessage } from "@/lib/api";

/** Cancels a whole order, as the customer or (with `asAdmin`) as staff. */
export function CancelOrderButton({
  number,
  asAdmin = false,
}: {
  number: string;
  asAdmin?: boolean;
}) {
  const router = useRouter();
  const reasonId = useId();
  const [reason, setReason] = useState("");

  const cancel = useMutation({
    mutationFn: async () => {
      const options = { params: { path: { number } }, body: { reason: reason || undefined } };
      const { data, error } = asAdmin
        ? await api.POST("/api/v1/admin/orders/{number}/cancel", options)
        : await api.POST("/api/v1/orders/{number}/cancel", options);
      if (!data) throw new Error(apiErrorMessage(error, "Could not cancel the order"));
    },
    onSuccess: () => {
      toast.success("Order cancelled");
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={cancel.isPending}>
          Cancel order
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel order {number}?</AlertDialogTitle>
          <AlertDialogDescription>
            {asAdmin
              ? "Every item that hasn't shipped is cancelled and returned to stock. The customer sees the reason."
              : "Your items go back on the shelf. This can't be undone."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          <label htmlFor={reasonId} className="font-medium text-sm">
            Reason (optional)
          </label>
          <Textarea
            id={reasonId}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep order</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => cancel.mutate()}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            Cancel order
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
