"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { ACCENT_PRESETS } from "@/lib/constants";
import { pickText } from "@/lib/i18n";
import { LogoMark } from "./ui/LogoMark";
import { useLocale } from "./LocaleProvider";

interface PartyCard {
  id: string;
  name: string;
  shortName: string;
  slogan: string;
  accentPreset: string;
  accentHex: string;
  logoUrl: string | null;
  districtCount: number;
  vidhanSabhaCount: number;
  gpCount: number;
  totalBooths: number;
  readyBooths: number;
  userCount: number;
}

export function AdminPartiesClient({ initialParties }: { initialParties: PartyCard[] }) {
  const { locale } = useLocale();
  const L = (hi: string, hg: string, en: string) => pickText(locale, hi, hg, en);
  const router = useRouter();
  const [parties, setParties] = useState(initialParties);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [slogan, setSlogan] = useState("");
  const [accentPreset, setAccentPreset] = useState<string>("saffron");
  const [accentHex, setAccentHex] = useState("#B45309");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function addParty(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const res = await fetch("/api/admin/parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, shortName, slogan: slogan || undefined, accentPreset, accentHex }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not create party");
        return;
      }
      setParties((prev) => [
        ...prev,
        {
          id: data.party.id,
          name: data.party.name,
          shortName: data.party.shortName,
          slogan: data.party.slogan,
          accentPreset: data.party.accentPreset,
          accentHex: data.party.accentHex,
          logoUrl: null,
          districtCount: 0,
          vidhanSabhaCount: 0,
          gpCount: 0,
          totalBooths: 0,
          readyBooths: 0,
          userCount: 0,
        },
      ]);
      setName("");
      setShortName("");
      setSlogan("");
      setShowForm(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-ink">
            {L("राजनीतिक पार्टियां (Clients)", "Political Parties (Clients)", "Political Parties (Clients)")}
          </h1>
          <p className="mt-1 text-[14px] text-ink-secondary">
            {L(
              "हर पार्टी का डेटा, ज़िला, विधानसभा और लोग अलग और सुरक्षित रखे जाते हैं।",
              "Har party ka data, zila, vidhan sabha aur log alag & safe rakhe jaate hain.",
              "Manage multiple political parties — each party's districts, reports, and users stay completely separate.",
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-accent min-h-[44px] self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{L("नई पार्टी जोड़ें", "Nayi Party Jodein", "Add New Party")}</span>
        </button>
      </div>

      {showForm && (
        <form onSubmit={addParty} className="card space-y-4 p-5">
          <h2 className="text-[16px] font-semibold text-ink">
            {L("नई पार्टी जोड़ें", "Nayi Party Banayein", "Create Party Client")}
          </h2>
          <div className="grid gap-3 sm:grid-cols-[1.5fr_0.6fr_1.2fr]">
            <input
              required
              placeholder={L("पार्टी का नाम", "Party ka naam", "Party Name")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field min-h-[44px]"
            />
            <input
              required
              maxLength={6}
              placeholder={L("छोटा नाम (CMA)", "Short (CMA)", "Short (CMA)")}
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              className="input-field min-h-[44px] uppercase"
            />
            <input
              placeholder={L("टैगलाइन (ज़्यादा ज़रूरी नहीं)", "Tagline (optional)", "Subtitle (optional)")}
              value={slogan}
              onChange={(e) => setSlogan(e.target.value)}
              className="input-field min-h-[44px]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {ACCENT_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setAccentPreset(p.key);
                  setAccentHex(p.hex);
                }}
                className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium"
                style={{
                  borderColor: accentPreset === p.key ? p.hex : "var(--line)",
                  backgroundColor: accentPreset === p.key ? p.soft : "#fff",
                }}
              >
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: p.hex }} />
                {p.label}
              </button>
            ))}
          </div>

          {err && <p className="text-[13px] text-red-700">{err}</p>}

          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-accent min-h-[42px]">
              {saving ? "Saving…" : L("पार्टी सेव करें", "Party Save Karein", "Save Party")}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary min-h-[42px]">
              {L("रद्द करें", "Cancel", "Cancel")}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {parties.map((p) => (
          <div
            key={p.id}
            className="card flex flex-col justify-between p-6"
            style={{ borderTop: `3px solid ${p.accentHex}` }}
          >
            <div>
              <div className="flex items-center gap-3">
                <LogoMark shortName={p.shortName} logoUrl={p.logoUrl} size={42} />
                <div>
                  <h2 className="text-[19px] font-semibold text-ink">{p.name}</h2>
                  <p className="text-[13px] text-ink-muted">{p.slogan}</p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-4 gap-2 border-y border-line py-3.5 text-center">
                <div>
                  <p className="text-[11px] text-ink-muted">{L("ज़िले", "Zile", "Districts")}</p>
                  <p className="mt-0.5 text-[18px] font-semibold text-ink tabular-nums">{p.districtCount}</p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">{L("विधानसभा", "Vidhan Sabha", "Vidhan Sabha")}</p>
                  <p className="mt-0.5 text-[18px] font-semibold text-ink tabular-nums">{p.vidhanSabhaCount}</p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">{L("गांव", "Gaon", "Villages")}</p>
                  <p className="mt-0.5 text-[18px] font-semibold text-ink tabular-nums">{p.gpCount}</p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">{L("बूथ प्रमुख", "Booth", "Booths")}</p>
                  <p className="mt-0.5 text-[18px] font-semibold text-ink tabular-nums">
                    {p.readyBooths}/{p.totalBooths}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/report" className="btn-primary text-[13px]">
                {L("रिपोर्ट देखें", "Report Dekhein", "Open Report")}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/admin/hierarchy" className="btn-secondary text-[13px]">
                {L("इलाके बदलें", "Ilake Badlein", "Manage Areas")}
              </Link>
              <Link href="/admin/users" className="btn-secondary text-[13px]">
                {p.userCount} {L("लोग", "Log", "People")}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
