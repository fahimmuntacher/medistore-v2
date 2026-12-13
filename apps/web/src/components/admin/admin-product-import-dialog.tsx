"use client";

import type { components } from "@medistore/api-client";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@medistore/ui/components/select";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";

type Seller = components["schemas"]["SellerProfileDto"];
type ImportResult = {
  total: number;
  valid: number;
  created: number;
  invalid: number;
  truncated: boolean;
  errors: { row: number; message: string }[];
};

export function AdminProductImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [sellerId, setSellerId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setSellerId("");
      setFile(null);
      setResult(null);
      setBusy(false);
    }
  }, [open]);

  const sellers = useQuery({
    queryKey: ["admin-sellers"],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/admin/sellers");
      if (!data) throw new Error("Could not load sellers");
      return data.items.filter((seller) => seller.status === "approved") as Seller[];
    },
  });

  async function run(dryRun: boolean) {
    if (!file || !sellerId) return;
    setBusy(true);
    setResult(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(
        `/api/v1/admin/products/import?sellerId=${encodeURIComponent(sellerId)}&dryRun=${dryRun ? "true" : "false"}`,
        { method: "POST", credentials: "same-origin", body },
      );
      const payload = (await response.json().catch(() => null)) as
        | ImportResult
        | { message?: string }
        | null;
      if (!response.ok) {
        throw new Error(
          payload && "message" in payload && payload.message ? payload.message : "Import failed",
        );
      }
      const importResult = payload as ImportResult;
      setResult(importResult);
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      if (dryRun) toast.success("CSV check finished");
      else {
        toast.success(
          importResult.created > 0
            ? `Imported ${importResult.created} products`
            : "Nothing was imported",
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not process CSV");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import products from CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV, run a dry run, then import. Nothing is written during the dry run.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="import-seller">
                Seller
              </label>
              <Select value={sellerId} onValueChange={setSellerId}>
                <SelectTrigger id="import-seller">
                  <SelectValue placeholder="Select a seller" />
                </SelectTrigger>
                <SelectContent>
                  {(sellers.data ?? []).map((seller) => (
                    <SelectItem key={seller.id} value={seller.id}>
                      {seller.shopName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="import-file">
                CSV file
              </label>
              <Input
                id="import-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </div>
          </div>

          <p className="text-muted-foreground text-xs">
            Required columns: name, genericName, dosageForm, manufacturer, description, price,
            stock, categoryPath. Optional: strength, salePrice, requiresPrescription, isActive.
            Category paths use “ / ” between levels.
          </p>

          {result ? (
            <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
              <div className="flex flex-wrap gap-4">
                <span>Total: {result.total}</span>
                <span>Valid: {result.valid}</span>
                {result.created > 0 ? <span>Created: {result.created}</span> : null}
                <span>Invalid: {result.invalid}</span>
              </div>
              {result.errors.length > 0 ? (
                <div className="space-y-1">
                  <p className="font-medium">Errors</p>
                  <ul className="max-h-48 space-y-1 overflow-auto">
                    {result.errors.map((error) => (
                      <li key={`${error.row}-${error.message}`} className="flex gap-2">
                        <span className="text-muted-foreground w-10 shrink-0">Row {error.row}</span>
                        <span className="flex items-start gap-1">
                          <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                          {error.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {result.truncated ? (
                    <p className="text-muted-foreground text-xs">Showing the first 20 errors.</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            disabled={busy || !file || !sellerId}
            onClick={() => void run(true)}
          >
            <Upload /> Check CSV
          </Button>
          <Button disabled={busy || !file || !sellerId} onClick={() => void run(false)}>
            {busy ? "Working..." : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
