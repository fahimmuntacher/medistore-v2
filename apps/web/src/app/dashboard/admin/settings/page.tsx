import type { Metadata } from "next";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { userApi } from "@/lib/api-server";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireRole(["admin"], "/dashboard/admin/settings");
  const api = await userApi();
  const { data } = await api.GET("/api/v1/settings");
  if (!data) throw new Error("Could not load the settings");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-semibold text-2xl">Settings</h1>
        <p className="text-muted-foreground text-sm">
          Store details and the delivery charge applied at checkout.
        </p>
      </div>
      <SiteSettingsForm settings={data} />
    </div>
  );
}
