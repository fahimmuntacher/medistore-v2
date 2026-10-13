"use client";

import { zodResolver } from "@hookform/resolvers/zod";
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
import { Field, FieldError, FieldGroup, FieldLabel } from "@medistore/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@medistore/ui/components/select";
import { Skeleton } from "@medistore/ui/components/skeleton";
import { Spinner } from "@medistore/ui/components/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@medistore/ui/components/table";
import { slugify } from "@medistore/validators";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { revalidateCatalog } from "@/app/actions";
import { CATEGORY_ICON_NAMES, CategoryIcon } from "@/components/category-icon";
import { ConfirmDelete } from "@/components/confirm-delete";
import { TextField } from "@/components/form-fields";
import { api, apiErrorMessage } from "@/lib/api";

type Category = components["schemas"]["CategoryDto_Output"];

const NONE = "none";
const formSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .regex(/^([a-z0-9]+(?:-[a-z0-9]+)*)?$/, "Lowercase letters, numbers and hyphens"),
  icon: z.string(),
  parentId: z.string(),
});
type FormValues = z.infer<typeof formSchema>;

const QUERY_KEY = ["categories"];

export function CategoriesManager() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Category | "new" | null>(null);

  const categories = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/categories");
      if (!data) throw new Error("Could not load categories");
      return data.items;
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error, response } = await api.DELETE("/api/v1/categories/{id}", {
        params: { path: { id } },
      });
      if (!response.ok) throw new Error(apiErrorMessage(error, "Could not delete the category"));
    },
    onSuccess: async () => {
      toast.success("Category deleted");
      await revalidateCatalog();
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error) => toast.error(error.message),
  });

  const all = categories.data ?? [];
  // Parents first, each followed by its children.
  const ordered = all
    .filter((c) => c.parentId === null)
    .flatMap((parent) => [parent, ...all.filter((c) => c.parentId === parent.id)]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> New category
        </Button>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead className="text-right">Products</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.isPending ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <Skeleton className="h-24 w-full" />
                </TableCell>
              </TableRow>
            ) : null}
            {ordered.map((category) => {
              const hasChildren = all.some((c) => c.parentId === category.id);
              const deletable = category.productCount === 0 && !hasChildren;
              return (
                <TableRow key={category.id}>
                  <TableCell>
                    <span
                      className={`flex items-center gap-2 ${category.parentId ? "pl-6" : "font-medium"}`}
                    >
                      <CategoryIcon name={category.icon} className="size-4 text-primary" />
                      {category.name}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-muted-foreground text-xs">
                    {category.slug}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{category.productCount}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${category.name}`}
                        onClick={() => setEditing(category)}
                      >
                        <Pencil />
                      </Button>
                      <ConfirmDelete
                        title={`Delete ${category.name}?`}
                        description="Only empty categories (no products or subcategories) can be deleted."
                        disabled={!deletable || remove.isPending}
                        onConfirm={() => remove.mutate(category.id)}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <CategoryDialog
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        category={editing}
        parents={all.filter(
          (c) => c.parentId === null && (editing === "new" || c.id !== editing?.id),
        )}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

function CategoryDialog({
  category,
  parents,
  onClose,
}: {
  category: Category | "new" | null;
  parents: Category[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const existing = category && category !== "new" ? category : null;
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: existing?.name ?? "",
      slug: existing?.slug ?? "",
      icon: existing?.icon ?? NONE,
      parentId: existing?.parentId ?? NONE,
    },
  });

  async function onSubmit(values: FormValues) {
    const body = {
      name: values.name,
      slug: values.slug || slugify(values.name),
      icon: values.icon === NONE ? undefined : values.icon,
      parentId: values.parentId === NONE ? null : values.parentId,
    };
    const { data, error } = existing
      ? await api.PATCH("/api/v1/categories/{id}", { params: { path: { id: existing.id } }, body })
      : await api.POST("/api/v1/categories", { body });
    if (!data) {
      toast.error(apiErrorMessage(error, "Could not save the category"));
      return;
    }
    toast.success(existing ? "Category updated" : "Category created");
    await revalidateCatalog();
    await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    onClose();
  }

  return (
    <Dialog open={category !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <DialogHeader>
            <DialogTitle>{existing ? `Edit ${existing.name}` : "New category"}</DialogTitle>
            <DialogDescription>Categories organise the shop and its filters.</DialogDescription>
          </DialogHeader>
          <FieldGroup className="py-6">
            <TextField control={form.control} name="name" label="Name" />
            <TextField
              control={form.control}
              name="slug"
              label="Slug"
              placeholder={slugify(form.watch("name")) || "auto-generated"}
              description="Used in URLs. Leave empty to generate it from the name."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="icon"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="icon">Icon</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="icon" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>Default</SelectItem>
                        {CATEGORY_ICON_NAMES.map((name) => (
                          <SelectItem key={name} value={name}>
                            <CategoryIcon name={name} className="size-4" /> {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="parentId"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="parentId">Parent</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="parentId" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>None (top level)</SelectItem>
                        {parents.map((parent) => (
                          <SelectItem key={parent.id} value={parent.id}>
                            {parent.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </div>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? <Spinner /> : null} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
