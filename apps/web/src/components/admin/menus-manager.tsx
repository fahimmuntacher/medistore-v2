"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import { Checkbox } from "@medistore/ui/components/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@medistore/ui/components/dialog";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@medistore/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@medistore/ui/components/select";
import { Skeleton } from "@medistore/ui/components/skeleton";
import { Spinner } from "@medistore/ui/components/spinner";
import { MENU_POSITIONS, menuUrlSchema, ROLES, type Role } from "@medistore/validators";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { revalidateSite } from "@/app/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { TextField } from "@/components/form-fields";
import { api, apiErrorMessage } from "@/lib/api";
import type { Menu, MenuItem } from "@/lib/types";

const QUERY_KEY = ["menus"];
const sortOrder = z.string().regex(/^\d{1,4}$/, "A whole number");

const menuForm = z.object({
  name: z.string().trim().min(1).max(60),
  position: z.enum(MENU_POSITIONS),
  sortOrder,
});
const itemForm = z.object({
  label: z.string().trim().min(1).max(60),
  url: menuUrlSchema,
  sortOrder,
  allowedRoles: z.array(z.enum(ROLES)),
});

type Dialogs =
  | { kind: "menu"; menu?: Menu }
  | { kind: "item"; menuId: string; item?: MenuItem }
  | null;

