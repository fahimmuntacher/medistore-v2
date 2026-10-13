import { DASHBOARD_HOME } from "@medistore/auth/roles";
import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@medistore/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";
import { SellerApplicationForm } from "@/components/seller-application";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireRole("any", "/account");
  const api = await userApi();
  const { data: application } = await api.GET("/api/v1/sellers/me");

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <h1 className="font-semibold text-3xl">My account</h1>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-[8rem_1fr]">
          <span className="text-muted-foreground">Name</span>
          <span>{user.name}</span>
          <span className="text-muted-foreground">Email</span>
          <span>{user.email}</span>
          <span className="text-muted-foreground">Account type</span>
          <span className="capitalize">{user.role}</span>
        </CardContent>
      </Card>

      {user.role === "customer" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Sell on MediStore
              {application?.status === "pending" ? (
                <Badge variant="secondary">Under review</Badge>
              ) : null}
            </CardTitle>
            <CardDescription>
              Licensed pharmacies can list their products. An admin reviews every application.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {application?.status === "pending" ? (
              <p className="text-muted-foreground text-sm">
                We received your application for <strong>{application.shopName}</strong> (licence{" "}
                {application.licenseNo}). You'll get seller access as soon as it's approved.
              </p>
            ) : (
              <SellerApplicationForm rejected={application?.status === "rejected"} />
            )}
          </CardContent>
        </Card>
      ) : (
        <Button asChild>
          <Link href={DASHBOARD_HOME[user.role]}>Go to your dashboard</Link>
        </Button>
      )}
    </div>
  );
}
