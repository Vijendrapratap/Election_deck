import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/rbac";
import { getBrandingSetting } from "@/lib/settings";
import { AdminSettingsClient } from "@/components/AdminSettingsClient";

export default async function AdminSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const branding = await getBrandingSetting();
  return <AdminSettingsClient initial={branding} />;
}
