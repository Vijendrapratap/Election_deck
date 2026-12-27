"use client";

import Link from "next/link";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import { formatNumber, formatRelativeDate, type RoleValue } from "@/lib/constants";
import { RapportMeter, SentimentBadge, SeverityBadge } from "./ui/Badges";
import { useLocale } from "./LocaleProvider";

interface DashboardProps {
  role: RoleValue;
  userName: string;
  kpis: {
    gramPanchayatCount: number;
    totalVoters: number;
    totalBooths: number;
    assignedBooths: number;
    vacantBooths: number;
    boothCoveragePct: number;
    avgSentiment: number;
    avgRapport: number;
    openIssuesCount: number;
    criticalIssuesCount: number;
  };
  sentimentDist: { key: string; label: string; count: number; color: string }[];
  issuesByCategory: { category: string; count: number }[];
  urgentIssues: {
    id: string;
    gpId: string;
    gpName: string;
    title: string;
    category: string;
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    updatedAt: string;
  }[];
  gps: {
    id: string;
    code: string;
    name: string;
    blockName: string;
    vidhanSabhaCode: string;
    estimatedVoters: number;
    sentiment: "POSITIVE" | "LEANING_POSITIVE" | "NEUTRAL" | "MIXED" | "NEGATIVE";
    sentimentScore: number;
    rapportScore: number;
    totalBooths: number;
    assignedBooths: number;
    openIssuesCount: number;
    lastUpdatedAt: string;
  }[];
}

