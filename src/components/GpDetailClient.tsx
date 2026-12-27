"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ImagePlus,
  Lock,
  Plus,
  Save,
  Trash2,
  UserCheck,
  Users,
  WifiOff,
} from "lucide-react";
import { useLocale } from "./LocaleProvider";
import {
  formatNumber,
  ISSUE_CATEGORIES,
  LEANING_META,
  SENTIMENT_META,
} from "@/lib/constants";
import type { BoothProjectionFull, BoothProjectionPublic } from "@/lib/projections";
import {
  IssueStatusBadge,
  LeaningBadge,
  RapportMeter,
  SentimentBadge,
  SeverityBadge,
} from "./ui/Badges";

type SentimentKey = keyof typeof SENTIMENT_META;
type LeaningKey = keyof typeof LEANING_META;
type SeverityKey = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
type IssueStatusKey = "OPEN" | "IN_PROGRESS" | "RESOLVED";

interface GpDetailData {
  id: string;
  code: string;
  name: string;
  population: number;
  estimatedVoters: number;
  rapportScore: number;
  rapportNotes: string;
  candidateProblems: string;
  publicOpinions: string;
  sentiment: SentimentKey;
  sentimentScore: number;
  lastUpdatedAt: string;
  blockName: string;
  vidhanSabhaCode: string;
  vidhanSabhaName: string;
  casteEntries: {
    id: string;
    communityName: string;
    estimatedSharePct: number;
    leaning: LeaningKey;
    notes: string;
  }[];
  issues: {
    id: string;
    category: string;
    title: string;
    description: string;
    photoUrl?: string | null;
    severity: SeverityKey;
    status: IssueStatusKey;
    updatedAt: string;
  }[];
  booths: (BoothProjectionPublic | BoothProjectionFull)[];
  snapshots: {
    id: string;
    sentimentScore: number;
    rapportScore: number;
    summaryNote: string;
    dateLabel: string;
  }[];
  boothSummary: {
    totalBooths: number;
    assignedBooths: number;
    vacantBooths: number;
    coveragePct: number;
  };
}

function isFullBooth(b: BoothProjectionPublic | BoothProjectionFull): b is BoothProjectionFull {
  return "headFullName" in b;
}

type TabKey = "overview" | "castes" | "issues" | "booths";

