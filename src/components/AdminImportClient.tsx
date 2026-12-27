"use client";

import { useState } from "react";
import { Download, Upload } from "lucide-react";

const TEMPLATES = {
  GRAM_PANCHAYATS: `vidhan_sabha_code,block_code,gp_code,gp_name,population,estimated_voters
AC-37,BLK-N,GP-104,Rampur Kalan,4800,3420
AC-37,BLK-S,GP-204,Shivnagar,5300,3890`,
  BOOTHS: `gp_code,booth_number,booth_name,total_voters,sensitivity
GP-101,111,Primary School Kishanpur South,1180,NORMAL
GP-102,112,Community Center Dharampur,1310,KEY`,
};

export function AdminImportClient() {
  const [mode, setMode] = useState<"GRAM_PANCHAYATS" | "BOOTHS">("GRAM_PANCHAYATS");
  const [csv, setCsv] = useState(TEMPLATES.GRAM_PANCHAYATS);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ created: number; updated: number; errors: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: "GRAM_PANCHAYATS" | "BOOTHS") {
    setMode(next);
    setCsv(TEMPLATES[next]);
    setResult(null);
    setError(null);
  }

  function downloadTemplate() {
    const blob = new Blob([TEMPLATES[mode]], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = mode === "GRAM_PANCHAYATS" ? "gram-panchayats-template.csv" : "booths-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsv(text);
  }

  async function runImport(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, csv }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Import failed");
        return;
      }
      setResult(data);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-[820px] space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">
          CSV Bulk Import
        </h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Bulk-load or update Gram Panchayats and polling booth rolls safely via upsert.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => switchMode("GRAM_PANCHAYATS")}
          className={mode === "GRAM_PANCHAYATS" ? "btn-primary text-[12px]" : "btn-secondary text-[12px]"}
        >
          Gram Panchayats CSV
        </button>
        <button
          type="button"
          onClick={() => switchMode("BOOTHS")}
          className={mode === "BOOTHS" ? "btn-primary text-[12px]" : "btn-secondary text-[12px]"}
        >
          Polling Booths CSV
        </button>
        <button type="button" onClick={downloadTemplate} className="btn-secondary ml-auto text-[12px]">
          <Download className="h-3.5 w-3.5" />
          Download Template
        </button>
      </div>

      <form onSubmit={runImport} className="card space-y-4 p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="text-[13px] font-medium text-ink">
            Paste CSV data or upload a `.csv` file
          </label>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileUpload}
            className="text-[12px] text-ink-muted file:mr-2 file:rounded-md file:border file:border-line-strong file:bg-white file:px-2.5 file:py-1 file:text-[12px] file:font-medium file:text-ink"
          />
        </div>

        <textarea
          rows={9}
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          className="input-field font-mono text-[12px] leading-relaxed"
        />

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
            {error}
          </p>
        )}

        {result && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-[13px] text-emerald-900">
            <p className="font-medium">
              Import finished: {result.created} created · {result.updated} updated · {result.errors.length} skipped
            </p>
            {result.errors.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-[12px] text-red-700">
                {result.errors.slice(0, 8).map((errLine, i) => (
                  <li key={i}>{errLine}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={loading || !csv.trim()} className="btn-accent">
            <Upload className="h-4 w-4" />
            <span>{loading ? "Importing…" : "Run Bulk Import"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
