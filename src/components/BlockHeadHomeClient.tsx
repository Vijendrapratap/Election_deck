"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CheckCircle2, FileSpreadsheet, MapPin, Sparkles } from "lucide-react";
import { formatNumber, formatRelativeDate } from "@/lib/constants";
import { pickText } from "@/lib/i18n";
import type { AiAnalysisResult } from "@/lib/ai-analyzer";
import { RapportMeter, SentimentBadge } from "./ui/Badges";
import { useLocale } from "./LocaleProvider";

interface SimpleGp {
  id: string;
  name: string;
  blockName: string;
  estimatedVoters: number;
  sentiment: "POSITIVE" | "LEANING_POSITIVE" | "NEUTRAL" | "MIXED" | "NEGATIVE";
  rapportScore: number;
  totalBooths: number;
  readyBooths: number;
  openIssues: number;
  lastUpdatedAt: string;
}

export function BlockHeadHomeClient({ userName, gps }: { userName: string; gps: SimpleGp[] }) {
  const { locale } = useLocale();
  const L = (hi: string, hg: string, en: string) => pickText(locale, hi, hg, en);
  const router = useRouter();
  const firstName = userName.split(" ")[0];

  const [selectedGpId, setSelectedGpId] = useState(gps[0]?.id ?? "");
  const [noteText, setNoteText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analysis, setAnalysis] = useState<AiAnalysisResult | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function runAi(save: boolean) {
    if (!selectedGpId || !noteText.trim()) return;
    if (save) setSaving(true);
    else setAnalyzing(true);
    setErr(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/ai/analyze-doc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gramPanchayatId: selectedGpId, text: noteText, save }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not analyze note.");
        return;
      }
      setAnalysis(data.analysis);
      if (save) {
        setSavedMsg(
          L(
            `${data.gpName} की रिपोर्ट AI द्वारा समझ कर सेव कर दी गई।`,
            `${data.gpName} ki report AI se samajh kar save ho gayi.`,
            `Report for ${data.gpName} analyzed & saved to the live report.`,
          ),
        );
        setNoteText("");
        router.refresh();
      }
    } finally {
      setAnalyzing(false);
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[13px] text-ink-muted">
          {L(`नमस्ते, ${firstName}`, `Namaste, ${firstName}`, `Namaste, ${firstName}`)}
        </p>
        <h1 className="mt-0.5 text-[28px] font-semibold tracking-tight text-ink">
          {L("आज गांव में लोगों से क्या बात हुई?", "Aaj gaon mein kya baat hui?", "Write Today's Village Note")}
        </h1>
        <p className="mt-1 text-[14px] text-ink-secondary">
          {L(
            "बस अपनी भाषा में लिख दें — AI खुद मूड स्कोर, दूसरे नेताओं की चर्चा और कमियां निकाल देगा।",
            "Bas apni bhasha mein likh dein — AI khud mood score, doosre netaon ki baat aur gaps nikaal dega.",
            "Simply write what people said in Hindi, Hinglish, or English — AI analyzes mood, rival leaders, and gaps automatically.",
          )}
        </p>
      </div>

      {/* HERO: Simple Talk & Write Doc + AI Analyze */}
      {gps.length > 0 && (
        <div
          className="card space-y-4 p-5 sm:p-6"
          style={{ borderTop: "3px solid var(--accent)" }}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
              <span>{L("गाँव की फील्ड नोट (Doc)", "Village Field Note (Doc)", "Simple Field Note (Doc)")}</span>
            </div>
            <select
              value={selectedGpId}
              onChange={(e) => {
                setSelectedGpId(e.target.value);
                setAnalysis(null);
                setSavedMsg(null);
              }}
              className="input-field min-h-[42px] sm:w-[240px]"
            >
              {gps.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.blockName})
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={5}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={L(
              "उदाहरण: आज बाजार में लोगों से बात हुई। सड़क ठीक है लेकिन पानी की टंकी खराब है। विपक्ष के नेता शर्मा जी युवा बैठक कर रहे हैं। लोग कह रहे हैं विधायक जी को एक बार आना चाहिए।",
              "Jaise: Aaj market mein logon se baat hui. Bijli achhi hai par pani ki tanki band hai. Vipaksh ke neta Sharma ji yuvaon se mil rahe hain. Log chahte hain vidhayak ji aayein.",
              "Example: Met villagers near market today. Electricity is good, but water pump is broken. Rival leader Sharma ji is meeting youth. Elders want the MLA to visit soon.",
            )}
            className="input-field resize-y text-[15px] leading-relaxed"
          />

          {err && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-[13px] text-red-700">
              {err}
            </p>
          )}

          {savedMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[14px] font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{savedMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={analyzing || saving || noteText.trim().length < 10}
              onClick={() => runAi(false)}
              className="btn-secondary min-h-[46px] px-5 text-[14px]"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {analyzing
                  ? L("AI पढ़ रहा है…", "AI padh raha hai…", "Analyzing…")
                  : L("पहले AI से जांचें", "Pehle AI se Check Karein", "Preview AI Analysis")}
              </span>
            </button>

            <button
              type="button"
              disabled={analyzing || saving || noteText.trim().length < 10}
              onClick={() => runAi(true)}
              className="btn-accent min-h-[46px] px-6 text-[14px]"
            >
              <span>
                {saving
                  ? L("सेव हो रहा है…", "Save ho raha hai…", "Saving…")
                  : L("AI से समझें और सेव करें", "AI Analyze & Save Karein", "Analyze & Save to Report")}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Instant AI Insight Preview */}
          {analysis && (
            <div className="mt-2 space-y-4 rounded-xl border border-line bg-surface-subtle p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    {L("AI ने क्या समझा", "AI ne kya samjha", "AI Analysis Result")}
                  </p>
                  <p className="mt-0.5 text-[15px] font-semibold text-ink">{analysis.summary}</p>
                </div>
                <div className="flex items-center gap-2">
                  <SentimentBadge sentiment={analysis.sentiment} />
                  <span className="rounded-full bg-white px-3 py-1 text-[13px] font-bold text-ink tabular-nums border border-line">
                    {analysis.sentimentScore}/100
                  </span>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {/* Other leaders */}
                <div className="rounded-lg border border-line bg-white p-3.5">
                  <p className="text-[12px] font-semibold text-ink">
                    {L("अन्य नेताओं के बारे में चर्चा", "Doosre Netaon ki Baat", "Other Leaders Mentioned")}
                  </p>
                  {analysis.otherLeaders.length === 0 ? (
                    <p className="mt-1 text-[12px] text-ink-muted">
                      {L("कोई अन्य नेता नहीं मिला।", "Koi doosra neta nahi mila.", "No other leaders mentioned.")}
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-[13px]">
                      {analysis.otherLeaders.map((l, i) => (
                        <li key={i} className="text-ink-secondary">
                          <strong className="text-ink">{l.name}</strong> ({l.mood}): {l.note}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Gaps */}
                <div className="rounded-lg border border-line bg-white p-3.5">
                  <p className="text-[12px] font-semibold text-ink">
                    {L("कहाँ कमी है और क्या करें (Gaps)", "Kahan Kami Hai (Gaps)", "Identified Gaps & Next Steps")}
                  </p>
                  <ul className="mt-2 space-y-1.5 text-[13px]">
                    {analysis.gaps.map((g, i) => (
                      <li key={i} className="text-ink-secondary">
                        <strong className="text-ink">{g.area}:</strong> {g.gap}{" "}
                        <span className="text-ink-muted">→ {g.action}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Shortcut to Excel/CSV Upload */}
      <Link
        href="/upload"
        className="card flex flex-col gap-3 p-4 transition-shadow hover:shadow-[var(--shadow-elevated)] sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
          >
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[14px] font-semibold text-ink">
              {L("या Excel / CSV शीट सीधे अपलोड करें", "Ya Excel / CSV Sheet Upload Karein", "Or Upload an Excel / CSV Sheet")}
            </p>
            <p className="text-[12px] text-ink-muted">
              {L("कई गांवों की जानकारी एक साथ जोड़ें।", "Kai gaon ki info ek saath daalein.", "Update multiple villages or booth heads in one go.")}
            </p>
          </div>
        </div>
        <span className="btn-secondary self-start sm:self-auto shrink-0 text-[13px]">
          {L("शीट अपलोड", "Sheet Upload", "Upload Sheet")}
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </Link>

      {/* Village cards for manual booth-head / photo updates */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {gps.map((gp) => (
          <Link
            key={gp.id}
            href={`/gps/${gp.id}`}
            className="card group flex flex-col justify-between p-5 transition-shadow hover:shadow-[var(--shadow-elevated)]"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1 text-[12px] text-ink-muted">
                    <MapPin className="h-3 w-3" />
                    {gp.blockName}
                  </p>
                  <h3 className="mt-0.5 text-[19px] font-semibold text-ink">{gp.name}</h3>
                </div>
                <SentimentBadge sentiment={gp.sentiment} />
              </div>

              <div className="mt-4 space-y-2 border-t border-line pt-3 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">{L("मतदाता", "Voters", "Voters")}</span>
                  <span className="font-semibold text-ink tabular-nums">{formatNumber(gp.estimatedVoters)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">{L("हमारा रिश्ता", "Rishta", "Relation")}</span>
                  <RapportMeter score={gp.rapportScore} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">{L("बूथ प्रमुख तैयार", "Booth Head", "Booth Heads")}</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {gp.readyBooths} / {gp.totalBooths}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">{L("बाकी समस्याएं", "Problems", "Open Problems")}</span>
                  <span className="font-semibold text-ink tabular-nums">{gp.openIssues}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[13px]">
              <span className="text-[12px] text-ink-muted">{formatRelativeDate(gp.lastUpdatedAt)}</span>
              <span className="inline-flex items-center gap-1 font-semibold" style={{ color: "var(--accent)" }}>
                {L("बूथ / फोटो बदलें", "Booth / Photo", "Edit Details")}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
