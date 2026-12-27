import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/rbac";
import { getBrandingSetting } from "@/lib/settings";
import { LoginClient } from "@/components/LoginClient";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");
  const branding = await getBrandingSetting();

  return <LoginClient branding={branding} />;
}
