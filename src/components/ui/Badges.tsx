"use client";

import {
  ISSUE_STATUS_META,
  LEANING_META,
  ROLE_LABELS,
  SENTIMENT_META,
  SEVERITY_META,
  type RoleValue,
} from "@/lib/constants";
import { useLocale } from "../LocaleProvider";

function Pill({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium whitespace-nowrap"
      style={{ color, backgroundColor: bg }}
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

export function SentimentBadge({ sentiment }: { sentiment: keyof typeof SENTIMENT_META }) {
  const { t } = useLocale();
  const meta = SENTIMENT_META[sentiment] ?? SENTIMENT_META.NEUTRAL;
  return <Pill label={t.mood[sentiment] ?? meta.label} color={meta.color} bg={meta.bg} />;
}

export function LeaningBadge({ leaning }: { leaning: keyof typeof LEANING_META }) {
  const { t } = useLocale();
  const meta = LEANING_META[leaning] ?? LEANING_META.NEUTRAL;
  return <Pill label={t.leaning[leaning] ?? meta.label} color={meta.color} bg={meta.bg} />;
}

export function SeverityBadge({ severity }: { severity: keyof typeof SEVERITY_META }) {
  const { t } = useLocale();
  const meta = SEVERITY_META[severity] ?? SEVERITY_META.MEDIUM;
  return <Pill label={t.severity[severity] ?? meta.label} color={meta.color} bg={meta.bg} />;
}

export function IssueStatusBadge({ status }: { status: keyof typeof ISSUE_STATUS_META }) {
  const { t } = useLocale();
  const meta = ISSUE_STATUS_META[status] ?? ISSUE_STATUS_META.OPEN;
  return <Pill label={t.status[status] ?? meta.label} color={meta.color} bg={meta.bg} />;
}

export function RolePill({ role }: { role: RoleValue }) {
  const styles: Record<RoleValue, { color: string; bg: string }> = {
    ADMIN: { color: "#161A20", bg: "rgba(22, 26, 32, 0.08)" },
    MINISTER: { color: "var(--accent)", bg: "var(--accent-soft)" },
    BLOCK_HEAD: { color: "#1E40AF", bg: "rgba(30, 64, 175, 0.08)" },
  };
  const s = styles[role];
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap"
      style={{ color: s.color, backgroundColor: s.bg }}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

export function RapportMeter({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-1" title={`${score} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className="h-2.5 w-3.5 rounded-[3px] transition-colors"
          style={{
            backgroundColor: n <= score ? "var(--accent)" : "rgba(22, 26, 32, 0.10)",
          }}
        />
      ))}
      <span className="ml-1 text-[12px] font-medium text-ink-secondary tabular-nums">{score}/5</span>
    </div>
  );
}
