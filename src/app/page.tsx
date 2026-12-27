import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/rbac";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "ADMIN") redirect("/admin");
  if (user.role === "BLOCK_HEAD") redirect("/update");
  redirect("/report");
}
