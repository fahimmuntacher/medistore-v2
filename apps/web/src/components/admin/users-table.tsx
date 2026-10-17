"use client";

import { type AppRole, isRole } from "@medistore/auth/roles";
import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import { Input } from "@medistore/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@medistore/ui/components/select";
import { Skeleton } from "@medistore/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@medistore/ui/components/table";
import { ROLES } from "@medistore/validators";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, ChevronLeft, ChevronRight, Search, ShieldCheck } from "lucide-react";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { formatDate } from "@/lib/format";

const PAGE_SIZE = 20;
const ALL = "all";

interface ListedUser {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  banned?: boolean | null;
  emailVerified: boolean;
  createdAt: string | Date;
}

/** Users via Better Auth's admin plugin, which also revokes sessions on ban and role change. */
export function UsersTable({ currentUserId }: { currentUserId: string }) {
  const queryClient = useQueryClient();
  const [{ q, role, page }, setParams] = useQueryStates({
    q: parseAsString.withDefault(""),
    role: parseAsStringLiteral([ALL, ...ROLES] as const).withDefault(ALL),
    page: parseAsInteger.withDefault(1),
  });
  const [search, setSearch] = useState(q);

  useEffect(() => {
    const id = setTimeout(() => {
      if (search !== q) void setParams({ q: search || null, page: null });
    }, 300);
    return () => clearTimeout(id);
  }, [search, q, setParams]);

  const users = useQuery({
    queryKey: ["admin-users", { q, role, page }],
    queryFn: async () => {
      const { data, error } = await authClient.admin.listUsers({
        query: {
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
          sortBy: "createdAt",
          sortDirection: "desc",
          ...(q
            ? {
                searchValue: q,
                searchField: q.includes("@") ? "email" : "name",
                searchOperator: "contains",
              }
            : {}),
          ...(role !== ALL ? { filterField: "role", filterValue: role, filterOperator: "eq" } : {}),
        },
      });
      if (!data) throw new Error(error?.message ?? "Could not load users");
      return data as { users: ListedUser[]; total: number };
    },
    placeholderData: keepPreviousData,
  });

  const update = useMutation({
    mutationFn: async (
      action:
        | { type: "role"; userId: string; role: AppRole }
        | { type: "ban"; userId: string }
        | { type: "unban"; userId: string },
    ) => {
      const { error } =
        action.type === "role"
          ? await authClient.admin.setRole({ userId: action.userId, role: action.role })
          : action.type === "ban"
            ? await authClient.admin.banUser({
                userId: action.userId,
                banReason: "Banned by an admin",
              })
            : await authClient.admin.unbanUser({ userId: action.userId });
      if (error) throw new Error(error.message ?? "Could not update the user");
      return action;
    },
    onSuccess: async (action) => {
      toast.success(
        action.type === "role"
          ? `Role changed to ${action.role}`
          : action.type === "ban"
            ? "User banned"
            : "User unbanned",
      );
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const total = users.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            className="-translate-y-1/2 absolute top-1/2 left-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Name or email"
            aria-label="Search users"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          value={role}
          onValueChange={(value) =>
            void setParams({ role: value === ALL ? null : (value as typeof role), page: null })
          }
        >
          <SelectTrigger className="w-40" aria-label="Role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All roles</SelectItem>
            {ROLES.map((r) => (
              <SelectItem key={r} value={r} className="capitalize">
                {r}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.isPending ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Skeleton className="h-24 w-full" />
                </TableCell>
              </TableRow>
            ) : null}
            {users.isError ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-destructive">
                  {users.error.message}
                </TableCell>
              </TableRow>
            ) : null}
            {users.data?.users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  No users match.
                </TableCell>
              </TableRow>
            ) : null}
            {users.data?.users.map((user) => {
              const self = user.id === currentUserId;
              const userRole = isRole(user.role) ? user.role : "customer";
              return (
                <TableRow key={user.id}>
                  <TableCell>
                    <p className="text-sm">
                      {user.name}{" "}
                      {self ? <span className="text-muted-foreground">(you)</span> : null}
                    </p>
                    <p className="text-muted-foreground text-xs">{user.email}</p>
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(user.createdAt)}</TableCell>
                  <TableCell>
                    <Select
                      value={userRole}
                      disabled={self || update.isPending}
                      onValueChange={(value) =>
                        isRole(value) &&
                        update.mutate({ type: "role", userId: user.id, role: value })
                      }
                    >
                      <SelectTrigger
                        size="sm"
                        className="w-32 capitalize"
                        aria-label={`Role of ${user.name}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {/* Sellers come from approved applications, not from here. */}
                        {ROLES.filter((r) => r !== "seller" || userRole === "seller").map((r) => (
                          <SelectItem key={r} value={r} className="capitalize">
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {user.banned ? <Badge variant="destructive">Banned</Badge> : null}
                      {user.emailVerified ? null : <Badge variant="outline">Unverified</Badge>}
                      {!user.banned && user.emailVerified ? (
                        <Badge variant="secondary">Active</Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {self ? null : user.banned ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={update.isPending}
                        onClick={() => update.mutate({ type: "unban", userId: user.id })}
                      >
                        <ShieldCheck /> Unban
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        disabled={update.isPending}
                        onClick={() => update.mutate({ type: "ban", userId: user.id })}
                      >
                        <Ban /> Ban
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <span className="text-muted-foreground">
            Page {page} of {totalPages} · {total} users
          </span>
          <Button
            variant="outline"
            size="icon"
            disabled={page <= 1}
            onClick={() => void setParams({ page: page - 1 })}
            aria-label="Previous page"
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={page >= totalPages}
            onClick={() => void setParams({ page: page + 1 })}
            aria-label="Next page"
          >
            <ChevronRight />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
