"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Lock,
  Megaphone,
  Printer,
  Sparkles,
  Target,
  UserCheck,
} from "lucide-react";
import { formatNumber, formatRelativeDate, LEANING_META, type RoleValue } from "@/lib/constants";
import type { GapInsight, OtherLeaderInsight } from "@/lib/ai-analyzer";
import { pickText } from "@/lib/i18n";
import { IssueStatusBadge, LeaningBadge, RapportMeter, SentimentBadge, SeverityBadge } from "./ui/Badges";
import { useLocale } from "./LocaleProvider";

interface ReportGp {
  id: string;
  code: string;
  name: string;
  estimatedVoters: number;
  rapportScore: number;
  rapportNotes: string;
  candidateProblems: string;
  publicOpinions: string;
  aiSummary: string;
  otherLeaders: OtherLeaderInsight[];
  aiGaps: GapInsight[];
  sentiment: "POSITIVE" | "LEANING_POSITIVE" | "NEUTRAL" | "MIXED" | "NEGATIVE";
  sentimentScore: number;
  lastUpdatedAt: string;
  blockId: string;
  blockName: string;
  vidhanSabhaId: string;
  vidhanSabhaCode: string;
  vidhanSabhaName: string;
  districtId: string;
  districtName: string;
  partyId: string;
  partyName: string;
  casteEntries: {
    id: string;
    communityName: string;
    estimatedSharePct: number;
    leaning: "FAVORABLE" | "SWING" | "NEUTRAL" | "UNFAVORABLE";
    notes: string;
  }[];
  issues: {
    id: string;
    category: string;
    title: string;
    description: string;
    photoUrl?: string | null;
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  }[];
  booths: {
    id: string;
    boothNumber: number;
    boothName: string;
    totalVoters: number;
    sensitivity: "NORMAL" | "SENSITIVE" | "KEY";
    headStatus: "ASSIGNED" | "VACANT" | "INACTIVE";
  }[];
}

type LevelMode = "OVERALL" | "BLOCK" | "GP";

function moodColor(score: number): string {
  if (score >= 65) return "#15803D";
  if (score >= 48) return "#B45309";
  return "#B91C1C";
}

