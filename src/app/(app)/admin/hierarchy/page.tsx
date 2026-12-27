import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/rbac";
import { AdminHierarchyClient } from "@/components/AdminHierarchyClient";

export default async function AdminHierarchyPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect(user.role === "BLOCK_HEAD" ? "/update" : "/report");

  const parties = await prisma.party.findMany({
    orderBy: { name: "asc" },
    include: {
      districts: {
        orderBy: { name: "asc" },
        include: {
          vidhanSabhas: {
            orderBy: { code: "asc" },
            include: {
              blocks: {
                orderBy: { name: "asc" },
                include: {
                  gramPanchayats: {
                    orderBy: { name: "asc" },
                    select: {
                      id: true,
                      code: true,
                      name: true,
                      estimatedVoters: true,
                      _count: { select: { booths: true, issues: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  return <AdminHierarchyClient initialParties={parties} />;
}