export function GpDetailClient({
  initialGp,
  canEdit,
  canSeeBoothHeadPii,
  initialTab,
}: {
  initialGp: GpDetailData;
  canEdit: boolean;
  canSeeBoothHeadPii: boolean;
  isAdmin: boolean;
  initialTab?: string;
}) {
  const router = useRouter();
  const { t } = useLocale();
  const validTab = (["overview", "castes", "issues", "booths"].includes(initialTab ?? "")
    ? initialTab
    : "overview") as TabKey;

  const [tab, setTab] = useState<TabKey>(validTab);
  const [gp, setGp] = useState(initialGp);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [hasDraft, setHasDraft] = useState(false);

  // Intelligence form state
  const [rapportScore, setRapportScore] = useState(gp.rapportScore);
  const [rapportNotes, setRapportNotes] = useState(gp.rapportNotes);
  const [candidateProblems, setCandidateProblems] = useState(gp.candidateProblems);
  const [publicOpinions, setPublicOpinions] = useState(gp.publicOpinions);
  const [sentiment, setSentiment] = useState<SentimentKey>(gp.sentiment);
  const [sentimentScore, setSentimentScore] = useState(gp.sentimentScore);
  const [summaryNote, setSummaryNote] = useState("");
  const [savingIntel, setSavingIntel] = useState(false);

  const draftKey = `ed_gp_draft_${gp.id}`;

  useEffect(() => {
    setIsOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Load saved local offline draft on mount (editable roles only)
  useEffect(() => {
    if (!canEdit) return;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft && typeof draft === "object") {
        if (typeof draft.rapportScore === "number") setRapportScore(draft.rapportScore);
        if (typeof draft.rapportNotes === "string") setRapportNotes(draft.rapportNotes);
        if (typeof draft.candidateProblems === "string") setCandidateProblems(draft.candidateProblems);
        if (typeof draft.publicOpinions === "string") setPublicOpinions(draft.publicOpinions);
        if (typeof draft.sentiment === "string") setSentiment(draft.sentiment as SentimentKey);
        if (typeof draft.sentimentScore === "number") setSentimentScore(draft.sentimentScore);
        if (typeof draft.summaryNote === "string") setSummaryNote(draft.summaryNote);
        setHasDraft(true);
      }
    } catch {
      // ignore corrupted draft
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, canEdit]);

  // Persist local draft when form diverges from server values
  useEffect(() => {
    if (!canEdit) return;
    const isDirty =
      rapportScore !== gp.rapportScore ||
      rapportNotes !== gp.rapportNotes ||
      candidateProblems !== gp.candidateProblems ||
      publicOpinions !== gp.publicOpinions ||
      sentiment !== gp.sentiment ||
      sentimentScore !== gp.sentimentScore ||
      summaryNote.length > 0;
    if (!isDirty) return;
    try {
      window.localStorage.setItem(
        draftKey,
        JSON.stringify({
          rapportScore,
          rapportNotes,
          candidateProblems,
          publicOpinions,
          sentiment,
          sentimentScore,
          summaryNote,
        }),
      );
      setHasDraft(true);
    } catch {
      // ignore storage quota errors
    }
  }, [
    canEdit,
    draftKey,
    gp,
    rapportScore,
    rapportNotes,
    candidateProblems,
    publicOpinions,
    sentiment,
    sentimentScore,
    summaryNote,
  ]);

  function discardDraft() {
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setRapportScore(gp.rapportScore);
    setRapportNotes(gp.rapportNotes);
    setCandidateProblems(gp.candidateProblems);
    setPublicOpinions(gp.publicOpinions);
    setSentiment(gp.sentiment);
    setSentimentScore(gp.sentimentScore);
    setSummaryNote("");
    setHasDraft(false);
  }

  // Caste form state
  const [newCaste, setNewCaste] = useState({
    communityName: "",
    estimatedSharePct: "",
    leaning: "SWING" as LeaningKey,
    notes: "",
  });

  // Issue form state
  const [newIssue, setNewIssue] = useState({
    category: ISSUE_CATEGORIES[0] as string,
    title: "",
    description: "",
    photoUrl: "",
    severity: "MEDIUM" as SeverityKey,
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Booth edit state
  const [editingBoothId, setEditingBoothId] = useState<string | null>(null);
  const [boothDraft, setBoothDraft] = useState({
    headFullName: "",
    headPhone: "",
    headEmail: "",
    headStatus: "ASSIGNED" as "ASSIGNED" | "VACANT" | "INACTIVE",
    headNotes: "",
  });
  const [newBooth, setNewBooth] = useState({
    boothNumber: "",
    boothName: "",
    totalVoters: "",
    sensitivity: "NORMAL" as "NORMAL" | "SENSITIVE" | "KEY",
  });

  function notify(msg: string) {
    setError(null);
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  async function refreshGp() {
    const res = await fetch(`/api/gps/${gp.id}`);
    if (!res.ok) return;
    const data = await res.json();
    const g = data.gp;
    setGp({
      ...gp,
      rapportScore: g.rapportScore,
      rapportNotes: g.rapportNotes,
      candidateProblems: g.candidateProblems,
      publicOpinions: g.publicOpinions,
      sentiment: g.sentiment,
      sentimentScore: g.sentimentScore,
      lastUpdatedAt: g.lastUpdatedAt,
      casteEntries: g.casteEntries,
      issues: g.issues,
      booths: g.booths,
      snapshots: g.sentimentSnapshots.map((s: { id: string; sentimentScore: number; rapportScore: number; summaryNote: string; recordedAt: string }) => ({
        id: s.id,
        sentimentScore: s.sentimentScore,
        rapportScore: s.rapportScore,
        summaryNote: s.summaryNote,
        dateLabel: new Date(s.recordedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      })),
      boothSummary: g.boothSummary,
    });
    router.refresh();
  }

  async function saveIntelligence(e: React.FormEvent) {
    e.preventDefault();
    setSavingIntel(true);
    setError(null);
    try {
      const res = await fetch(`/api/gps/${gp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rapportScore,
          rapportNotes,
          candidateProblems,
          publicOpinions,
          sentiment,
          sentimentScore,
          summaryNote: summaryNote || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save changes");
        return;
      }
      setSummaryNote("");
      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      setHasDraft(false);
      await refreshGp();
      notify(t.gp.savedToast);
    } finally {
      setSavingIntel(false);
    }
  }

  async function addCaste(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch(`/api/gps/${gp.id}/castes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        communityName: newCaste.communityName,
        estimatedSharePct: Number(newCaste.estimatedSharePct),
        leaning: newCaste.leaning,
        notes: newCaste.notes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to add caste entry");
      return;
    }
    setNewCaste({ communityName: "", estimatedSharePct: "", leaning: "SWING", notes: "" });
    await refreshGp();
    notify("Community entry added.");
  }

  async function deleteCaste(id: string) {
    const res = await fetch(`/api/castes/${id}`, { method: "DELETE" });
    if (res.ok) {
      await refreshGp();
      notify("Community entry removed.");
    }
  }

  async function uploadIssuePhoto(file: File) {
    setUploadingPhoto(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to upload photo");
        return;
      }
      setNewIssue((prev) => ({ ...prev, photoUrl: data.url }));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function addIssue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch(`/api/gps/${gp.id}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: newIssue.category,
        title: newIssue.title,
        description: newIssue.description,
        photoUrl: newIssue.photoUrl || null,
        severity: newIssue.severity,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to add ground issue");
      return;
    }
    setNewIssue({ category: ISSUE_CATEGORIES[0], title: "", description: "", photoUrl: "", severity: "MEDIUM" });
    await refreshGp();
    notify("Ground issue logged.");
  }

  async function updateIssueStatus(issueId: string, status: IssueStatusKey) {
    const res = await fetch(`/api/issues/${issueId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await refreshGp();
      notify("Issue status updated.");
    }
  }

  async function deleteIssue(issueId: string) {
    const res = await fetch(`/api/issues/${issueId}`, { method: "DELETE" });
    if (res.ok) {
      await refreshGp();
      notify("Issue removed.");
    }
  }

  function startEditBooth(booth: BoothProjectionFull) {
    setEditingBoothId(booth.id);
    setBoothDraft({
      headFullName: booth.headFullName ?? "",
      headPhone: booth.headPhone ?? "",
      headEmail: booth.headEmail ?? "",
      headStatus: booth.headStatus,
      headNotes: booth.headNotes ?? "",
    });
  }

  async function saveBoothHead(boothId: string) {
    setError(null);
    const res = await fetch(`/api/booths/${boothId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        headFullName: boothDraft.headFullName || null,
        headPhone: boothDraft.headPhone || null,
        headEmail: boothDraft.headEmail || null,
        headStatus: boothDraft.headFullName.trim() ? boothDraft.headStatus : "VACANT",
        headNotes: boothDraft.headNotes || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update booth head");
      return;
    }
    setEditingBoothId(null);
    await refreshGp();
    notify("Booth head assignment saved.");
  }

  async function addBooth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch(`/api/gps/${gp.id}/booths`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        boothNumber: Number(newBooth.boothNumber),
        boothName: newBooth.boothName,
        totalVoters: Number(newBooth.totalVoters || 0),
        sensitivity: newBooth.sensitivity,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to add booth");
      return;
    }
    setNewBooth({ boothNumber: "", boothName: "", totalVoters: "", sensitivity: "NORMAL" });
    await refreshGp();
    notify("Polling booth added.");
  }

  const totalCasteShare = gp.casteEntries.reduce((s, c) => s + c.estimatedSharePct, 0);

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div>
        <Link
          href="/gps"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.gp.backToGps}</span>
        </Link>

        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[12px] text-ink-muted">
              {gp.vidhanSabhaName} → {gp.blockName}
            </p>
            <h1 className="mt-0.5 text-[30px] font-semibold tracking-[-0.025em] text-ink">
              {gp.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2.5 text-[13px] text-ink-secondary">
              <SentimentBadge sentiment={gp.sentiment} />
              <span className="tabular-nums">
                {formatNumber(gp.estimatedVoters)} {t.gpList.voters}
              </span>
              <span>·</span>
              <span className="tabular-nums">
                {gp.boothSummary.assignedBooths}/{gp.boothSummary.totalBooths} {t.gpList.boothReady}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!canEdit && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-secondary">
                <Lock className="h-3.5 w-3.5 text-ink-muted" />
                {t.gp.readOnly}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Offline & Draft Banners */}
      {!isOnline && canEdit && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{t.gp.offlineBanner}</span>
        </div>
      )}
      {hasDraft && canEdit && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-[12px] text-ink-secondary">
          <span>{t.gp.offlineDraftSaved}</span>
          <button type="button" onClick={discardDraft} className="font-medium underline hover:text-ink">
            {t.gp.discardDraft}
          </button>
        </div>
      )}

      {/* Feedback Banner */}
      {toast && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800">
          <Check className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-line pb-px">
        {(
          [
            { key: "overview", label: t.gp.tabOverview },
            { key: "castes", label: `${t.gp.tabCastes} (${gp.casteEntries.length})` },
            { key: "issues", label: `${t.gp.tabIssues} (${gp.issues.filter((i) => i.status !== "RESOLVED").length})` },
            { key: "booths", label: `${t.gp.tabBooths} (${gp.boothSummary.assignedBooths}/${gp.boothSummary.totalBooths})` },
          ] as { key: TabKey; label: string }[]
        ).map((tItem) => {
          const active = tab === tItem.key;
          return (
            <button
              key={tItem.key}
              type="button"
              onClick={() => setTab(tItem.key)}
              className="relative px-3.5 py-2.5 text-[13px] font-medium transition-colors"
              style={{ color: active ? "var(--ink)" : "var(--ink-muted)" }}
            >
              {tItem.label}
              {active && (
                <span
                  className="absolute inset-x-2 bottom-0 h-[2px] rounded-full"
                  style={{ backgroundColor: "var(--accent)" }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Sentiment */}
      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-[1.35fr_0.9fr]">
          <form onSubmit={saveIntelligence} className="card space-y-5 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-ink">
                {canEdit ? t.gp.formTitleEdit : t.gp.formTitleRead}
              </h2>
              <RapportMeter score={gp.rapportScore} />
            </div>

            {canEdit ? (
              <>
                {/* Big tap-to-pick mood buttons (no confusing dropdown!) */}
                <div>
                  <label className="mb-2 block text-[14px] font-medium text-ink">
                    {t.gp.moodQuestion}
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {(
                      [
                        { key: "POSITIVE", score: 85 },
                        { key: "LEANING_POSITIVE", score: 68 },
                        { key: "NEUTRAL", score: 52 },
                        { key: "MIXED", score: 45 },
                        { key: "NEGATIVE", score: 25 },
                      ] as { key: SentimentKey; score: number }[]
                    ).map((m) => {
                      const active = sentiment === m.key;
                      const meta = SENTIMENT_META[m.key];
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => {
                            setSentiment(m.key);
                            setSentimentScore(m.score);
                          }}
                          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[13px] font-medium transition-colors"
                          style={{
                            borderColor: active ? meta.color : "var(--line-strong)",
                            backgroundColor: active ? meta.bg : "#fff",
                            color: active ? meta.color : "var(--ink-secondary)",
                          }}
                        >
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
                          <span>{t.mood[m.key]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center justify-between text-[12px] text-ink-muted">
                    <span>{t.gp.moodScoreLabel}</span>
                    <span className="font-mono font-semibold text-ink tabular-nums">{sentimentScore}/100</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sentimentScore}
                    onChange={(e) => setSentimentScore(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[14px] font-medium text-ink">
                    {t.gp.relationQuestion}
                  </label>
                  <p className="mb-2 text-[12px] text-ink-muted">{t.gp.relationHint}</p>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRapportScore(n)}
                        className="flex h-11 w-12 items-center justify-center rounded-xl border text-[15px] font-semibold tabular-nums transition-colors"
                        style={{
                          borderColor: rapportScore === n ? "var(--accent)" : "var(--line-strong)",
                          backgroundColor: rapportScore === n ? "var(--accent-soft)" : "#fff",
                          color: rapportScore === n ? "var(--accent)" : "var(--ink)",
                        }}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[14px] font-medium text-ink">
                    {t.gp.relationNotesLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={rapportNotes}
                    onChange={(e) => setRapportNotes(e.target.value)}
                    className="input-field resize-y text-[15px]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[14px] font-medium text-ink">
                    {t.gp.candidateLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={candidateProblems}
                    onChange={(e) => setCandidateProblems(e.target.value)}
                    className="input-field resize-y text-[15px]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[14px] font-medium text-ink">
                    {t.gp.opinionLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={publicOpinions}
                    onChange={(e) => setPublicOpinions(e.target.value)}
                    className="input-field resize-y text-[15px]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-ink-secondary">
                    {t.gp.shortNoteLabel}
                  </label>
                  <input
                    type="text"
                    placeholder={t.gp.shortNotePlaceholder}
                    value={summaryNote}
                    onChange={(e) => setSummaryNote(e.target.value)}
                    className="input-field text-[15px]"
                  />
                </div>

                <div className="flex justify-end">
                  <button type="submit" disabled={savingIntel} className="btn-accent min-h-[46px] px-6 text-[15px]">
                    <Save className="h-4 w-4" />
                    <span>{savingIntel ? t.gp.saving : t.gp.saveField}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="card-subtle p-4">
                  <p className="text-[12px] font-semibold text-ink-muted">{t.gp.relationNotesLabel}</p>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink">
                    {gp.rapportNotes || "—"}
                  </p>
                </div>
                <div className="card-subtle p-4">
                  <p className="text-[12px] font-semibold text-ink-muted">{t.gp.candidateLabel}</p>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink">
                    {gp.candidateProblems || "—"}
                  </p>
                </div>
                <div className="card-subtle p-4">
                  <p className="text-[12px] font-semibold text-ink-muted">{t.gp.opinionLabel}</p>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink">
                    {gp.publicOpinions || "—"}
                  </p>
                </div>
              </div>
            )}
          </form>

          {/* Right: Sentiment Trend + Quick Booth Coverage */}
          <div className="space-y-4">
            <div className="card p-5">
              <div className="mb-3 flex items-baseline justify-between">
                <div>
                  <h3 className="text-[15px] font-semibold text-ink">{t.gp.trendTitle}</h3>
                  <p className="text-[12px] text-ink-muted">{t.gp.trendSub}</p>
                </div>
                <span className="text-[24px] font-semibold text-ink tabular-nums">
                  {gp.sentimentScore}
                </span>
              </div>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={gp.snapshots} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                    <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: "#616976" }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#616976" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid rgba(22,26,32,0.1)",
                        fontSize: 12,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="sentimentScore"
                      stroke="var(--accent)"
                      strokeWidth={2}
                      dot={{ r: 3.5, fill: "var(--accent)" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-ink">{t.gp.boothSummaryTitle}</h3>
                <UserCheck className="h-4 w-4 text-ink-muted" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-[28px] font-semibold text-ink tabular-nums">
                  {gp.boothSummary.assignedBooths} / {gp.boothSummary.totalBooths}
                </span>
                <span className="text-[13px] text-ink-muted tabular-nums">
                  ({gp.boothSummary.coveragePct}%)
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-control">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${gp.boothSummary.coveragePct}%`, backgroundColor: "var(--accent)" }}
                />
              </div>
              <p className="mt-2.5 text-[13px] text-ink-muted">
                {gp.boothSummary.vacantBooths} {t.dashboard.needed}.
                {!canSeeBoothHeadPii && ` ${t.gp.boothSummaryPrivate}`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Caste Dynamics */}
      {tab === "castes" && (
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">{t.gp.casteTitle}</h2>
                <p className="text-[12px] text-ink-muted tabular-nums">
                  {t.gp.casteMapped}: <strong className="text-ink">{totalCasteShare.toFixed(0)}%</strong>
                </p>
              </div>
              <Users className="h-4 w-4 text-ink-muted" />
            </div>

            {/* Stacked visual bar */}
            {gp.casteEntries.length > 0 && (
              <div className="px-5 pt-4">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-control">
                  {gp.casteEntries.map((c) => (
                    <div
                      key={c.id}
                      title={`${c.communityName}: ${c.estimatedSharePct}%`}
                      style={{
                        width: `${Math.max(2, c.estimatedSharePct)}%`,
                        backgroundColor: LEANING_META[c.leaning].color,
                        opacity: 0.82,
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="overflow-x-auto pt-2">
              <table className="w-full min-w-[600px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line text-[12px] font-medium text-ink-muted">
                    <th className="px-5 py-2.5">{t.gp.colCommunity}</th>
                    <th className="px-4 py-2.5">{t.gp.colShare}</th>
                    <th className="px-4 py-2.5">{t.gp.colVote}</th>
                    <th className="px-4 py-2.5">{t.gp.colNote}</th>
                    {canEdit && <th className="px-5 py-2.5 text-right">{t.gp.colAction}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {gp.casteEntries.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3 font-medium text-ink">{c.communityName}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-ink-secondary">
                        {c.estimatedSharePct}%
                      </td>
                      <td className="px-4 py-3">
                        <LeaningBadge leaning={c.leaning} />
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">{c.notes || "—"}</td>
                      {canEdit && (
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => deleteCaste(c.id)}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                            title="Delete entry"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <form onSubmit={addCaste} className="card p-5">
              <h3 className="mb-3 text-[15px] font-semibold text-ink">{t.gp.addCasteTitle}</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.6fr_0.9fr_1.4fr_auto]">
                <input
                  required
                  placeholder={t.gp.communityPlaceholder}
                  value={newCaste.communityName}
                  onChange={(e) => setNewCaste({ ...newCaste, communityName: e.target.value })}
                  className="input-field min-h-[44px]"
                />
                <input
                  required
                  type="number"
                  step="0.5"
                  min={0}
                  max={100}
                  placeholder={t.gp.sharePlaceholder}
                  value={newCaste.estimatedSharePct}
                  onChange={(e) => setNewCaste({ ...newCaste, estimatedSharePct: e.target.value })}
                  className="input-field min-h-[44px]"
                />
                <select
                  value={newCaste.leaning}
                  onChange={(e) => setNewCaste({ ...newCaste, leaning: e.target.value as LeaningKey })}
                  className="input-field min-h-[44px]"
                >
                  {(["FAVORABLE", "SWING", "NEUTRAL", "UNFAVORABLE"] as LeaningKey[]).map((k) => (
                    <option key={k} value={k}>
                      {t.leaning[k]}
                    </option>
                  ))}
                </select>
                <input
                  placeholder={t.gp.notePlaceholder}
                  value={newCaste.notes}
                  onChange={(e) => setNewCaste({ ...newCaste, notes: e.target.value })}
                  className="input-field min-h-[44px]"
                />
                <button type="submit" className="btn-accent min-h-[44px]">
                  <Plus className="h-4 w-4" />
                  <span>{t.gp.addBtn}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: Ground Issues */}
      {tab === "issues" && (
        <div className="space-y-4">
          {canEdit && (
            <form onSubmit={addIssue} className="card space-y-3 p-5">
              <h3 className="text-[15px] font-semibold text-ink">{t.gp.addIssueTitle}</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={newIssue.category}
                  onChange={(e) => setNewIssue({ ...newIssue, category: e.target.value })}
                  className="input-field min-h-[44px]"
                >
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  value={newIssue.severity}
                  onChange={(e) => setNewIssue({ ...newIssue, severity: e.target.value as SeverityKey })}
                  className="input-field min-h-[44px]"
                >
                  <option value="LOW">{t.severity.LOW}</option>
                  <option value="MEDIUM">{t.severity.MEDIUM}</option>
                  <option value="HIGH">{t.severity.HIGH}</option>
                  <option value="CRITICAL">{t.severity.CRITICAL}</option>
                </select>
                <input
                  required
                  placeholder={t.gp.issueTitlePlaceholder}
                  value={newIssue.title}
                  onChange={(e) => setNewIssue({ ...newIssue, title: e.target.value })}
                  className="input-field min-h-[44px]"
                />
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  placeholder={t.gp.issueDescPlaceholder}
                  value={newIssue.description}
                  onChange={(e) => setNewIssue({ ...newIssue, description: e.target.value })}
                  className="input-field min-h-[44px] flex-1"
                />
                <label className="btn-secondary min-h-[44px] shrink-0 cursor-pointer text-[13px]">
                  <ImagePlus className="h-4 w-4" />
                  <span>{uploadingPhoto ? t.gp.uploading : newIssue.photoUrl ? t.gp.photoAttached : t.gp.attachPhoto}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadIssuePhoto(file);
                    }}
                  />
                </label>
                <button type="submit" disabled={uploadingPhoto} className="btn-accent min-h-[44px] shrink-0">
                  <Plus className="h-4 w-4" />
                  <span>{t.gp.logIssue}</span>
                </button>
              </div>
              {newIssue.photoUrl && (
                <div className="flex items-center gap-2 text-[12px] text-ink-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={newIssue.photoUrl} alt="Attachment preview" className="h-12 w-12 rounded-md border border-line object-cover" />
                  <span>Evidence photo ready to save</span>
                  <button
                    type="button"
                    onClick={() => setNewIssue((p) => ({ ...p, photoUrl: "" }))}
                    className="underline hover:text-ink"
                  >
                    Remove
                  </button>
                </div>
              )}
            </form>
          )}

          <div className="card divide-y divide-line">
            {gp.issues.length === 0 ? (
              <p className="p-8 text-center text-[14px] text-ink-muted">{t.gp.noIssues}</p>
            ) : (
              gp.issues.map((issue) => (
                <div key={issue.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-medium text-ink-muted">{issue.category}</span>
                      <SeverityBadge severity={issue.severity} />
                      <IssueStatusBadge status={issue.status} />
                    </div>
                    <h3 className="text-[15px] font-semibold text-ink">{issue.title}</h3>
                    {issue.description && (
                      <p className="max-w-[65ch] text-[13px] leading-relaxed text-ink-secondary">
                        {issue.description}
                      </p>
                    )}
                    {issue.photoUrl && (
                      <a
                        href={issue.photoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-block overflow-hidden rounded-lg border border-line"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={issue.photoUrl}
                          alt={`Evidence for ${issue.title}`}
                          className="h-24 w-36 object-cover transition-opacity hover:opacity-90"
                        />
                      </a>
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {(["OPEN", "IN_PROGRESS", "RESOLVED"] as IssueStatusKey[]).map((st) => {
                        const active = issue.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updateIssueStatus(issue.id, st)}
                            className="rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition-colors"
                            style={{
                              borderColor: active ? "var(--ink)" : "var(--line-strong)",
                              backgroundColor: active ? "var(--ink)" : "#fff",
                              color: active ? "#fff" : "var(--ink-secondary)",
                            }}
                          >
                            {t.status[st]}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => deleteIssue(issue.id)}
                        className="rounded-md p-2 text-ink-muted hover:bg-red-50 hover:text-red-700"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Booths & Booth Heads (Minister sees NO PII) */}
      {tab === "booths" && (
        <div className="space-y-4">
          {!canSeeBoothHeadPii && (
            <div className="flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
              <div className="text-[14px]">
                <p className="font-semibold text-ink">{t.gp.privateBoothTitle}</p>
                <p className="mt-0.5 text-ink-secondary">{t.gp.privateBoothDesc}</p>
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">{t.gp.tabBooths}</h2>
                <p className="text-[13px] text-ink-muted tabular-nums">
                  {gp.boothSummary.assignedBooths} {t.gp.assigned} · {gp.boothSummary.vacantBooths} {t.gp.vacant}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle text-[12px] font-medium text-ink-muted">
                    <th className="px-5 py-2.5">{t.gp.colBoothNo}</th>
                    <th className="px-4 py-2.5">{t.gp.colStation}</th>
                    <th className="px-4 py-2.5">{t.gpList.voters}</th>
                    <th className="px-4 py-2.5">{t.gp.colStatus}</th>
                    {canSeeBoothHeadPii && <th className="px-4 py-2.5">{t.gp.colHead}</th>}
                    {canEdit && <th className="px-5 py-2.5 text-right">{t.gp.colAction}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {gp.booths.map((booth) => {
                    const isEditing = editingBoothId === booth.id && canEdit && isFullBooth(booth);
                    return (
                      <tr key={booth.id}>
                        <td className="px-5 py-3 font-mono font-medium tabular-nums text-ink">
                          #{booth.boothNumber}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-ink">{booth.boothName}</p>
                          <p className="text-[11px] text-ink-muted uppercase tracking-wide">{booth.sensitivity}</p>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-ink-secondary">
                          {formatNumber(booth.totalVoters)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                            style={{
                              color: booth.headStatus === "ASSIGNED" ? "#15803D" : "#B45309",
                              backgroundColor:
                                booth.headStatus === "ASSIGNED"
                                  ? "rgba(21,128,61,0.1)"
                                  : "rgba(180,83,9,0.1)",
                            }}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor:
                                  booth.headStatus === "ASSIGNED" ? "#15803D" : "#B45309",
                              }}
                            />
                            {booth.headStatus === "ASSIGNED" ? t.gp.assigned : booth.headStatus === "VACANT" ? t.gp.vacant : t.gp.inactive}
                          </span>
                        </td>

                        {canSeeBoothHeadPii && (
                          <td className="px-4 py-3">
                            {isEditing ? (
                              <div className="space-y-1.5">
                                <input
                                  placeholder="Full name"
                                  value={boothDraft.headFullName}
                                  onChange={(e) => setBoothDraft({ ...boothDraft, headFullName: e.target.value })}
                                  className="input-field py-1 text-[12px]"
                                />
                                <input
                                  placeholder="+91 mobile number"
                                  value={boothDraft.headPhone}
                                  onChange={(e) => setBoothDraft({ ...boothDraft, headPhone: e.target.value })}
                                  className="input-field py-1 text-[12px]"
                                />
                                <select
                                  value={boothDraft.headStatus}
                                  onChange={(e) =>
                                    setBoothDraft({
                                      ...boothDraft,
                                      headStatus: e.target.value as "ASSIGNED" | "VACANT" | "INACTIVE",
                                    })
                                  }
                                  className="input-field py-1 text-[12px]"
                                >
                                  <option value="ASSIGNED">Assigned</option>
                                  <option value="VACANT">Vacant</option>
                                  <option value="INACTIVE">Inactive</option>
                                </select>
                              </div>
                            ) : isFullBooth(booth) && booth.headFullName ? (
                              <div>
                                <p className="font-medium text-ink">{booth.headFullName}</p>
                                <p className="font-mono text-[11px] text-ink-muted">
                                  {booth.headPhone || "No phone"}
                                </p>
                              </div>
                            ) : (
                              <span className="text-[13px] text-ink-muted">{t.gp.unassigned}</span>
                            )}
                          </td>
                        )}

                        {canEdit && (
                          <td className="px-5 py-3 text-right">
                            {isEditing ? (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => saveBoothHead(booth.id)}
                                  className="btn-accent py-1.5 px-3 text-[12px]"
                                >
                                  {t.gp.saveBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingBoothId(null)}
                                  className="btn-secondary py-1.5 px-2.5 text-[12px]"
                                >
                                  {t.gp.cancelBtn}
                                </button>
                              </div>
                            ) : (
                              isFullBooth(booth) && (
                                <button
                                  type="button"
                                  onClick={() => startEditBooth(booth)}
                                  className="btn-secondary py-2 px-3.5 text-[13px]"
                                >
                                  {booth.headFullName ? t.gp.editHead : t.gp.assignHead}
                                </button>
                              )
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <form onSubmit={addBooth} className="card p-5">
              <h3 className="mb-3 text-[14px] font-semibold text-ink">Add Polling Booth</h3>
              <div className="grid gap-3 sm:grid-cols-[0.6fr_1.6fr_0.7fr_0.8fr_auto]">
                <input
                  required
                  type="number"
                  placeholder="Booth #"
                  value={newBooth.boothNumber}
                  onChange={(e) => setNewBooth({ ...newBooth, boothNumber: e.target.value })}
                  className="input-field"
                />
                <input
                  required
                  placeholder="Polling station name"
                  value={newBooth.boothName}
                  onChange={(e) => setNewBooth({ ...newBooth, boothName: e.target.value })}
                  className="input-field"
                />
                <input
                  required
                  type="number"
                  placeholder="Voters"
                  value={newBooth.totalVoters}
                  onChange={(e) => setNewBooth({ ...newBooth, totalVoters: e.target.value })}
                  className="input-field"
                />
                <select
                  value={newBooth.sensitivity}
                  onChange={(e) =>
                    setNewBooth({
                      ...newBooth,
                      sensitivity: e.target.value as "NORMAL" | "SENSITIVE" | "KEY",
                    })
                  }
                  className="input-field"
                >
                  <option value="NORMAL">Normal</option>
                  <option value="KEY">Key booth</option>
                  <option value="SENSITIVE">Sensitive</option>
                </select>
                <button type="submit" className="btn-primary">
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
