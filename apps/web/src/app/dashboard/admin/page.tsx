import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import { formatMoney, ORDER_STATUS_LABELS } from "@medistore/validators";
import type { Metadata } from "next";
import Link from "next/link";
import {
  BarList,
  LowStockCard,
  parseDays,
  RangeTabs,
  StatTile,
  TopProductsCard,
} from "@/components/dashboard/overview-parts";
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
  const { data } = await api.GET("/api/v1/admin/overview", { params: { query: { days } } });
  if (!data) throw new Error("Could not load the overview");
  const { totals } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl">Overview</h1>
          <p className="text-muted-foreground text-sm">
            Sales exclude cancelled and refunded orders.
          </p>
        </div>
        <RangeTabs days={days} basePath="/dashboard/admin" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Sales" value={formatMoney(totals.salesMinor)} hint={`Last ${days} days`} />
        <StatTile
          label="Orders"
          value={totals.orders.toLocaleString("en")}
          hint={`Average ${formatMoney(totals.averageOrderMinor)}`}
          href="/dashboard/admin/orders"
        />
        <StatTile
          label="Customers"
          value={totals.customers.toLocaleString("en")}
          hint={`${totals.sellers} sellers · ${totals.activeProducts} products listed`}
          href="/dashboard/admin/users"
        />
        <StatTile
          label="Seller applications"
          value={totals.pendingSellerApplications.toLocaleString("en")}
          hint="Waiting for review"
          href="/dashboard/admin/sellers"
        />
      </div>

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
