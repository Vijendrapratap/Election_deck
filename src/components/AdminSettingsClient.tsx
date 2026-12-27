"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Save } from "lucide-react";
import { ACCENT_PRESETS } from "@/lib/constants";
import type { BrandingSetting } from "@/lib/settings";
import { LogoMark } from "./ui/LogoMark";

export function AdminSettingsClient({ initial }: { initial: BrandingSetting }) {
  const router = useRouter();
  const [partyName, setPartyName] = useState(initial.partyName);
  const [partyShortName, setPartyShortName] = useState(initial.partyShortName);
  const [slogan, setSlogan] = useState(initial.slogan);
  const [accentPreset, setAccentPreset] = useState(initial.accentPreset);
  const [accentHex, setAccentHex] = useState(initial.accentHex);
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyName,
          partyShortName,
          slogan,
          accentPreset,
          accentHex,
          logoUrl: logoUrl.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save settings");
        return;
      }
      setSaved(true);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-[760px] space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">
          Party Branding
        </h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Apply a subtle party accent color, short mark, and optional emblem across the platform.
        </p>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-medium text-emerald-800">
          <Check className="h-4 w-4" />
          <span>Branding updated across all dashboards.</span>
        </div>
      )}
      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">{error}</p>
      )}

      <form onSubmit={save} className="card space-y-5 p-6">
        {/* Live Subtle Preview */}
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-subtle p-4">
          <LogoMark shortName={partyShortName || "ED"} logoUrl={logoUrl.trim() || null} size={40} />
          <div>
            <p className="text-[14px] font-semibold text-ink">{partyName || "Organization Name"}</p>
            <p className="text-[12px] text-ink-muted">{slogan || "Constituency Field Intelligence"}</p>
          </div>
          <span
            className="ml-auto rounded-full px-3 py-1 text-[11px] font-medium text-white"
            style={{ backgroundColor: accentHex }}
          >
            Subtle Accent
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1.4fr_0.6fr]">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Party / Organization Name</label>
            <input required value={partyName} onChange={(e) => setPartyName(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Short Code (2–4 chars)</label>
            <input required maxLength={6} value={partyShortName} onChange={(e) => setPartyShortName(e.target.value)} className="input-field font-mono uppercase" />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Subtitle / Slogan</label>
          <input value={slogan} onChange={(e) => setSlogan(e.target.value)} className="input-field" />
        </div>

        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">Subtle Accent Color</label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {ACCENT_PRESETS.map((preset) => {
              const active = accentPreset === preset.key;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => {
                    setAccentPreset(preset.key);
                    setAccentHex(preset.hex);
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-xl border p-3 text-[11px] font-medium transition-colors"
                  style={{
                    borderColor: active ? preset.hex : "var(--line)",
                    backgroundColor: active ? preset.soft : "#fff",
                    color: "var(--ink)",
                  }}
                >
                  <span className="h-5 w-5 rounded-full" style={{ backgroundColor: preset.hex }} />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
            Party Emblem / Logo Image URL (optional)
          </label>
          <input
            type="url"
            placeholder="https://example.com/emblem.png"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            className="input-field"
          />
          <p className="mt-1 text-[11px] text-ink-muted">
            Rendered softly inside a 34px emblem container. Leave blank to use the clean monogram badge.
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="btn-accent">
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving…" : "Save Branding"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
