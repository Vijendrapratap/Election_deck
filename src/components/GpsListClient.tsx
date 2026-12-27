"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { formatNumber, formatRelativeDate, type RoleValue } from "@/lib/constants";
import { RapportMeter, SentimentBadge } from "./ui/Badges";
import { useLocale } from "./LocaleProvider";

interface GpRow {
  id: string;
  code: string;
  name: string;
  blockId: string;
  blockName: string;
  vidhanSabhaCode: string;
  vidhanSabhaName: string;
  estimatedVoters: number;
  rapportScore: number;
  sentiment: "POSITIVE" | "LEANING_POSITIVE" | "NEUTRAL" | "MIXED" | "NEGATIVE";
  sentimentScore: number;
  totalBooths: number;
  assignedBooths: number;
  openIssuesCount: number;
  criticalIssuesCount: number;
  casteEntriesCount: number;
  lastUpdatedAt: string;
}

export function GpsListClient({
  role,
  blocks,
  gps,
}: {
  role: RoleValue;
  blocks: { id: string; name: string }[];
  gps: GpRow[];
}) {
  const { t } = useLocale();
  const [query, setQuery] = useState("");
  const [blockFilter, setBlockFilter] = useState("ALL");
  const [sentimentFilter, setSentimentFilter] = useState("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gps.filter((g) => {
      if (blockFilter !== "ALL" && g.blockId !== blockFilter) return false;
      if (sentimentFilter !== "ALL" && g.sentiment !== sentimentFilter) return false;
      if (
        q &&
        !g.name.toLowerCase().includes(q) &&
        !g.code.toLowerCase().includes(q) &&
        !g.blockName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [gps, query, blockFilter, sentimentFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-ink">
          {t.gpList.title}
        </h1>
        <p className="mt-1 text-[14px] text-ink-secondary">
          {role === "BLOCK_HEAD"
            ? t.gpList.subBlockHead
            : role === "MINISTER"
              ? t.gpList.subMinister
              : t.gpList.subAdmin}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            placeholder={t.gpList.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input-field min-h-[46px] pl-10 text-[15px]"
          />
        </div>

        {blocks.length > 1 && (
          <select
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
            className="input-field min-h-[46px] text-[14px] sm:w-[190px]"
          >
            <option value="ALL">{t.gpList.allBlocks}</option>
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={sentimentFilter}
          onChange={(e) => setSentimentFilter(e.target.value)}
          className="input-field min-h-[46px] text-[14px] sm:w-[190px]"
        >
          <option value="ALL">{t.gpList.allMoods}</option>
          <option value="POSITIVE">{t.mood.POSITIVE}</option>
          <option value="LEANING_POSITIVE">{t.mood.LEANING_POSITIVE}</option>
          <option value="NEUTRAL">{t.mood.NEUTRAL}</option>
          <option value="MIXED">{t.mood.MIXED}</option>
          <option value="NEGATIVE">{t.mood.NEGATIVE}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-[15px] font-medium text-ink">{t.gpList.empty}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((gp) => {
            const pct = gp.totalBooths ? Math.round((gp.assignedBooths / gp.totalBooths) * 100) : 0;
            return (
              <Link
                key={gp.id}
                href={`/gps/${gp.id}`}
                className="card group flex flex-col justify-between p-5 transition-shadow hover:shadow-[var(--shadow-elevated)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[12px] text-ink-muted">{gp.blockName}</p>
                      <h2 className="mt-0.5 text-[19px] font-semibold tracking-tight text-ink">
                        {gp.name}
                      </h2>
                    </div>
                    <SentimentBadge sentiment={gp.sentiment} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-line py-3.5">
                    <div>
                      <p className="text-[11px] font-medium text-ink-muted">{t.gpList.voters}</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-ink tabular-nums">
                        {formatNumber(gp.estimatedVoters)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-ink-muted">{t.gpList.mood}</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-ink tabular-nums">
                        {gp.sentimentScore}/100
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-ink-muted">{t.gpList.problems}</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-ink tabular-nums">
                        {gp.openIssuesCount}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between text-[13px]">
                    <span className="text-ink-muted">{t.gpList.relation}</span>
                    <RapportMeter score={gp.rapportScore} />
                  </div>

                  <div className="mt-3.5">
                    <div className="mb-1.5 flex items-center justify-between text-[13px]">
                      <span className="text-ink-muted">{t.gpList.boothReady}</span>
                      <span className="font-semibold text-ink tabular-nums">
                        {gp.assignedBooths} / {gp.totalBooths}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-control">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: "var(--accent)" }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-[13px]">
                  <span className="text-ink-muted">
                    {t.gpList.updated} {formatRelativeDate(gp.lastUpdatedAt)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-ink transition-transform group-hover:translate-x-0.5">
                    {role === "MINISTER" ? t.gpList.openReport : t.gpList.updateVillage}
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
