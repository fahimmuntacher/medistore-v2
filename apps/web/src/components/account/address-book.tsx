"use client";

import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import { Card, CardContent } from "@medistore/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@medistore/ui/components/dialog";
import { Skeleton } from "@medistore/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/confirm-delete";
import { api, apiErrorMessage } from "@/lib/api";
import { formatAddress } from "@/lib/format";
import type { Address } from "@/lib/types";
import { AddressForm } from "./address-form";

export const ADDRESSES_KEY = ["addresses"];

export function useAddresses() {
  return useQuery({
    queryKey: ADDRESSES_KEY,
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/addresses");
      if (!data) throw new Error(apiErrorMessage(error, "Could not load your addresses"));
      return data.items;
    },
  });
}

/** Add or edit an address in a dialog. `address` undefined means "new". */
export function AddressDialog({
  open,
  onOpenChange,
  address,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  address?: Address;
  onSaved?: (address: Address) => void;
}) {
  const queryClient = useQueryClient();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{address ? "Edit address" : "New address"}</DialogTitle>
          <DialogDescription>We deliver anywhere in Bangladesh.</DialogDescription>
        </DialogHeader>
        <AddressForm
          key={address?.id ?? "new"}
          address={address}
          onSaved={async (saved) => {
            await queryClient.invalidateQueries({ queryKey: ADDRESSES_KEY });
            onOpenChange(false);
            onSaved?.(saved);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

export function AddressBook() {
  const queryClient = useQueryClient();
  const addresses = useAddresses();
  const [editing, setEditing] = useState<Address | undefined>();
  const [open, setOpen] = useState(false);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error, response } = await api.DELETE("/api/v1/addresses/{id}", {
        params: { path: { id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Could not delete the address"));
    },
    onSuccess: async () => {
      toast.success("Address deleted");
      await queryClient.invalidateQueries({ queryKey: ADDRESSES_KEY });
    },
    onError: (error) => toast.error(error.message),
  });

  const makeDefault = useMutation({
    mutationFn: async (address: Address) => {
      const { data, error } = await api.PUT("/api/v1/addresses/{id}", {
        params: { path: { id: address.id } },
        body: {
          ...address,
          label: address.label ?? undefined,
          line2: address.line2 ?? undefined,
          postalCode: address.postalCode ?? undefined,
          isDefault: true,
        },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not update the address"));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADDRESSES_KEY }),
    onError: (error) => toast.error(error.message),
  });

  function openDialog(address?: Address) {
    setEditing(address);
    setOpen(true);
  }

  return (
    <div className="space-y-4">
      <Button onClick={() => openDialog()}>
        <Plus /> Add address
      </Button>

      {addresses.isPending ? <Skeleton className="h-28 w-full" /> : null}
      {addresses.isError ? (
        <p className="text-destructive text-sm">{addresses.error.message}</p>
      ) : null}
      {addresses.data?.length === 0 ? (
        <p className="text-muted-foreground text-sm">You haven't saved an address yet.</p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {addresses.data?.map((address) => (
          <Card key={address.id}>
            <CardContent className="flex h-full flex-col gap-3">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {address.recipient}
                    {address.label ? <Badge variant="outline">{address.label}</Badge> : null}
                    {address.isDefault ? <Badge variant="secondary">Default</Badge> : null}
                  </p>
                  <p className="text-muted-foreground">{formatAddress(address)}</p>
                  <p className="text-muted-foreground">{address.phone}</p>
                </div>
              </div>
              <div className="mt-auto flex items-center gap-1">
                {address.isDefault ? null : (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={makeDefault.isPending}
                    onClick={() => makeDefault.mutate(address)}
                  >
                    Make default
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-auto"
                  onClick={() => openDialog(address)}
                  aria-label={`Edit address for ${address.recipient}`}
                >
                  <Pencil />
                </Button>
                <ConfirmDelete
                  title="Delete this address?"
                  description="Past orders keep the address they were delivered to."
                  disabled={remove.isPending}
                  onConfirm={() => remove.mutate(address.id)}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <AddressDialog open={open} onOpenChange={setOpen} address={editing} />
    </div>
  );
}
