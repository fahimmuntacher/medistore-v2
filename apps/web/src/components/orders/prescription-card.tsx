"use client";

import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import { Spinner } from "@medistore/ui/components/spinner";
import { cn } from "@medistore/ui/lib/utils";
import {
  MAX_PRESCRIPTION_BYTES,
  PRESCRIPTION_CONTENT_TYPES,
  PRESCRIPTION_STATUS_LABELS,
  type PrescriptionContentType,
  type PrescriptionStatus,
} from "@medistore/validators";
import { ExternalLink, FileText, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, apiErrorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Order } from "@/lib/types";

const TONE: Record<PrescriptionStatus, string> = {
  pending: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  approved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  rejected: "border-destructive/40 bg-destructive/10 text-destructive",
};

export function PrescriptionBadge({ status }: { status: PrescriptionStatus }) {
  return (
    <Badge variant="outline" className={TONE[status]}>
      {PRESCRIPTION_STATUS_LABELS[status]}
    </Badge>
  );
}

/**
 * The prescription panel on an order with Rx items. Customers upload here; staff
 * (`asStaff`) see the status and open the file.
 */
export function PrescriptionCard({ order, asStaff = false }: { order: Order; asStaff?: boolean }) {
  const prescription = order.prescription;
  const fileHref = prescription
    ? asStaff
      ? `/api/v1/prescriptions/${prescription.id}/file`
      : `/api/v1/orders/${order.number}/prescription/file`
    : null;

  return (
    <Card className={cn(order.canUploadPrescription && "border-amber-500/50")}>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Prescription
          {prescription ? <PrescriptionBadge status={prescription.status} /> : null}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">{explain(order, asStaff)}</p>
        {prescription?.status === "rejected" && prescription.reviewNote ? (
          <p>
            <span className="font-medium">Reason:</span> {prescription.reviewNote}
          </p>
        ) : null}
        {prescription && fileHref ? (
          <a
            href={fileHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-primary hover:underline"
          >
            <FileText className="size-4" aria-hidden />
            {prescription.fileName}
            <ExternalLink className="size-3" aria-hidden />
            <span className="text-muted-foreground">
              · uploaded {formatDateTime(prescription.createdAt)}
            </span>
          </a>
        ) : null}
        {order.canUploadPrescription && !asStaff ? (
          <PrescriptionUpload number={order.number} again={prescription !== null} />
        ) : null}
      </CardContent>
    </Card>
  );
}

function explain(order: Order, asStaff: boolean): string {
  const status = order.prescription?.status;
  if (order.status === "cancelled") return "The order was cancelled.";
  if (asStaff) {
    if (!status) return "The customer hasn't uploaded a prescription yet.";
    if (status === "pending") return "Waiting for a pharmacist to review it.";
    if (status === "approved") return "Approved. The sellers can prepare the order.";
    return "Rejected. Waiting for the customer to upload a new one.";
  }
  if (!status) {
    return "Some items need a prescription. Upload a clear photo or PDF of it, and a pharmacist will check it before the order is prepared.";
  }
  if (status === "pending")
    return "A pharmacist is checking your prescription. We'll email you when it's done.";
  if (status === "approved")
    return "Your prescription was approved, so the pharmacies can prepare your order.";
  return "We couldn't accept this prescription. Upload a new one to continue.";
}

function PrescriptionUpload({ number, again }: { number: string; again: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    if (!PRESCRIPTION_CONTENT_TYPES.includes(file.type as PrescriptionContentType)) {
      toast.error("Use a JPEG, PNG or WebP photo, or a PDF");
      return;
    }
    if (file.size > MAX_PRESCRIPTION_BYTES) {
      toast.error("Prescriptions must be 10 MB or smaller");
      return;
    }
    setBusy(true);
    try {
      const path = { params: { path: { number } } };
      const presign = await api.POST("/api/v1/orders/{number}/prescription/upload-url", {
        ...path,
        body: { contentType: file.type as PrescriptionContentType, size: file.size },
      });
      if (!presign.data) throw new Error(apiErrorMessage(presign.error, "Upload failed"));
      const put = await fetch(presign.data.uploadUrl, {
        method: "PUT",
        headers: presign.data.headers,
        body: file,
      });
      if (!put.ok) throw new Error(`Upload failed (${put.status})`);
      const submitted = await api.POST("/api/v1/orders/{number}/prescription", {
        ...path,
        body: { key: presign.data.key, fileName: file.name },
      });
      if (!submitted.data) throw new Error(apiErrorMessage(submitted.error, "Upload failed"));
      toast.success("Prescription sent for review");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={PRESCRIPTION_CONTENT_TYPES.join(",")}
        className="sr-only"
        aria-label="Prescription file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <Button onClick={() => inputRef.current?.click()} disabled={busy}>
        {busy ? <Spinner /> : <Upload />}
        {again ? "Upload a new prescription" : "Upload prescription"}
      </Button>
      <p className="mt-2 text-muted-foreground text-xs">JPEG, PNG, WebP or PDF, up to 10 MB.</p>
    </div>
  );
}
