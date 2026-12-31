import { Badge } from "@medistore/ui/components/badge";
import { Button } from "@medistore/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@medistore/ui/components/card";
import { FileWarning, PackageCheck, Receipt, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StatTile } from "@/components/dashboard/overview-parts";
import { PageHeader } from "@/components/dashboard/page-header";
import { RecentOrders } from "@/components/orders/recent-orders";
import { SellerApplicationForm } from "@/components/seller-application";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireRole("any", "/account");
  const api = await userApi();
  const count = async (status: "awaiting_rx" | "shipped" | "delivered") =>
    (await api.GET("/api/v1/orders", { params: { query: { status, limit: 1 } } })).data?.total ?? 0;
  const [{ data: application }, { data: orders }, awaitingRx, onTheWay, delivered] =
    await Promise.all([
      user.role === "customer" ? api.GET("/api/v1/sellers/me") : Promise.resolve({ data: null }),
      api.GET("/api/v1/orders", { params: { query: { limit: 5 } } }),
      count("awaiting_rx"),
      count("shipped"),
      count("delivered"),
    ]);
  const firstName = user.name.split(" ")[0] || user.name;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${firstName}`}
        description="Your orders, prescriptions and delivery addresses in one place."
        actions={
          <Button asChild>
            <Link href="/shop">Shop medicines</Link>
          </Button>
        }
      />

      {awaitingRx > 0 ? (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <FileWarning
                className="mt-0.5 size-5 text-amber-700 dark:text-amber-300"
                aria-hidden
              />
              <div>
                <p className="font-medium">
                  {awaitingRx === 1
                    ? "1 order is waiting for your prescription"
                    : `${awaitingRx} orders are waiting for your prescription`}
                </p>
                <p className="text-muted-foreground text-sm">
                  The pharmacies start once a pharmacist approves it.
                </p>
              </div>
            </div>
            <Button asChild>
              <Link href="/account/prescriptions">Upload prescription</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Orders"
          value={(orders?.total ?? 0).toLocaleString("en")}
          hint="All time"
          href="/account/orders"
          icon={Receipt}
        />
        <StatTile
          label="Need a prescription"
          value={awaitingRx.toLocaleString("en")}
          href="/account/prescriptions"
          icon={FileWarning}
          tone={awaitingRx > 0 ? "attention" : "default"}
        />
        <StatTile
          label="On the way"
          value={onTheWay.toLocaleString("en")}
          href="/account/orders?status=shipped"
          icon={Truck}
        />
        <StatTile
          label="Delivered"
          value={delivered.toLocaleString("en")}
          href="/account/orders?status=delivered"
          icon={PackageCheck}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent orders</CardTitle>
            {orders?.total ? (
              <Link href="/account/orders" className="text-primary text-sm hover:underline">
                All orders
              </Link>
            ) : null}
          </CardHeader>
          <CardContent>
            <RecentOrders orders={orders?.items ?? []} />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm sm:grid-cols-[6rem_1fr]">
              <span className="text-muted-foreground">Name</span>
              <span>{user.name}</span>
              <span className="text-muted-foreground">Email</span>
              <span className="break-all">{user.email}</span>
              <span className="text-muted-foreground">Account</span>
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
                    We received your application for <strong>{application.shopName}</strong>{" "}
                    (licence {application.licenseNo}). You'll get seller access as soon as it's
                    approved.
                  </p>
                ) : (
                  <SellerApplicationForm rejected={application?.status === "rejected"} />
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
