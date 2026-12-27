import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/rbac";
import { AdminPartiesClient } from "@/components/AdminPartiesClient";

export default async function AdminHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect(user.role === "BLOCK_HEAD" ? "/update" : "/report");

  const parties = await prisma.party.findMany({
    orderBy: { name: "asc" },
    include: {
      districts: {
        include: {
          vidhanSabhas: {
            include: {
              blocks: {
                include: {
                  gramPanchayats: {
                    select: { id: true, booths: { select: { id: true, headStatus: true } } },
                  },
                },
              },
            },
          },
        },
      },
      _count: { select: { users: true } },
    },
  });

  return (
    <AdminPartiesClient
      initialParties={parties.map((p) => {
        const vidhanSabhaCount = p.districts.reduce((s, d) => s + d.vidhanSabhas.length, 0);
        const gps = p.districts.flatMap((d) =>
          d.vidhanSabhas.flatMap((v) => v.blocks.flatMap((b) => b.gramPanchayats)),
        );
        const totalBooths = gps.reduce((s, g) => s + g.booths.length, 0);
        const readyBooths = gps.reduce(
          (s, g) => s + g.booths.filter((b) => b.headStatus === "ASSIGNED").length,
          0,
        );
        return {
          id: p.id,
          name: p.name,
          shortName: p.shortName,
          slogan: p.slogan,
          accentPreset: p.accentPreset,
          accentHex: p.accentHex,
          logoUrl: p.logoUrl,
          districtCount: p.districts.length,
          vidhanSabhaCount,
          gpCount: gps.length,
          totalBooths,
          readyBooths,
          userCount: p._count.users,
        };
      })}
    />
  );
}
