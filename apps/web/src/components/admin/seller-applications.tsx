"use client";

import type { components } from "@medistore/api-client";
import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import { Skeleton } from "@medistore/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@medistore/ui/components/table";
import { cn } from "@medistore/ui/lib/utils";
import { SELLER_STATUSES, type SellerStatus } from "@medistore/validators";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { toast } from "sonner";
import { api, apiErrorMessage } from "@/lib/api";

type Application = components["schemas"]["SellerProfileDto"];

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export function SellerApplications() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useQueryState(
    "status",
    parseAsStringLiteral(SELLER_STATUSES).withDefault("pending"),
  );

  const applications = useQuery({
    queryKey: ["seller-applications", status],
    queryFn: async () => {
      const { data, error } = await api.GET("/api/v1/admin/sellers", {
        params: { query: { status } },
      });
      if (!data) throw new Error(apiErrorMessage(error, "Could not load applications"));
      return data.items;
    },
  });

  const review = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approve" | "reject" }) => {
      const path = { params: { path: { id } } };
      const { data, error } =
        decision === "approve"
          ? await api.POST("/api/v1/admin/sellers/{id}/approve", path)
          : await api.POST("/api/v1/admin/sellers/{id}/reject", path);
      if (!data) throw new Error(apiErrorMessage(error, "Could not update the application"));
      return data;
    },
    onSuccess: async (data: Application) => {
      toast.success(`${data.shopName} ${data.status === "approved" ? "approved" : "rejected"}`);
      await queryClient.invalidateQueries({ queryKey: ["seller-applications"] });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="space-y-4">
      <div
        className="inline-flex rounded-md border bg-muted p-1"
        role="tablist"
        aria-label="Application status"
      >
        {SELLER_STATUSES.map((s: SellerStatus) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            onClick={() => void setStatus(s)}
            className={cn(
              "rounded px-3 py-1 font-medium text-sm capitalize transition-colors",
              status === s
                ? "bg-background shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pharmacy</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Licence</TableHead>
              <TableHead>Applied</TableHead>
              <TableHead className="w-48" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {applications.isPending ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Skeleton className="h-16 w-full" />
                </TableCell>
              </TableRow>
            ) : null}
            {applications.data?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  No {status} applications.
                </TableCell>
              </TableRow>
            ) : null}
            {applications.data?.map((application) => (
              <TableRow key={application.id}>
                <TableCell>
                  <p className="font-medium">{application.shopName}</p>
                  {application.phone ? (
                    <p className="text-muted-foreground text-xs">{application.phone}</p>
                  ) : null}
                </TableCell>
                <TableCell>
                  <p>{application.user.name}</p>
                  <p className="text-muted-foreground text-xs">{application.user.email}</p>
                </TableCell>
                <TableCell className="font-mono text-xs">{application.licenseNo}</TableCell>
                <TableCell className="text-sm">
                  {dateFormat.format(new Date(application.createdAt))}
                </TableCell>
                <TableCell>
                  {application.status === "pending" ? (
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        disabled={review.isPending}
                        onClick={() => review.mutate({ id: application.id, decision: "approve" })}
                      >
                        <Check /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={review.isPending}
                        onClick={() => review.mutate({ id: application.id, decision: "reject" })}
                      >
                        <X /> Reject
                      </Button>
                    </div>
                  ) : (
                    <Badge
                      variant={application.status === "approved" ? "secondary" : "outline"}
                      className="capitalize"
                    >
                      {application.status}
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
