"use client";

import { Alert, AlertDescription, AlertTitle } from "@medistore/ui/components/alert";
import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import { Label } from "@medistore/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@medistore/ui/components/radio-group";
import { Spinner } from "@medistore/ui/components/spinner";
import { effectivePriceMinor, formatMoney, LOW_CONFIDENCE } from "@medistore/validators";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileX, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, apiErrorMessage } from "@/lib/api";
import type { Scan } from "@/lib/types";
import { PrescriptionFile } from "./prescription-file";

type Line = Scan["lines"][number];

const SKIP = "skip";
const POLL_MS = 1000;

/** A product is chosen for the customer only when the reading and the match are both clear. */
function defaultChoice(line: Line): string {
  const match = line.matches.find((m) => m.suggested);
  return match && match.product.stock > 0 && line.confidence >= LOW_CONFIDENCE
    ? match.product.id
    : SKIP;
}

export function ScanResult({ initial }: { initial: Scan }) {
  const scan = useQuery({
    queryKey: ["prescription-scan", initial.id],
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/prescription-scans/{id}", {
        params: { path: { id: initial.id } },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not load the scan"));
      return data;
    },
    initialData: initial,
    refetchInterval: (query) => (query.state.data?.status === "processing" ? POLL_MS : false),
  }).data;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="lg:sticky lg:top-24">
        <PrescriptionFile
          href={`/api/v1/prescription-scans/${scan.id}/file`}
          contentType={scan.contentType}
        />
      </div>
      <div aria-live="polite">
        {scan.status === "processing" ? (
          <div className="flex items-center gap-3 rounded-lg border bg-card p-6">
            <Spinner className="size-5 text-primary" />
            <div>
              <p className="font-semibold">Reading your prescription</p>
              <p className="text-muted-foreground text-sm">This takes a few seconds.</p>
            </div>
          </div>
        ) : null}
        {scan.status === "failed" ? (
          <Alert>
            <FileX />
            <AlertTitle>We couldn't read this one</AlertTitle>
            <AlertDescription>
              <p>{scan.failureReason}</p>
              <Button asChild className="mt-3">
                <Link href="/account/prescriptions/scan">Scan another</Link>
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        {scan.status === "ready" ? <Lines scan={scan} /> : null}
      </div>
    </div>
  );
}

function Lines({ scan }: { scan: Scan }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [choices, setChoices] = useState<Record<string, string>>(() =>
    Object.fromEntries(scan.lines.map((line) => [line.id, defaultChoice(line)])),
  );

  const chosen = new Map(
    scan.lines.flatMap((line) => {
      const match = line.matches.find((m) => m.product.id === choices[line.id]);
      return match ? [[match.product.id, match.product] as const] : [];
    }),
  );
  const total = [...chosen.values()].reduce((sum, p) => sum + effectivePriceMinor(p), 0);

  const addAll = useMutation({
    mutationFn: async () => {
      const { data, error } = await api.POST("/api/v1/cart/merge", {
        body: { items: [...chosen.keys()].map((productId) => ({ productId, quantity: 1 })) },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not update your cart"));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["cart"] });
      router.push("/cart");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">
        Check each medicine against your prescription. A pharmacist checks prescription medicines
        again before anything ships.
      </p>
      <ol className="space-y-3">
        {scan.lines.map((line) => (
          <LineCard
            key={line.id}
            line={line}
            value={choices[line.id] ?? SKIP}
            onChange={(value) => setChoices((current) => ({ ...current, [line.id]: value }))}
          />
        ))}
      </ol>
      <div className="sticky bottom-4 flex items-center justify-between gap-3 rounded-lg border bg-card p-3 shadow-lg sm:p-4">
        <p>
          <span className="font-semibold tabular-nums">
            {chosen.size} of {scan.lines.length} medicines
          </span>
          <span className="block text-muted-foreground text-sm">
            {formatMoney(total)}
            <span className="max-sm:hidden">
              {" "}
              for one pack of each. Change quantities in the cart.
            </span>
          </span>
        </p>
        <Button
          size="lg"
          disabled={chosen.size === 0 || addAll.isPending || addAll.isSuccess}
          onClick={() => addAll.mutate()}
        >
          {addAll.isPending || addAll.isSuccess ? <Spinner /> : <ShoppingCart />} Add to cart
        </Button>
      </div>
    </div>
  );
}

function LineCard({
  line,
  value,
  onChange,
}: {
  line: Line;
  value: string;
  onChange: (value: string) => void;
}) {
  const uncertain = line.confidence < LOW_CONFIDENCE;
  const title = [line.name, line.strength].filter(Boolean).join(" ");
  return (
    <li className="rounded-lg border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b p-4">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          {line.directions ? (
            <p className="text-muted-foreground text-sm">{line.directions}</p>
          ) : null}
        </div>
        {uncertain ? <Badge variant="warning">Hard to read, please check</Badge> : null}
      </div>
      {line.matches.length === 0 ? (
        <p className="p-4 text-muted-foreground text-sm">
          We don't have a medicine like this.{" "}
          <Link href="/shop" className="text-primary hover:underline">
            Search the shop
          </Link>
        </p>
      ) : (
        <RadioGroup
          value={value}
          onValueChange={onChange}
          aria-label={`Product for ${title}`}
          className="gap-0 divide-y"
        >
          {line.matches.map(({ product, strength }) => {
            const id = `${line.id}-${product.id}`;
            const soldOut = product.stock <= 0;
            return (
              <Label
                key={product.id}
                htmlFor={id}
                className="flex cursor-pointer items-start gap-3 p-4 font-normal has-[[data-state=checked]]:bg-accent"
              >
                <RadioGroupItem id={id} value={product.id} disabled={soldOut} className="mt-0.5" />
                <span className="min-w-0 flex-1 space-y-0.5 leading-snug">
                  <span className="block font-medium">
                    {product.name}{" "}
                    <span className="font-normal text-muted-foreground">{product.strength}</span>
                  </span>
                  <span className="block text-muted-foreground text-sm">
                    {product.genericName}, {product.manufacturer}
                  </span>
                  {strength === "different" ? (
                    <span className="block text-amber-800 text-sm dark:text-amber-300">
                      Different strength from your prescription
                    </span>
                  ) : null}
                  {strength === "unknown" ? (
                    <span className="block text-amber-800 text-sm dark:text-amber-300">
                      We couldn't read the strength, please check it
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-right font-semibold tabular-nums">
                  {soldOut ? (
                    <span className="font-normal text-muted-foreground text-sm">Out of stock</span>
                  ) : (
                    formatMoney(effectivePriceMinor(product))
                  )}
                </span>
              </Label>
            );
          })}
          <Label
            htmlFor={`${line.id}-skip`}
            className="flex cursor-pointer items-center gap-3 p-4 font-normal text-muted-foreground"
          >
            <RadioGroupItem id={`${line.id}-skip`} value={SKIP} />
            Don't add this one
          </Label>
        </RadioGroup>
      )}
    </li>
  );
}