export function ReportClient({ role, gps }: { role: RoleValue; gps: ReportGp[] }) {
  const { locale, t } = useLocale();
  const L = (hi: string, hg: string, en: string) => pickText(locale, hi, hg, en);

  const parties = useMemo(
    () => Array.from(new Map(gps.map((g) => [g.partyId, { id: g.partyId, name: g.partyName }])).values()),
    [gps],
  );
  const [partyId, setPartyId] = useState(parties[0]?.id ?? "ALL");

  const partyGps = useMemo(
    () => (partyId === "ALL" ? gps : gps.filter((g) => g.partyId === partyId)),
    [gps, partyId],
  );

  const vidhanSabhas = useMemo(
    () =>
      Array.from(
        new Map(
          partyGps.map((g) => [
            g.vidhanSabhaId,
            { id: g.vidhanSabhaId, label: `${g.districtName} → ${g.vidhanSabhaName} (${g.vidhanSabhaCode})` },
          ]),
        ).values(),
      ),
    [partyGps],
  );

  const [vsId, setVsId] = useState(vidhanSabhas[0]?.id ?? "ALL");
  const effectiveVsId = vidhanSabhas.some((v) => v.id === vsId) ? vsId : vidhanSabhas[0]?.id ?? "ALL";

  const vsGps = useMemo(
    () => (effectiveVsId === "ALL" ? partyGps : partyGps.filter((g) => g.vidhanSabhaId === effectiveVsId)),
    [partyGps, effectiveVsId],
  );

  const blocks = useMemo(
    () => Array.from(new Map(vsGps.map((g) => [g.blockId, { id: g.blockId, name: g.blockName }])).values()),
    [vsGps],
  );

  const [level, setLevel] = useState<LevelMode>("OVERALL");
  const [selectedBlockId, setSelectedBlockId] = useState(blocks[0]?.id ?? "");
  const effectiveBlockId = blocks.some((b) => b.id === selectedBlockId) ? selectedBlockId : blocks[0]?.id ?? "";

  const blockGps = useMemo(
    () => vsGps.filter((g) => g.blockId === effectiveBlockId),
    [vsGps, effectiveBlockId],
  );

  const [selectedGpId, setSelectedGpId] = useState(blockGps[0]?.id ?? "");
  const effectiveGpId = blockGps.some((g) => g.id === selectedGpId) ? selectedGpId : blockGps[0]?.id ?? "";

  const activeGps = useMemo(() => {
    if (level === "GP") return vsGps.filter((g) => g.id === effectiveGpId);
    if (level === "BLOCK") return blockGps;
    return vsGps;
  }, [level, vsGps, blockGps, effectiveGpId]);

  const totalVoters = activeGps.reduce((s, g) => s + g.estimatedVoters, 0);
  const avgScore = activeGps.length
    ? Math.round(activeGps.reduce((s, g) => s + g.sentimentScore, 0) / activeGps.length)
    : 0;
  const avgRapport = activeGps.length
    ? Number((activeGps.reduce((s, g) => s + g.rapportScore, 0) / activeGps.length).toFixed(1))
    : 0;
  const totalBooths = activeGps.reduce((s, g) => s + g.booths.length, 0);
  const readyBooths = activeGps.reduce(
    (s, g) => s + g.booths.filter((b) => b.headStatus === "ASSIGNED").length,
    0,
  );
  const vacantBooths = totalBooths - readyBooths;

  const strongCount = activeGps.filter((g) => g.sentimentScore >= 65).length;
  const watchCount = activeGps.filter((g) => g.sentimentScore >= 48 && g.sentimentScore < 65).length;
  const criticalCount = activeGps.filter((g) => g.sentimentScore < 48).length;

  const openIssues = activeGps.flatMap((g) =>
    g.issues.filter((i) => i.status !== "RESOLVED").map((i) => ({ ...i, gpName: g.name })),
  );

  const allLeaders = activeGps.flatMap((g) =>
    g.otherLeaders.map((l) => ({ ...l, gpName: g.name })),
  );

  const allGaps = activeGps
    .flatMap((g) => g.aiGaps.map((gap) => ({ ...gap, gpName: g.name })))
    .sort((a, b) => {
      const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
      return rank[a.urgency] - rank[b.urgency];
    });

  const moodChartData = [...activeGps]
    .sort((a, b) => b.sentimentScore - a.sentimentScore)
    .map((g) => ({
      name: g.name,
      score: g.sentimentScore,
      color: moodColor(g.sentimentScore),
    }));

  // Community Vote aggregate
  const communityTotals = useMemo(() => {
    const map = new Map<string, { favorable: number; swing: number; neutral: number; unfavorable: number }>();
    for (const gp of activeGps) {
      for (const c of gp.casteEntries) {
        const key = c.communityName.split("(")[0].trim();
        const cur = map.get(key) ?? { favorable: 0, swing: 0, neutral: 0, unfavorable: 0 };
        const wt = c.estimatedSharePct * Math.max(1, gp.estimatedVoters / 1000);
        if (c.leaning === "FAVORABLE") cur.favorable += wt;
        else if (c.leaning === "SWING") cur.swing += wt;
        else if (c.leaning === "UNFAVORABLE") cur.unfavorable += wt;
        else cur.neutral += wt;
        map.set(key, cur);
      }
    }
    const grandTotal = Array.from(map.values()).reduce(
      (s, v) => s + v.favorable + v.swing + v.neutral + v.unfavorable,
      0,
    ) || 1;
    return Array.from(map.entries())
      .map(([name, val]) => {
        const total = val.favorable + val.swing + val.neutral + val.unfavorable;
        const dominant: "FAVORABLE" | "SWING" | "NEUTRAL" | "UNFAVORABLE" =
          val.favorable >= val.swing && val.favorable >= val.unfavorable && val.favorable >= val.neutral
            ? "FAVORABLE"
            : val.unfavorable >= val.swing && val.unfavorable >= val.neutral
              ? "UNFAVORABLE"
              : val.swing >= val.neutral
                ? "SWING"
                : "NEUTRAL";
        return { name, pct: Math.round((total / grandTotal) * 100), dominant };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [activeGps]);

  const firstGp = activeGps[0];
  const weakestGp = [...activeGps].sort((a, b) => a.sentimentScore - b.sentimentScore)[0];
  const strongestGp = [...activeGps].sort((a, b) => b.sentimentScore - a.sentimentScore)[0];

  const storyVerdict =
    level === "GP" && firstGp?.aiSummary
      ? firstGp.aiSummary
      : firstGp
        ? L(
            `${strongCount} गांव मज़बूत, ${watchCount} सामान्य, और ${criticalCount} गांव पर तुरंत ध्यान ज़रूरी। सबसे अच्छा: ${strongestGp?.name} (${strongestGp?.sentimentScore}) · सबसे कमज़ोर: ${weakestGp?.name} (${weakestGp?.sentimentScore})।`,
            `${strongCount} gaon mazboot, ${watchCount} normal, aur ${criticalCount} gaon par turant dhyan zaroori. Best: ${strongestGp?.name} (${strongestGp?.sentimentScore}) · Weak: ${weakestGp?.name} (${weakestGp?.sentimentScore}).`,
            `${strongCount} village(s) strong, ${watchCount} watchful, and ${criticalCount} need urgent attention. Strongest: ${strongestGp?.name} (${strongestGp?.sentimentScore}/100) · Weakest: ${weakestGp?.name} (${weakestGp?.sentimentScore}/100).`,
          )
        : "";

  const reportTitle =
    level === "GP" && firstGp
      ? firstGp.name
      : level === "BLOCK" && firstGp
        ? `${firstGp.blockName} — ${L("ब्लॉक रिपोर्ट", "Block Report", "Block Report")}`
        : firstGp
          ? `${firstGp.vidhanSabhaName} — ${L("पूरी रिपोर्ट", "Poori Report", "Overall Briefing")}`
          : L("रिपोर्ट", "Report", "Report");

  const hierarchyTrail = firstGp
    ? [
        firstGp.districtName,
        `${firstGp.vidhanSabhaName} (${firstGp.vidhanSabhaCode})`,
        level !== "OVERALL" ? firstGp.blockName : null,
        level === "GP" ? firstGp.name : null,
      ]
        .filter(Boolean)
        .join("  →  ")
    : "";

  const moodWord =
    avgScore >= 75
      ? t.mood.POSITIVE
      : avgScore >= 60
        ? t.mood.LEANING_POSITIVE
        : avgScore >= 48
          ? t.mood.NEUTRAL
          : avgScore >= 38
            ? t.mood.MIXED
            : t.mood.NEGATIVE;

  if (gps.length === 0) {
    return (
      <div className="card p-10 text-center">
        <p className="text-[16px] font-semibold text-ink">
          {L("अभी कोई गांव जुड़ा नहीं है", "Abhi koi gaon juda nahi", "No areas assigned yet")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact Filter Bar (hidden in print) */}
      <div className="card space-y-3 p-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { k: "OVERALL", hi: "पूरा क्षेत्र", hg: "Poora Area", en: "Overall" },
                { k: "BLOCK", hi: "ब्लॉक अनुसार", hg: "Block Wise", en: "Block Wise" },
                { k: "GP", hi: "ग्राम पंचायत", hg: "Gaon (GP)", en: "Village Wise" },
              ] as { k: LevelMode; hi: string; hg: string; en: string }[]
            ).map((opt) => {
              const active = level === opt.k;
              return (
                <button
                  key={opt.k}
                  type="button"
                  onClick={() => setLevel(opt.k)}
                  className="min-h-[40px] rounded-lg border px-4 text-[13px] font-semibold transition-colors"
                  style={{
                    borderColor: active ? "var(--ink)" : "var(--line-strong)",
                    backgroundColor: active ? "var(--ink)" : "#fff",
                    color: active ? "#fff" : "var(--ink-secondary)",
                  }}
                >
                  {L(opt.hi, opt.hg, opt.en)}
                </button>
              );
            })}
          </div>

          <button type="button" onClick={() => window.print()} className="btn-secondary min-h-[40px] text-[13px]">
            <Printer className="h-4 w-4" />
            <span>{L("प्रिंट / PDF", "Print / PDF", "Print / PDF")}</span>
          </button>
        </div>

        {(parties.length > 1 || vidhanSabhas.length > 1 || level !== "OVERALL") && (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {role === "ADMIN" && parties.length > 1 && (
              <select value={partyId} onChange={(e) => setPartyId(e.target.value)} className="input-field min-h-[42px]">
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            )}
            {vidhanSabhas.length > 1 && (
              <select value={effectiveVsId} onChange={(e) => setVsId(e.target.value)} className="input-field min-h-[42px]">
                {vidhanSabhas.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            )}
            {(level === "BLOCK" || level === "GP") && (
              <select value={effectiveBlockId} onChange={(e) => setSelectedBlockId(e.target.value)} className="input-field min-h-[42px]">
                {blocks.map((b) => (
                  <option key={b.id} value={b.id}>{L("ब्लॉक", "Block", "Block")}: {b.name}</option>
                ))}
              </select>
            )}
            {level === "GP" && (
              <select value={effectiveGpId} onChange={(e) => setSelectedGpId(e.target.value)} className="input-field min-h-[42px]">
                {blockGps.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* STORYTELLING EXECUTIVE REPORT */}
      <div className="space-y-5">
        {/* 1. Hero Story Banner */}
        <section
          className="overflow-hidden rounded-2xl text-white shadow-[var(--shadow-elevated)]"
          style={{ background: "linear-gradient(135deg, #161a20 0%, #242b35 100%)" }}
        >
          <div className="h-[4px] w-full" style={{ backgroundColor: "var(--accent)" }} />
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.5fr_0.9fr] lg:items-center">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-white/70">
                <span>{hierarchyTrail}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-white/85">
                  <Lock className="h-3 w-3" />
                  {L("बूथ प्रमुख नाम गोपनीय", "Naam private", "Names private")}
                </span>
              </div>

              <h1 className="text-[28px] sm:text-[34px] font-semibold leading-tight tracking-tight">
                {reportTitle}
              </h1>

              <p className="flex items-start gap-2 rounded-xl bg-white/8 px-4 py-3 text-[15px] leading-relaxed text-white/95 border border-white/10">
                <Sparkles className="mt-1 h-4 w-4 shrink-0" style={{ color: "#F59E0B" }} />
                <span>{storyVerdict}</span>
              </p>

              {/* 3-color health strip */}
              <div className="space-y-1.5 pt-1">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                  {strongCount > 0 && (
                    <div style={{ width: `${(strongCount / activeGps.length) * 100}%`, backgroundColor: "#22C55E" }} />
                  )}
                  {watchCount > 0 && (
                    <div style={{ width: `${(watchCount / activeGps.length) * 100}%`, backgroundColor: "#F59E0B" }} />
                  )}
                  {criticalCount > 0 && (
                    <div style={{ width: `${(criticalCount / activeGps.length) * 100}%`, backgroundColor: "#EF4444" }} />
                  )}
                </div>
                <div className="flex flex-wrap gap-4 text-[12px] text-white/75 tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {strongCount} {L("मज़बूत", "Strong", "Strong")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    {watchCount} {L("सामान्य / ध्यान दें", "Watch", "Watch")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-red-400" />
                    {criticalCount} {L("कमज़ोर / ज़रूरी", "Critical", "Critical")}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Headline Score Gauge */}
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-white/8 p-4 border border-white/10">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/60">{t.dashboard.avgSentiment}</p>
                <p className="mt-1 text-[34px] font-bold leading-none tabular-nums">{avgScore}</p>
                <p className="mt-1 text-[12px] font-medium" style={{ color: "#FCD34D" }}>{moodWord}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/60">{t.dashboard.avgRapport}</p>
                <p className="mt-1 text-[34px] font-bold leading-none tabular-nums">{avgRapport}</p>
                <p className="mt-1 text-[12px] text-white/70">/ 5</p>
              </div>
              <div className="border-t border-white/10 pt-3">
                <p className="text-[11px] uppercase tracking-wider text-white/60">{t.dashboard.boothCoverage}</p>
                <p className="mt-1 text-[22px] font-semibold tabular-nums">{readyBooths}/{totalBooths}</p>
                <p className="text-[11px] text-white/65">{vacantBooths} {t.dashboard.needed}</p>
              </div>
              <div className="border-t border-white/10 pt-3">
                <p className="text-[11px] uppercase tracking-wider text-white/60">{t.dashboard.votersCovered}</p>
                <p className="mt-1 text-[22px] font-semibold tabular-nums">{formatNumber(totalVoters)}</p>
                <p className="text-[11px] text-white/65">{activeGps.length} {L("गांव", "gaon", "villages")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Top 3 Priority Actions */}
        {allGaps.length > 0 && (
          <section className="grid gap-3 md:grid-cols-3">
            {allGaps.slice(0, 3).map((g, idx) => (
              <div
                key={`${g.gpName}-${idx}`}
                className="card flex flex-col justify-between p-4"
                style={{
                  borderLeft: `4px solid ${g.urgency === "HIGH" ? "#B91C1C" : g.urgency === "MEDIUM" ? "#B45309" : "#15803D"}`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                      <Target className="h-3.5 w-3.5" />
                      {L(`कदम ${idx + 1}`, `Step ${idx + 1}`, `Priority ${idx + 1}`)} · {g.gpName}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        color: g.urgency === "HIGH" ? "#B91C1C" : "#B45309",
                        backgroundColor: g.urgency === "HIGH" ? "rgba(185,28,28,0.1)" : "rgba(180,83,9,0.1)",
                      }}
                    >
                      {g.area}
                    </span>
                  </div>
                  <p className="mt-2 text-[14px] font-semibold text-ink">{g.gap}</p>
                </div>
                <p className="mt-2 border-t border-line pt-2 text-[12px] text-ink-secondary">
                  → {g.action}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* 3. Visual Charts Row: Mood Score by Village + Community Vote */}
        <section className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="card p-5">
            <h2 className="text-[16px] font-semibold text-ink">
              {L("गांव अनुसार जनता का मूड (0–100)", "Gaon Wise Janta ka Mood (0–100)", "Village Mood Comparison (0–100)")}
            </h2>
            <p className="text-[12px] text-ink-muted">
              {L("हरा = मज़बूत · पीला = सामान्य · लाल = ध्यान ज़रूरी", "Green = Strong · Amber = Watch · Red = Urgent", "Green = Strong · Amber = Watch · Red = Urgent")}
            </p>
            <div className="mt-4 h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={moodChartData} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 0 }}>
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#616976" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 12, fill: "#161a20", fontWeight: 500 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid rgba(22,26,32,0.1)", fontSize: 12 }} />
                  <Bar dataKey="score" radius={[0, 6, 6, 0]} maxBarSize={26}>
                    {moodChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <div>
              <h2 className="text-[16px] font-semibold text-ink">
                {L("समाज / जाति अनुसार वोट झुकाव", "Samaj / Caste Vote Support", "Community Vote Breakdown")}
              </h2>
              <p className="text-[12px] text-ink-muted">
                {L("अनुमानित हिस्सेदारी और झुकाव", "Andazit share aur support", "Estimated share & current leaning")}
              </p>
            </div>
            <div className="space-y-2.5">
              {(level === "GP" && firstGp
                ? firstGp.casteEntries.map((c) => ({ name: c.communityName, pct: c.estimatedSharePct, dominant: c.leaning }))
                : communityTotals
              ).map((row) => (
                <div key={row.name} className="space-y-1">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-ink">{row.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-mono text-ink-muted tabular-nums">{Math.round(row.pct)}%</span>
                      <LeaningBadge leaning={row.dominant} />
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-control">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(4, row.pct))}%`,
                        backgroundColor: LEANING_META[row.dominant].color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. What People Are Saying About Other Leaders */}
        <section className="card p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Megaphone className="h-5 w-5" style={{ color: "var(--accent)" }} />
            <div>
              <h2 className="text-[17px] font-semibold text-ink">
                {L("अन्य नेताओं के बारे में लोग क्या कह रहे हैं", "Doosre Netaon ke Baare mein Log kya Keh Rahe hain", "What People Say About Other Leaders")}
              </h2>
              <p className="text-[12px] text-ink-muted">
                {L("फील्ड नोट्स से AI द्वारा निकाली गई स्थानीय नेताओं की चर्चा", "Field notes se AI dwara nikaali gayi netaon ki charcha", "Extracted automatically from field notes across this area")}
              </p>
            </div>
          </div>

          {allLeaders.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line p-5 text-center text-[13px] text-ink-muted">
              {L("इस क्षेत्र के नोट्स में अभी किसी अन्य नेता की चर्चा नहीं है।", "Is area ke notes mein abhi kisi doosre neta ki charcha nahi hai.", "No other leaders mentioned in field notes yet.")}
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {allLeaders.map((leader, idx) => {
                const badgeColor =
                  leader.mood === "positive" ? "#15803D" : leader.mood === "negative" ? "#B91C1C" : "#64748B";
                const badgeBg =
                  leader.mood === "positive" ? "rgba(21,128,61,0.1)" : leader.mood === "negative" ? "rgba(185,28,28,0.1)" : "rgba(100,116,139,0.1)";
                return (
                  <div key={`${leader.gpName}-${leader.name}-${idx}`} className="rounded-xl border border-line bg-surface-subtle p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[15px] font-semibold text-ink">{leader.name}</p>
                        <p className="text-[11px] font-medium text-ink-muted">{leader.gpName}</p>
                      </div>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize"
                        style={{ color: badgeColor, backgroundColor: badgeBg }}
                      >
                        {leader.mood === "positive"
                          ? L("चर्चा में आगे", "Strong Talk", "Gaining Talk")
                          : leader.mood === "negative"
                            ? L("कमज़ोर छवि", "Weak", "Weak")
                            : L("सामान्य", "Normal", "Neutral")}
                      </span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-ink-secondary">{leader.note}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 5. Open Problems + AI Gaps */}
        <section className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <h2 className="text-[16px] font-semibold text-ink">
                {L("मुख्य जमीनी समस्याएं", "Mukhya Problems", "Key Ground Problems")}
              </h2>
            </div>
            {openIssues.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-ink-muted">{t.gp.noIssues}</p>
            ) : (
              <div className="divide-y divide-line">
                {openIssues.slice(0, 8).map((issue) => (
                  <div key={issue.id} className="py-3 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={issue.severity} />
                      <IssueStatusBadge status={issue.status} />
                      <span className="text-[11px] font-medium text-ink-muted">{issue.gpName}</span>
                    </div>
                    <p className="text-[14px] font-semibold text-ink">{issue.title}</p>
                    {issue.description && <p className="text-[12px] text-ink-secondary">{issue.description}</p>}
                    {issue.photoUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={issue.photoUrl} alt={issue.title} className="mt-1.5 h-20 w-32 rounded border border-line object-cover" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-ink-muted" />
              <h2 className="text-[16px] font-semibold text-ink">
                {level === "GP"
                  ? L("बूथ स्थिति (नाम गोपनीय)", "Booth Status (Naam private)", "Booth Status (Names Private)")
                  : L("गांव-वार रिपोर्ट (किसी पर दबाएं)", "Gaon Report (Tap to open)", "Village Breakdown (Tap any row)")}
              </h2>
            </div>

            {level === "GP" && firstGp ? (
              <div className="space-y-2">
                {firstGp.booths.map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-lg border border-line bg-surface-subtle px-3.5 py-2.5">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">#{b.boothNumber} · {b.boothName}</p>
                      <p className="text-[11px] text-ink-muted tabular-nums">{formatNumber(b.totalVoters)} {t.gpList.voters}</p>
                    </div>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        color: b.headStatus === "ASSIGNED" ? "#15803D" : "#B45309",
                        backgroundColor: b.headStatus === "ASSIGNED" ? "rgba(21,128,61,0.1)" : "rgba(180,83,9,0.1)",
                      }}
                    >
                      {b.headStatus === "ASSIGNED" ? t.gp.assigned : t.gp.vacant}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-line">
                {activeGps.map((gp) => {
                  const ready = gp.booths.filter((b) => b.headStatus === "ASSIGNED").length;
                  return (
                    <button
                      key={gp.id}
                      type="button"
                      onClick={() => {
                        setSelectedBlockId(gp.blockId);
                        setSelectedGpId(gp.id);
                        setLevel("GP");
                      }}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-surface-subtle/70 px-1 rounded-md"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink">{gp.name}</span>
                          <SentimentBadge sentiment={gp.sentiment} />
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-ink-muted">
                          {gp.aiSummary || `${gp.blockName} · Updated ${formatRelativeDate(gp.lastUpdatedAt)}`}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="text-[14px] font-bold text-ink">{gp.sentimentScore}</p>
                        <p className="text-[11px] text-ink-muted">{ready}/{gp.booths.length} booth</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Bottom Rapport Footer Note */}
        {level === "GP" && firstGp && (
          <section className="card grid gap-4 p-5 md:grid-cols-3">
            <div>
              <p className="text-[12px] font-semibold text-ink-muted">{L("हमारा रिश्ता", "Rishta", "Relation")}</p>
              <div className="mt-1"><RapportMeter score={firstGp.rapportScore} /></div>
              <p className="mt-1.5 text-[13px] text-ink-secondary">{firstGp.rapportNotes || "—"}</p>
            </div>
            <div>
              <p className="text-[12px] font-semibold text-ink-muted">{L("प्रत्याशी से शिकायत", "Candidate Complaint", "Candidate Feedback")}</p>
              <p className="mt-1.5 text-[13px] text-ink-secondary">{firstGp.candidateProblems || "—"}</p>
            </div>
            <div>
              <p className="text-[12px] font-semibold text-ink-muted">{L("जनता की राय", "Janta ki Ray", "Public Opinion")}</p>
              <p className="mt-1.5 text-[13px] text-ink-secondary">{firstGp.publicOpinions || "—"}</p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
