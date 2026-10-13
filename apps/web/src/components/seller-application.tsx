"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@medistore/ui/components/alert";
import { Button } from "@medistore/ui/components/button";
import { FieldGroup } from "@medistore/ui/components/field";
import { Spinner } from "@medistore/ui/components/spinner";
import { type SellerApplicationInput, sellerApplicationInput } from "@medistore/validators";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { TextField } from "@/components/form-fields";
import { api, apiErrorMessage } from "@/lib/api";

export function SellerApplicationForm({ rejected }: { rejected: boolean }) {
  const router = useRouter();
  const form = useForm<SellerApplicationInput>({
    resolver: zodResolver(sellerApplicationInput),
    defaultValues: { shopName: "", licenseNo: "", phone: "" },
  });

  async function onSubmit(values: SellerApplicationInput) {
    const { error } = await api.POST("/api/v1/sellers/apply", {
      body: { ...values, phone: values.phone || undefined },
    });
    if (error) {
      toast.error(apiErrorMessage(error, "Could not submit your application"));
      return;
    }
    toast.success("Application submitted. We'll review it shortly.");
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {rejected ? (
          <Alert variant="destructive">
            <AlertTitle>Your previous application was not approved</AlertTitle>
            <AlertDescription>Check your licence details and apply again.</AlertDescription>
          </Alert>
        ) : null}
        <TextField control={form.control} name="shopName" label="Pharmacy name" />
        <TextField
          control={form.control}
          name="licenseNo"
          label="Drug licence number"
          description="Issued by the Directorate General of Drug Administration (DGDA)."
        />
        <TextField
          control={form.control}
          name="phone"
          label="Phone (optional)"
          type="tel"
          autoComplete="tel"
        />
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null} Apply to sell
        </Button>
      </FieldGroup>
    </form>
  );
}
