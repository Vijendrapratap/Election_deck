import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/rbac";
import { formatRelativeDate } from "@/lib/constants";

export default async function AdminAuditPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 80,
    include: {
      actor: { select: { fullName: true, email: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">
          Audit Log
        </h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Immutable trail of sign-ins, intelligence updates, booth-head assignments, and access changes.
        </p>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-line bg-surface-subtle text-[11px] font-medium tracking-wider text-ink-muted uppercase">
                <th className="px-5 py-2.5">When</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-5 py-2.5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3 text-[12px] text-ink-muted whitespace-nowrap">
                    {formatRelativeDate(log.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{log.actor?.fullName ?? "System"}</p>
                    <p className="font-mono text-[10px] text-ink-muted">{log.actorRole}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-control px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-ink-secondary">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
