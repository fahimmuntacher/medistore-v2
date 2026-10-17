"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@medistore/ui/components/button";
import { Checkbox } from "@medistore/ui/components/checkbox";
import { Field, FieldGroup, FieldLabel } from "@medistore/ui/components/field";
import { Spinner } from "@medistore/ui/components/spinner";
import { type AddressInput, type AddressInputParsed, addressInput } from "@medistore/validators";
import { useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { TextField } from "@/components/form-fields";
import { api, apiErrorMessage } from "@/lib/api";
import type { Address } from "@/lib/types";

const EMPTY: AddressInput = {
  label: "",
  recipient: "",
  phone: "",
  line1: "",
  line2: "",
  area: "",
  city: "",
  postalCode: "",
  isDefault: false,
};

/** Creates an address, or replaces `address` when given. */
export function AddressForm({
  address,
  onSaved,
  submitLabel = "Save address",
}: {
  address?: Address;
  onSaved: (address: Address) => void;
  submitLabel?: string;
}) {
  const defaultId = useId();
  const form = useForm<AddressInput, unknown, AddressInputParsed>({
    resolver: zodResolver(addressInput),
    defaultValues: address
      ? {
          label: address.label ?? "",
          recipient: address.recipient,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2 ?? "",
          area: address.area,
          city: address.city,
          postalCode: address.postalCode ?? "",
          isDefault: address.isDefault,
        }
      : EMPTY,
  });

  async function onSubmit(values: AddressInputParsed) {
    const { data, error } = address
      ? await api.PUT("/api/v1/addresses/{id}", {
          params: { path: { id: address.id } },
          body: values,
        })
      : await api.POST("/api/v1/addresses", { body: values });
    if (!data) {
      toast.error(apiErrorMessage(error, "Could not save the address"));
      return;
    }
    toast.success("Address saved");
    onSaved(data);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup className="gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            control={form.control}
            name="recipient"
            label="Full name"
            autoComplete="name"
          />
          <TextField
            control={form.control}
            name="phone"
            label="Mobile number"
            type="tel"
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
          />
        </div>
        <TextField
          control={form.control}
          name="line1"
          label="House, road"
          autoComplete="address-line1"
        />
        <TextField
          control={form.control}
          name="line2"
          label="Landmark or flat (optional)"
          autoComplete="address-line2"
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            control={form.control}
            name="area"
            label="Area / thana"
            autoComplete="address-level3"
          />
          <TextField
            control={form.control}
            name="city"
            label="City / district"
            autoComplete="address-level2"
          />
          <TextField
            control={form.control}
            name="postalCode"
            label="Postal code"
            inputMode="numeric"
            autoComplete="postal-code"
          />
        </div>
        <TextField
          control={form.control}
          name="label"
          label="Label (optional)"
          placeholder="Home, Office…"
        />
        {address?.isDefault ? null : (
          <Controller
            control={form.control}
            name="isDefault"
            render={({ field }) => (
              <Field orientation="horizontal">
                <Checkbox
                  id={defaultId}
                  checked={field.value ?? false}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <FieldLabel htmlFor={defaultId} className="font-normal">
                  Use as my default address
                </FieldLabel>
              </Field>
            )}
          />
        )}
        <Button type="submit" disabled={form.formState.isSubmitting} className="sm:w-fit">
          {form.formState.isSubmitting ? <Spinner /> : null} {submitLabel}
        </Button>
      </FieldGroup>
    </form>
  );
}