export function DashboardClient({
  role,
  userName,
  kpis,
  sentimentDist,
  issuesByCategory,
  urgentIssues,
  gps,
}: DashboardProps) {
  const { t } = useLocale();
  const firstName = userName.split(" ")[0];
  const heading =
    role === "ADMIN"
      ? t.dashboard.adminTitle
      : role === "MINISTER"
        ? t.dashboard.ministerTitle
        : t.dashboard.blockHeadTitle;

  const subtitle =
    role === "ADMIN"
      ? t.dashboard.subtitleAdmin
      : role === "MINISTER"
        ? t.dashboard.subtitleMinister
        : t.dashboard.subtitleBlockHead;

  const localizedDist = sentimentDist.map((item) => ({
    ...item,
    label: t.mood[item.key as keyof typeof t.mood] ?? item.label,
  }));

  const moodWord =
    kpis.avgSentiment >= 75
      ? t.mood.POSITIVE
      : kpis.avgSentiment >= 60
        ? t.mood.LEANING_POSITIVE
        : kpis.avgSentiment >= 48
          ? t.mood.NEUTRAL
          : kpis.avgSentiment >= 38
            ? t.mood.MIXED
            : t.mood.NEGATIVE;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-medium text-ink-muted">
            {t.dashboard.welcome}, {firstName}
          </p>
          <h1 className="mt-0.5 text-[28px] font-semibold tracking-[-0.025em] text-ink">
            {heading}
          </h1>
          <p className="mt-1 text-[14px] text-ink-secondary">{subtitle}</p>
        </div>

        <Link href="/gps" className="btn-accent min-h-[44px] self-start px-5 sm:self-auto">
          <span>{role === "BLOCK_HEAD" ? t.dashboard.openAssigned : t.dashboard.viewAllGps}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Big, easy-to-scan KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4 sm:p-5">
          <p className="text-[12px] font-medium text-ink-muted">{t.dashboard.avgSentiment}</p>
          <p className="mt-2 text-[26px] leading-tight font-semibold text-ink">{moodWord}</p>
          <p className="mt-1.5 text-[13px] text-ink-secondary tabular-nums">
            {kpis.avgSentiment}/100 · {t.dashboard.avgRapport}: <strong>{kpis.avgRapport}/5</strong>
          </p>
        </div>

        <div className="card p-4 sm:p-5">
          <p className="text-[12px] font-medium text-ink-muted">{t.dashboard.boothCoverage}</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[28px] leading-none font-semibold text-ink tabular-nums">
              {kpis.assignedBooths} / {kpis.totalBooths}
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-control">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${kpis.boothCoveragePct}%`, backgroundColor: "var(--accent)" }}
            />
          </div>
        </div>

        <div className="card p-4 sm:p-5">
          <p className="text-[12px] font-medium text-ink-muted">{t.dashboard.openIssues}</p>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="text-[28px] leading-none font-semibold text-ink tabular-nums">
              {kpis.openIssuesCount}
            </span>
            {kpis.criticalIssuesCount > 0 && (
              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[12px] font-medium text-red-700 tabular-nums">
                {kpis.criticalIssuesCount} {t.dashboard.urgentTag}
              </span>
            )}
          </div>
          <p className="mt-2 text-[13px] text-ink-secondary tabular-nums">
            {kpis.vacantBooths} {t.dashboard.needed}
          </p>
        </div>

        <div className="card p-4 sm:p-5">
          <p className="text-[12px] font-medium text-ink-muted">{t.dashboard.votersCovered}</p>
          <p className="mt-2 text-[28px] leading-none font-semibold text-ink tabular-nums">
            {formatNumber(kpis.totalVoters)}
          </p>
          <p className="mt-2 text-[13px] text-ink-secondary tabular-nums">
            {kpis.gramPanchayatCount} {t.dashboard.villagesCount}
          </p>
        </div>
      </div>

      {/* Charts + Urgent Problems */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="card p-5">
          <div className="mb-4">
            <h2 className="text-[16px] font-semibold text-ink">{t.dashboard.sentimentDist}</h2>
            <p className="text-[13px] text-ink-muted">{t.dashboard.sentimentSub}</p>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={localizedDist} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: "#37404c" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#616976" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(22,26,32,0.03)" }}
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid rgba(22,26,32,0.1)",
                    boxShadow: "0 4px 12px rgba(22,26,32,0.08)",
                    fontSize: 13,
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {localizedDist.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-3">
            <h2 className="text-[16px] font-semibold text-ink">{t.dashboard.priorityIssues}</h2>
            <p className="text-[13px] text-ink-muted">{t.dashboard.prioritySub}</p>
          </div>

          {urgentIssues.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line py-10 text-center">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              <p className="mt-2 text-[14px] font-medium text-ink">{t.dashboard.noUrgent}</p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {urgentIssues.map((issue) => (
                <Link
                  key={issue.id}
                  href={`/gps/${issue.gpId}?tab=issues`}
                  className="flex items-start justify-between gap-3 py-3 transition-colors hover:opacity-80"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-ink">{issue.title}</p>
                    <p className="mt-0.5 text-[12px] text-ink-muted">
                      {issue.gpName} · {issue.category}
                    </p>
                  </div>
                  <SeverityBadge severity={issue.severity} />
                </Link>
              ))}
            </div>
          )}

          {issuesByCategory.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="mb-2 text-[11px] font-medium text-ink-muted">{t.dashboard.topTopics}</p>
              <div className="flex flex-wrap gap-1.5">
                {issuesByCategory.map((c) => (
                  <span
                    key={c.category}
                    className="rounded-md bg-control px-2.5 py-1 text-[12px] text-ink-secondary tabular-nums"
                  >
                    {c.category}: <strong className="text-ink">{c.count}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Villages List */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">{t.dashboard.ledgerTitle}</h2>
            <p className="text-[13px] text-ink-muted">
              {role === "MINISTER" ? t.dashboard.ledgerSubMinister : t.dashboard.ledgerSubEdit}
            </p>
          </div>
          {role === "MINISTER" && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-subtle px-3 py-1 text-[12px] text-ink-muted">
              <Lock className="h-3.5 w-3.5" />
              {t.dashboard.boothRedacted}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-line bg-surface-subtle text-[12px] font-medium text-ink-muted">
                <th className="px-5 py-3">{t.dashboard.colVillage}</th>
                <th className="px-4 py-3">{t.dashboard.colBlock}</th>
                <th className="px-4 py-3">{t.dashboard.colMood}</th>
                <th className="px-4 py-3">{t.dashboard.colRelation}</th>
                <th className="px-4 py-3">{t.dashboard.colBooths}</th>
                <th className="px-4 py-3 text-right">{t.dashboard.colProblems}</th>
                <th className="px-5 py-3 text-right">{t.dashboard.colUpdated}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {gps.map((gp) => (
                <tr key={gp.id} className="transition-colors hover:bg-surface-subtle/70">
                  <td className="px-5 py-3.5">
                    <Link href={`/gps/${gp.id}`} className="group block">
                      <p className="font-semibold text-ink group-hover:underline">{gp.name}</p>
                      <p className="text-[12px] text-ink-muted tabular-nums">
                        {formatNumber(gp.estimatedVoters)} voters
                      </p>
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 text-ink-secondary">{gp.blockName}</td>
                  <td className="px-4 py-3.5">
                    <SentimentBadge sentiment={gp.sentiment} />
                  </td>
                  <td className="px-4 py-3.5">
                    <RapportMeter score={gp.rapportScore} />
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    <strong className="text-ink">{gp.assignedBooths}</strong>
                    <span className="text-ink-muted">
                      {" "}
                      / {gp.totalBooths} {t.dashboard.readyWord}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {gp.openIssuesCount > 0 ? (
                      <span className="font-semibold text-amber-800">
                        {gp.openIssuesCount} {t.dashboard.openWord}
                      </span>
                    ) : (
                      <span className="text-ink-muted">0</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right text-[12px] text-ink-muted">
                    {formatRelativeDate(gp.lastUpdatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