/** Header and footer menus. Footer menus become columns; header menus are flattened into links. */
export function MenusManager() {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<Dialogs>(null);

  const menus = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/menus");
      if (!data) throw new Error(apiErrorMessage(error, "Could not load menus"));
      return data.items;
    },
  });

  async function changed(message: string) {
    toast.success(message);
    setDialog(null);
    await revalidateSite();
    await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  }

  const remove = useMutation({
    mutationFn: async (target: { kind: "menu" | "item"; id: string }) => {
      const options = { params: { path: { id: target.id } } };
      const { error, response } =
        target.kind === "menu"
          ? await api.DELETE("/api/v1/admin/menus/{id}", options)
          : await api.DELETE("/api/v1/admin/menu-items/{id}", options);
      if (!response.ok) throw new Error(apiErrorMessage(error, "Could not delete"));
    },
    onSuccess: () => changed("Deleted"),
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="space-y-6">
      <Button onClick={() => setDialog({ kind: "menu" })}>
        <Plus /> New menu
      </Button>

      {menus.isPending ? <Skeleton className="h-40 w-full" /> : null}
      {menus.isError ? <p className="text-destructive text-sm">{menus.error.message}</p> : null}

      {MENU_POSITIONS.map((position) => {
        const list = menus.data?.filter((menu) => menu.position === position) ?? [];
        return (
          <section key={position} className="space-y-3">
            <h2 className="font-medium text-lg capitalize">{position}</h2>
            {menus.data && list.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No {position} menus; the site shows its built-in links.
              </p>
            ) : null}
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((menu) => (
                <Card key={menu.id}>
                  <CardHeader className="flex flex-row items-center gap-2">
                    <CardTitle className="flex-1">
                      {menu.name}{" "}
                      <span className="font-normal text-muted-foreground text-xs">
                        order {menu.sortOrder}
                      </span>
                    </CardTitle>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDialog({ kind: "menu", menu })}
                      aria-label={`Edit ${menu.name}`}
                    >
                      <Pencil />
                    </Button>
                    <ConfirmDelete
                      title={`Delete the ${menu.name} menu?`}
                      description="Its links are deleted too."
                      disabled={remove.isPending}
                      onConfirm={() => remove.mutate({ kind: "menu", id: menu.id })}
                    />
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ul className="divide-y rounded-md border">
                      {menu.items.length === 0 ? (
                        <li className="p-3 text-muted-foreground text-sm">No links yet.</li>
                      ) : null}
                      {menu.items.map((item) => (
                        <li key={item.id} className="flex items-center gap-2 p-2 pl-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm">{item.label}</p>
                            <p className="truncate text-muted-foreground text-xs">{item.url}</p>
                          </div>
                          {item.allowedRoles.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {item.allowedRoles.map((role) => (
                                <Badge key={role} variant="outline" className="capitalize">
                                  {role}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <Badge variant="secondary">Everyone</Badge>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDialog({ kind: "item", menuId: menu.id, item })}
                            aria-label={`Edit ${item.label}`}
                          >
                            <Pencil />
                          </Button>
                          <ConfirmDelete
                            title={`Delete the ${item.label} link?`}
                            description="It disappears from the site right away."
                            disabled={remove.isPending}
                            onConfirm={() => remove.mutate({ kind: "item", id: item.id })}
                          />
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialog({ kind: "item", menuId: menu.id })}
                    >
                      <Plus /> Add link
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        );
      })}

      <Dialog open={dialog !== null} onOpenChange={(open) => (open ? null : setDialog(null))}>
        <DialogContent>
          {dialog?.kind === "menu" ? (
            <MenuForm key={dialog.menu?.id ?? "new"} menu={dialog.menu} onSaved={changed} />
          ) : null}
          {dialog?.kind === "item" ? (
            <ItemForm
              key={dialog.item?.id ?? "new"}
              menuId={dialog.menuId}
              item={dialog.item}
              onSaved={changed}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MenuForm({ menu, onSaved }: { menu?: Menu; onSaved: (message: string) => void }) {
  const form = useForm<z.infer<typeof menuForm>>({
    resolver: zodResolver(menuForm),
    defaultValues: {
      name: menu?.name ?? "",
      position: menu?.position ?? "footer",
      sortOrder: String(menu?.sortOrder ?? 0),
    },
  });

  async function onSubmit(values: z.infer<typeof menuForm>) {
    const body = { ...values, sortOrder: Number(values.sortOrder) };
    const { data, error } = menu
      ? await api.PATCH("/api/v1/admin/menus/{id}", { params: { path: { id: menu.id } }, body })
      : await api.POST("/api/v1/admin/menus", { body });
    if (!data) {
      toast.error(apiErrorMessage(error, "Could not save the menu"));
      return;
    }
    onSaved(menu ? "Menu updated" : "Menu created");
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <DialogHeader>
        <DialogTitle>{menu ? "Edit menu" : "New menu"}</DialogTitle>
        <DialogDescription>Footer menus appear as columns, in order.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="py-4">
        <TextField control={form.control} name="name" label="Name" />
        <div className="grid grid-cols-2 gap-4">
          <Controller
            control={form.control}
            name="position"
            render={({ field }) => (
              <Field>
                <FieldLabel>Position</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="capitalize">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MENU_POSITIONS.map((p) => (
                      <SelectItem key={p} value={p} className="capitalize">
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
          <TextField control={form.control} name="sortOrder" label="Order" inputMode="numeric" />
        </div>
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null} Save
        </Button>
      </DialogFooter>
    </form>
  );
}

function ItemForm({
  menuId,
  item,
  onSaved,
}: {
  menuId: string;
  item?: MenuItem;
  onSaved: (message: string) => void;
}) {
  const form = useForm<z.infer<typeof itemForm>>({
    resolver: zodResolver(itemForm),
    defaultValues: {
      label: item?.label ?? "",
      url: item?.url ?? "/",
      sortOrder: String(item?.sortOrder ?? 0),
      allowedRoles: item?.allowedRoles ?? [],
    },
  });

  async function onSubmit(values: z.infer<typeof itemForm>) {
    const body = { ...values, sortOrder: Number(values.sortOrder) };
    const { data, error } = item
      ? await api.PATCH("/api/v1/admin/menu-items/{id}", {
          params: { path: { id: item.id } },
          body,
        })
      : await api.POST("/api/v1/admin/menus/{id}/items", {
          params: { path: { id: menuId } },
          body,
        });
    if (!data) {
      toast.error(apiErrorMessage(error, "Could not save the link"));
      return;
    }
    onSaved(item ? "Link updated" : "Link added");
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <DialogHeader>
        <DialogTitle>{item ? "Edit link" : "New link"}</DialogTitle>
        <DialogDescription>
          Use a site path like /shop?rx=false, or a full https:// address.
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="py-4">
        <div className="grid grid-cols-[1fr_6rem] gap-4">
          <TextField control={form.control} name="label" label="Label" />
          <TextField control={form.control} name="sortOrder" label="Order" inputMode="numeric" />
        </div>
        <TextField control={form.control} name="url" label="Link" />
        <Controller
          control={form.control}
          name="allowedRoles"
          render={({ field }) => (
            <FieldSet>
              <FieldLegend variant="label">Visible to</FieldLegend>
              <p className="text-muted-foreground text-xs">Tick none to show it to everyone.</p>
              <div className="flex flex-wrap gap-4">
                {ROLES.map((role: Role) => (
                  <Field key={role} orientation="horizontal" className="w-auto">
                    <Checkbox
                      id={`role-${role}`}
                      checked={field.value.includes(role)}
                      onCheckedChange={(checked) =>
                        field.onChange(
                          checked ? [...field.value, role] : field.value.filter((r) => r !== role),
                        )
                      }
                    />
                    <FieldLabel htmlFor={`role-${role}`} className="font-normal capitalize">
                      {role}
                    </FieldLabel>
                  </Field>
                ))}
              </div>
            </FieldSet>
          )}
        />
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null} Save
        </Button>
      </DialogFooter>
    </form>
  );
}
