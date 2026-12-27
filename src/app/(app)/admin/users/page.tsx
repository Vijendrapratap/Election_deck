import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/rbac";
import { AdminUsersClient } from "@/components/AdminUsersClient";

export default async function AdminUsersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const [users, vidhanSabhas, gps] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
      include: {
        vidhanSabhaScopes: { include: { vidhanSabha: { select: { id: true, code: true, name: true } } } },
        gramPanchayatScopes: {
          include: {
            gramPanchayat: { select: { id: true, code: true, name: true, block: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.vidhanSabha.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    prisma.gramPanchayat.findMany({
      orderBy: [{ block: { name: "asc" } }, { name: "asc" }],
      select: { id: true, code: true, name: true, block: { select: { name: true } } },
    }),
  ]);

  return (
    <AdminUsersClient
      initialUsers={users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isVerified: u.isVerified,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
        vidhanSabhaIds: u.vidhanSabhaScopes.map((s) => s.vidhanSabhaId),
        gramPanchayatIds: u.gramPanchayatScopes.map((s) => s.gramPanchayatId),
        scopeLabels:
          u.role === "ADMIN"
            ? ["All Constituencies"]
            : u.role === "MINISTER"
              ? u.vidhanSabhaScopes.map((s) => `${s.vidhanSabha.name} (${s.vidhanSabha.code})`)
              : u.gramPanchayatScopes.map((s) => `${s.gramPanchayat.name} · ${s.gramPanchayat.block.name}`),
      }))}
      vidhanSabhas={vidhanSabhas}
      gramPanchayats={gps.map((g) => ({
        id: g.id,
        label: `${g.name} (${g.block.name})`,
      }))}
    />
  );
}
