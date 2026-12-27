import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/rbac";
import { SheetUploadClient } from "@/components/SheetUploadClient";

export default async function UploadSheetPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "MINISTER") redirect("/report");

  const recentImports = await prisma.sheetImport.findMany({
    where: user.role === "ADMIN" ? {} : { uploadedById: user.id },
    orderBy: { createdAt: "desc" },
    take: 6,
    select: {
      id: true,
      fileName: true,
      summary: true,
      createdAt: true,
    },
  });

  return (
    <SheetUploadClient
      recentImports={recentImports.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
