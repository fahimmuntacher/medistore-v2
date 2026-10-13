"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { components } from "@medistore/api-client";
import { Button } from "@medistore/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@medistore/ui/components/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@medistore/ui/components/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@medistore/ui/components/select";
import { Spinner } from "@medistore/ui/components/spinner";
import { Switch } from "@medistore/ui/components/switch";
import { DOSAGE_FORMS, dosageFormSchema, toMajor, toMinor } from "@medistore/validators";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { revalidateCatalog } from "@/app/actions";
import { TextareaField, TextField } from "@/components/form-fields";
import { api, apiErrorMessage } from "@/lib/api";
import { ImageUploader } from "./image-uploader";

type Category = components["schemas"]["CategoryDto_Output"];
type Product = components["schemas"]["ProductDetailDto"];

const money = z
  .string()
  .trim()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount like 120 or 99.50");

// The form edits taka as text; the API takes integer paisa.
const formSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    genericName: z.string().trim().min(2, "Enter the generic name").max(160),
    strength: z.string().trim().max(60),
    dosageForm: dosageFormSchema,
    manufacturer: z.string().trim().min(2).max(120),
    categoryId: z.uuid("Choose a category"),
    description: z.string().trim().min(10, "Write at least a sentence").max(5000),
    price: money.refine((v) => toMinor(v) > 0, "Price must be above zero"),
    salePrice: z.union([z.literal(""), money]),
    stock: z
      .string()
      .trim()
      .regex(/^\d{1,7}$/, "Enter a whole number"),
    requiresPrescription: z.boolean(),
    isActive: z.boolean(),
    images: z.array(z.object({ key: z.string(), url: z.string(), alt: z.string().optional() })),
  })
  .refine((v) => v.salePrice === "" || toMinor(v.salePrice) < toMinor(v.price), {
    message: "Sale price must be lower than the price",
    path: ["salePrice"],
  });
type FormValues = z.infer<typeof formSchema>;

function toFormValues(product?: Product): FormValues {
  return {
    name: product?.name ?? "",
    genericName: product?.genericName ?? "",
    strength: product?.strength ?? "",
    dosageForm: product?.dosageForm ?? "tablet",
    manufacturer: product?.manufacturer ?? "",
    categoryId: product?.category.id ?? "",
    description: product?.description ?? "",
    price: product ? toMajor(product.priceMinor).toFixed(2) : "",
    salePrice: product?.salePriceMinor != null ? toMajor(product.salePriceMinor).toFixed(2) : "",
    stock: String(product?.stock ?? 0),
    requiresPrescription: product?.requiresPrescription ?? false,
    isActive: product?.isActive ?? true,
    images: product?.images.map((i) => ({ key: i.key, url: i.url, alt: i.alt ?? undefined })) ?? [],
  };
}

export function ProductForm({
  product,
  categories,
}: {
  product?: Product;
  categories: Category[];
}) {
  const router = useRouter();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: toFormValues(product),
  });
  const parents = categories.filter((c) => c.parentId === null);

  async function onSubmit(values: FormValues) {
    const body = {
      name: values.name,
      genericName: values.genericName,
      strength: values.strength || null,
      dosageForm: values.dosageForm,
      manufacturer: values.manufacturer,
      categoryId: values.categoryId,
      description: values.description,
      priceMinor: toMinor(values.price),
      salePriceMinor: values.salePrice === "" ? null : toMinor(values.salePrice),
      stock: Number(values.stock),
      requiresPrescription: values.requiresPrescription,
      isActive: values.isActive,
      images: values.images.map(({ key, alt }) => ({ key, alt })),
    };
    const { data, error } = product
      ? await api.PATCH("/api/v1/seller/products/{id}", {
          params: { path: { id: product.id } },
          body,
        })
      : await api.POST("/api/v1/seller/products", { body });
    if (!data) {
      toast.error(apiErrorMessage(error, "Could not save the product"));
      return;
    }
    await revalidateCatalog();
    toast.success(product ? "Product updated" : "Product created");
    router.push("/dashboard/seller/products");
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  control={form.control}
                  name="name"
                  label="Brand name"
                  placeholder="Napa Extra"
                />
                <TextField
                  control={form.control}
                  name="genericName"
                  label="Generic name"
                  placeholder="Paracetamol + Caffeine"
                />
                <TextField
                  control={form.control}
                  name="strength"
                  label="Strength"
                  placeholder="500 mg + 65 mg"
                />
                <Controller
                  control={form.control}
                  name="dosageForm"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="dosageForm">Dosage form</FieldLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="dosageForm" className="w-full capitalize">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DOSAGE_FORMS.map((f) => (
                            <SelectItem key={f} value={f} className="capitalize">
                              {f}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldError errors={[fieldState.error]} />
                    </Field>
                  )}
                />
                <TextField control={form.control} name="manufacturer" label="Manufacturer" />
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="categoryId">Category</FieldLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          id="categoryId"
                          className="w-full"
                          aria-invalid={fieldState.invalid}
                        >
                          <SelectValue placeholder="Choose a category" />
                        </SelectTrigger>
                        <SelectContent>
                          {parents.map((parent) => (
                            <SelectGroup key={parent.id}>
                              <SelectLabel>{parent.name}</SelectLabel>
                              <SelectItem value={parent.id}>{parent.name}</SelectItem>
                              {categories
                                .filter((c) => c.parentId === parent.id)
                                .map((child) => (
                                  <SelectItem key={child.id} value={child.id} className="pl-6">
                                    {child.name}
                                  </SelectItem>
                                ))}
                            </SelectGroup>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldError errors={[fieldState.error]} />
                    </Field>
                  )}
                />
              </div>
              <TextareaField
                control={form.control}
                name="description"
                label="Description"
                rows={6}
                description="Pack size, indications and storage. Shown on the product page."
              />
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Images</CardTitle>
          </CardHeader>
          <CardContent>
            <Controller
              control={form.control}
              name="images"
              render={({ field }) => (
                <ImageUploader value={field.value} onChange={field.onChange} />
              )}
            />
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Pricing & stock</CardTitle>
            <CardDescription>Prices in taka (৳).</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <TextField control={form.control} name="price" label="Price" inputMode="decimal" />
              <TextField
                control={form.control}
                name="salePrice"
                label="Sale price"
                inputMode="decimal"
                description="Optional. Leave empty for no discount."
              />
              <TextField
                control={form.control}
                name="stock"
                label="Units in stock"
                inputMode="numeric"
              />
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Availability</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <SwitchField
                control={form.control}
                name="requiresPrescription"
                label="Prescription required"
                description="Customers must upload a prescription before the order ships."
              />
              <SwitchField
                control={form.control}
                name="isActive"
                label="Listed in the store"
                description="Turn off to hide the product without deleting it."
              />
            </FieldGroup>
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Spinner /> : null}
            {product ? "Save changes" : "Create product"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

function SwitchField({
  control,
  name,
  label,
  description,
}: {
  control: ReturnType<typeof useForm<FormValues>>["control"];
  name: "requiresPrescription" | "isActive";
  label: string;
  description: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            <FieldDescription>{description}</FieldDescription>
          </FieldContent>
          <Switch id={name} checked={field.value} onCheckedChange={field.onChange} />
        </Field>
      )}
    />
  );
}
