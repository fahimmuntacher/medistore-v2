import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import { formatMoney, ORDER_STATUS_LABELS } from "@medistore/validators";
import { Banknote, FileCheck, Receipt, Store, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  BarList,
  LowStockCard,
  parseDays,
  RangeTabs,
  StatTile,
  StatusPipeline,
  TopProductsCard,
} from "@/components/dashboard/overview-parts";
import { PageHeader } from "@/components/dashboard/page-header";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { RecentOrders } from "@/components/orders/recent-orders";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Overview" };

type Props = { searchParams: Promise<{ days?: string }> };

export default async function AdminOverviewPage({ searchParams }: Props) {
  await requireRole(["admin"], "/dashboard/admin");
  const days = parseDays((await searchParams).days);
  const api = await userApi();
  const [{ data }, { data: rx }] = await Promise.all([
    api.GET("/api/v1/admin/overview", { params: { query: { days } } }),
    api.GET("/api/v1/prescriptions", { params: { query: { status: "pending", limit: 1 } } }),
  ]);
  if (!data) throw new Error("Could not load the overview");
  const pendingRx = rx?.total ?? 0;
  const { totals } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Sales exclude cancelled and refunded orders."
        actions={<RangeTabs days={days} basePath="/dashboard/admin" />}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-5">
        <StatTile
          label="Sales"
          value={formatMoney(totals.salesMinor)}
          hint={`Last ${days} days`}
          icon={Banknote}
        />
        <StatTile
          label="Orders"
          value={totals.orders.toLocaleString("en")}
          hint={`Average ${formatMoney(totals.averageOrderMinor)}`}
          href="/dashboard/admin/orders"
          icon={Receipt}
        />
        <StatTile
          label="Customers"
          value={totals.customers.toLocaleString("en")}
          hint={`${totals.sellers} sellers · ${totals.activeProducts} products listed`}
          href="/dashboard/admin/users"
          icon={Users}
        />
        <StatTile
          label="Prescriptions to review"
          value={pendingRx.toLocaleString("en")}
          hint="Oldest first in the queue"
          href="/dashboard/prescriptions"
          icon={FileCheck}
          tone={pendingRx > 0 ? "attention" : "default"}
        />
        <StatTile
          label="Seller applications"
          value={totals.pendingSellerApplications.toLocaleString("en")}
          hint="Waiting for review"
          href="/dashboard/admin/sellers"
          icon={Store}
          tone={totals.pendingSellerApplications > 0 ? "attention" : "default"}
        />
      </div>

      <section className="space-y-2">
        <h2 className="font-medium text-sm">Orders in the last {days} days, by status</h2>
        <StatusPipeline
          counts={data.ordersByStatus}
          href={(status) => `/dashboard/admin/orders?status=${status}`}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader>
            <CardTitle>Sales per day</CardTitle>
          </CardHeader>
          <CardContent>
            <SalesChart points={data.salesByDay} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Orders by status</CardTitle>
          </CardHeader>
          <CardContent>
            <BarList
              rows={data.ordersByStatus.map((row) => ({
                label: ORDER_STATUS_LABELS[row.status],
                value: row.count,
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <TopProductsCard products={data.topProducts} />
        <LowStockCard products={data.lowStock} showShop />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Latest orders</CardTitle>
          <Link href="/dashboard/admin/orders" className="text-primary text-sm hover:underline">
            All orders
          </Link>
        </CardHeader>
        <CardContent>
          <RecentOrders
            orders={data.recentOrders}
            hrefBase="/dashboard/admin/orders"
            showCustomer
          />
        </CardContent>
      </Card>
    </div>
  );
}
