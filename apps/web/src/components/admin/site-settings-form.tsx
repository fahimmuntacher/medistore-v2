"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@medistore/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import { FieldGroup } from "@medistore/ui/components/field";
import { Spinner } from "@medistore/ui/components/spinner";
import { toMajor, toMinor } from "@medistore/validators";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { revalidateSite } from "@/app/actions";
import { TextareaField, TextField } from "@/components/form-fields";
import { api, apiErrorMessage } from "@/lib/api";
import type { SiteSettings } from "@/lib/types";

// The form works in taka; the API stores paisa.
const taka = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter an amount in taka, e.g. 60");

const formSchema = z.object({
  siteName: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(160),
  supportEmail: z.union([z.literal(""), z.email("Enter a valid email")]),
  supportPhone: z.string().trim().max(30),
  address: z.string().trim().max(300),
  flatShipping: taka,
  freeOver: z.union([z.literal(""), taka]),
});
type FormValues = z.infer<typeof formSchema>;

const orNull = (value: string) => value.trim() || null;

export function SiteSettingsForm({ settings }: { settings: SiteSettings }) {
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      siteName: settings.siteName,
      tagline: settings.tagline ?? "",
      supportEmail: settings.supportEmail ?? "",
      supportPhone: settings.supportPhone ?? "",
      address: settings.address ?? "",
      flatShipping: String(toMajor(settings.shipping.flatMinor)),
      freeOver:
        settings.shipping.freeOverMinor === null
          ? ""
          : String(toMajor(settings.shipping.freeOverMinor)),
    },
  });

  async function onSubmit(values: FormValues) {
    const { error } = await api.PUT("/api/v1/admin/settings", {
      body: {
        siteName: values.siteName,
        tagline: orNull(values.tagline),
        supportEmail: orNull(values.supportEmail),
        supportPhone: orNull(values.supportPhone),
        address: orNull(values.address),
        shipping: {
          flatMinor: toMinor(values.flatShipping),
          freeOverMinor: values.freeOver ? toMinor(values.freeOver) : null,
        },
      },
    });
    if (error) {
      toast.error(apiErrorMessage(error, "Could not save the settings"));
      return;
    }
    await revalidateSite();
    toast.success("Settings saved");
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Store</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <TextField control={form.control} name="siteName" label="Store name" />
            <TextField
              control={form.control}
              name="tagline"
              label="Tagline"
              description="Shown in the footer."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                control={form.control}
                name="supportEmail"
                label="Support email"
                type="email"
              />
              <TextField
                control={form.control}
                name="supportPhone"
                label="Support phone"
                type="tel"
              />
            </div>
            <TextareaField control={form.control} name="address" label="Address" rows={2} />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Delivery</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                control={form.control}
                name="flatShipping"
                label="Delivery charge (৳)"
                inputMode="decimal"
                description="Charged once per order."
              />
              <TextField
                control={form.control}
                name="freeOver"
                label="Free delivery from (৳)"
                inputMode="decimal"
                description="Leave empty to always charge delivery."
              />
            </div>
          </FieldGroup>
        </CardContent>
      </Card>

      <Button type="submit" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? <Spinner /> : null} Save settings
      </Button>
    </form>
  );
}
