import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/rbac";
import { AdminImportClient } from "@/components/AdminImportClient";

export default async function AdminImportPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  return <AdminImportClient />;
}
