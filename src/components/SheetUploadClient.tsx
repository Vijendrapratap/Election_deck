"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { formatRelativeDate } from "@/lib/constants";
import { pickText } from "@/lib/i18n";
import { useLocale } from "./LocaleProvider";

interface PreviewData {
  fileName: string;
  sheetName: string;
  matchedColumns: string[];
  totalRows: number;
  matchedCount: number;
  skipped: string[];
  previewRows: {
    rowNum: number;
    gpName: string;
    mood: string | null;
    relation: number | null;
    community: string | null;
    problem: string | null;
    booth: string | null;
  }[];
}

export function SheetUploadClient({
  recentImports,
}: {
  recentImports: { id: string; fileName: string; summary: string; createdAt: string }[];
}) {
  const { locale } = useLocale();
  const L = (hi: string, hg: string, en: string) => pickText(locale, hi, hg, en);
  const router = useRouter();

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [savedSummary, setSavedSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submitSheet(action: "preview" | "save") {
    if (!file) return;
    setLoading(true);
    setError(null);
    if (action === "preview") setSavedSummary(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("action", action);

      const res = await fetch("/api/sheet", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not read this file.");
        return;
      }

      if (action === "preview") {
        setPreview(data);
      } else {
        setPreview(null);
        setFile(null);
        setSavedSummary(data.summary);
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[820px] space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-ink">
          {L("शीट अपलोड करें (Excel / CSV)", "Sheet Upload Karein (Excel / CSV)", "Upload Sheet (Excel / CSV)")}
        </h1>
        <p className="mt-1 text-[14px] text-ink-secondary">
          {L(
            "अपने गांवों की Excel या CSV फाइल अपलोड करें। पहले जांचें कि क्या पढ़ा गया, फिर सेव करें।",
            "Apne gaon ki Excel ya CSV file daalein. Pehle dekhein kya samajh aaya, phir Save karein.",
            "Upload your Excel or CSV file. First check what we understood, then tap Save.",
          )}
        </p>
      </div>

      {/* Step 1 */}
      <div className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
            {L("कदम 1", "Step 1", "Step 1")}
          </p>
          <p className="mt-0.5 text-[16px] font-semibold text-ink">
            {L("तैयार Excel शीट डाउनलोड करें", "Ready Excel Sheet Download Karein", "Download Ready Excel Sheet")}
          </p>
          <p className="text-[13px] text-ink-secondary">
            {L(
              "इसमें आपके गांवों के नाम पहले से भरे हैं। अपनी शीट भी सीधे अपलोड कर सकते हैं।",
              "Ismein aapke gaon ke naam pehle se bhare hain. Apni sheet bhi upload kar sakte hain.",
              "Pre-filled with your assigned villages. You can also upload your own sheet directly.",
            )}
          </p>
        </div>
        <a href="/api/sheet" className="btn-secondary min-h-[44px] shrink-0">
          <Download className="h-4 w-4" />
          <span>{L("शीट डाउनलोड", "Sheet Download", "Download Template")}</span>
        </a>
      </div>

      {/* Step 2 */}
      <div className="card space-y-4 p-5">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
            {L("कदम 2", "Step 2", "Step 2")}
          </p>
          <p className="mt-0.5 text-[16px] font-semibold text-ink">
            {L("अपनी भरी हुई फाइल चुनें", "Apni Bhari Hui File Chunein", "Choose Your Filled Sheet")}
          </p>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line-strong bg-surface-subtle p-8 text-center transition-colors hover:bg-white">
          <FileSpreadsheet className="h-8 w-8 text-ink-muted" />
          <p className="mt-2 text-[15px] font-semibold text-ink">
            {file
              ? file.name
              : L(
                  "फाइल चुनने के लिए यहां दबाएं",
                  "File chunne ke liye yahan tap karein",
                  "Tap here to choose Excel (.xlsx) or CSV",
                )}
          </p>
          <p className="mt-1 text-[12px] text-ink-muted">
            Village, Mood, Relation, Community, Problem, Booth, Phone…
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="sr-only"
            onChange={(e) => {
              const chosen = e.target.files?.[0] ?? null;
              setFile(chosen);
              setPreview(null);
              setSavedSummary(null);
              setError(null);
            }}
          />
        </label>

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
            {error}
          </p>
        )}

        {savedSummary && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-[14px] text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="font-semibold">
                {L("डेटा सफलतापूर्वक सेव हो गया!", "Sab data save ho gaya!", "All data saved successfully!")}
              </p>
              <p className="mt-0.5 text-[13px]">{savedSummary}</p>
            </div>
          </div>
        )}

        {file && !preview && (
          <button
            type="button"
            disabled={loading}
            onClick={() => submitSheet("preview")}
            className="btn-primary min-h-[48px] w-full text-[15px]"
          >
            <Upload className="h-4 w-4" />
            <span>
              {loading
                ? L("पढ़ा जा रहा है…", "Padh rahe hain…", "Reading sheet…")
                : L("शीट जांचें (Preview)", "Sheet Check Karein (Preview)", "Check What Was Found")}
            </span>
          </button>
        )}
      </div>

      {/* Step 3 */}
      {preview && (
        <div className="card space-y-4 p-5">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">
              {L("कदम 3", "Step 3", "Step 3")}
            </p>
            <h2 className="mt-0.5 text-[18px] font-semibold text-ink">
              {L(
                `${preview.matchedCount} लाइनें समझ आईं — क्या सेव करें?`,
                `${preview.matchedCount} rows samajh aayi — Save karein?`,
                `Found ${preview.matchedCount} matching rows — Confirm & Save?`,
              )}
            </h2>
            <p className="mt-1 text-[13px] text-ink-muted">
              {L("पहचाने गए कॉलम:", "Matched columns:", "Detected columns:")}{" "}
              <span className="font-medium text-ink">{preview.matchedColumns.join(", ")}</span>
            </p>
          </div>

          {preview.skipped.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900">
              <p className="font-semibold">
                {L(
                  "ये लाइनें छोड़ दी जाएंगी (आपके क्षेत्र में नहीं हैं):",
                  "Ye rows skip hongi (aapke area mein nahi hain):",
                  "Skipped rows (not in your assigned villages):",
                )}
              </p>
              <ul className="mt-1 list-disc pl-4">
                {preview.skipped.slice(0, 6).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[540px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line bg-surface-subtle text-[11px] font-medium text-ink-muted">
                  <th className="px-3 py-2">{L("गांव", "Gaon", "Village")}</th>
                  <th className="px-3 py-2">{L("मूड", "Mood", "Mood")}</th>
                  <th className="px-3 py-2">{L("रिश्ता", "Rishta", "Relation")}</th>
                  <th className="px-3 py-2">{L("समाज", "Samaj", "Community")}</th>
                  <th className="px-3 py-2">{L("समस्या", "Problem", "Problem")}</th>
                  <th className="px-3 py-2">{L("बूथ प्रमुख", "Booth", "Booth")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {preview.previewRows.map((r) => (
                  <tr key={r.rowNum}>
                    <td className="px-3 py-2 font-medium text-ink">{r.gpName}</td>
                    <td className="px-3 py-2 text-ink-secondary">{r.mood ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums text-ink-secondary">{r.relation ? `${r.relation}/5` : "—"}</td>
                    <td className="px-3 py-2 text-ink-secondary">{r.community ?? "—"}</td>
                    <td className="px-3 py-2 text-ink-secondary">{r.problem ?? "—"}</td>
                    <td className="px-3 py-2 text-ink-secondary">{r.booth ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading || preview.matchedCount === 0}
              onClick={() => submitSheet("save")}
              className="btn-accent min-h-[48px] flex-1 text-[15px]"
            >
              {loading
                ? L("सेव हो रहा है…", "Save ho raha hai…", "Saving…")
                : L("सब कुछ सेव करें", "Sab Save Karein", "Confirm & Save All")}
            </button>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="btn-secondary min-h-[48px]"
            >
              {L("रद्द करें", "Cancel", "Cancel")}
            </button>
          </div>
        </div>
      )}

      {recentImports.length > 0 && (
        <div className="card divide-y divide-line">
          <div className="px-5 py-3.5">
            <h3 className="text-[14px] font-semibold text-ink">
              {L("पिछली अपलोड की गई फाइलें", "Pichli Uploaded Files", "Recent Uploads")}
            </h3>
          </div>
          {recentImports.map((imp) => (
            <div key={imp.id} className="flex items-center justify-between gap-3 px-5 py-3 text-[13px]">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{imp.fileName}</p>
                <p className="truncate text-[12px] text-ink-muted">{imp.summary}</p>
              </div>
              <span className="shrink-0 text-[12px] text-ink-muted">{formatRelativeDate(imp.createdAt)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
