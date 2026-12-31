import { Card, CardContent, CardHeader, CardTitle } from "@medistore/ui/components/card";
import { formatMoney } from "@medistore/validators";
import { Banknote, ClipboardList, Package, Receipt } from "lucide-react";
import type { Metadata } from "next";
import {
  LowStockCard,
  parseDays,
  RangeTabs,
  StatTile,
  TopProductsCard,
} from "@/components/dashboard/overview-parts";
import { PageHeader } from "@/components/dashboard/page-header";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Overview" };

type Props = { searchParams: Promise<{ days?: string }> };

export default async function SellerOverviewPage({ searchParams }: Props) {
  await requireRole(["seller"], "/dashboard/seller");
  const days = parseDays((await searchParams).days);
  const api = await userApi();
  const { data } = await api.GET("/api/v1/seller/overview", { params: { query: { days } } });
  if (!data) throw new Error("Could not load the overview");
  const { totals } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Your items only, excluding cancellations."
        actions={<RangeTabs days={days} basePath="/dashboard/seller" />}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Sales"
          value={formatMoney(totals.salesMinor)}
          hint={`Last ${days} days`}
          icon={Banknote}
        />
        <StatTile
          label="Orders"
          value={totals.orders.toLocaleString("en")}
          hint={`${totals.unitsSold} units sold`}
          href="/dashboard/seller/orders"
          icon={Receipt}
        />
        <StatTile
          label="Items to fulfil"
          value={totals.openItems.toLocaleString("en")}
          hint="Pending or processing"
          href="/dashboard/seller/orders?status=pending"
          icon={ClipboardList}
          tone={totals.openItems > 0 ? "attention" : "default"}
        />
        <StatTile
          label="Products listed"
          value={totals.activeProducts.toLocaleString("en")}
          hint={`${totals.lowStock} low on stock`}
          href="/dashboard/seller/products"
          icon={Package}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sales per day</CardTitle>
        </CardHeader>
        <CardContent>
          <SalesChart points={data.salesByDay} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <TopProductsCard products={data.topProducts} />
        <LowStockCard
          products={data.lowStock}
          showShop={false}
          editHref={(id) => `/dashboard/seller/products/${id}`}
        />
      </div>
    </div>
  );
}
