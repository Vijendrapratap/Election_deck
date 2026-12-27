"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import type { BrandingSetting } from "@/lib/settings";
import { LogoMark } from "./ui/LogoMark";
import { useLocale } from "./LocaleProvider";
import { LanguageSwitcher } from "./ui/LanguageSwitcher";

export function LoginClient({ branding }: { branding: BrandingSetting }) {
  const router = useRouter();
  const { t } = useLocale();
  const [step, setStep] = useState<"identifier" | "otp">("identifier");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [maskedTarget, setMaskedTarget] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quickAccounts = [
    { label: t.login.roleAdmin, hint: t.login.roleAdminHint, id: "admin@electiondeck.in" },
    { label: t.login.roleMinister, hint: t.login.roleMinisterHint, id: "minister@electiondeck.in" },
    { label: t.login.roleBhNorth, hint: t.login.roleBhNorthHint, id: "bh.north@electiondeck.in" },
    { label: t.login.roleBhSouth, hint: t.login.roleBhSouthHint, id: "bh.south@electiondeck.in" },
  ];

  async function requestOtp(e?: React.FormEvent, presetId?: string) {
    e?.preventDefault();
    const target = (presetId ?? identifier).trim();
    if (!target) return;
    setIdentifier(target);
    setLoading(true);
    setError(null);
    setDevOtp(null);

    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: target }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Please check your number or email and try again.");
        return;
      }
      setMaskedTarget(data.maskedTarget || target);
      if (data.devOtp) setDevOtp(data.devOtp);
      setStep("otp");
    } catch {
      setError("Could not connect. Please check internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Wrong code. Please check and try again.");
        return;
      }
      const role = data.user?.role;
      const dest = role === "ADMIN" ? "/admin" : role === "BLOCK_HEAD" ? "/update" : "/report";
      router.push(dest);
      router.refresh();
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 py-10">
      <div
        className="fixed inset-x-0 top-0 h-[3px]"
        style={{ backgroundColor: "var(--accent)", opacity: 0.85 }}
      />

      <div className="w-full max-w-[440px] space-y-5">
        {/* Top bar: Party mark + big simple language switch */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <LogoMark shortName={branding.partyShortName} logoUrl={branding.logoUrl} size={38} />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold tracking-tight text-ink">
                {branding.partyName}
              </p>
              <p className="truncate text-[12px] text-ink-muted">{branding.slogan}</p>
            </div>
          </div>

          <LanguageSwitcher />
        </div>

        {/* Single calm login card */}
        <div className="card p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-[24px] font-semibold tracking-tight text-ink">
              {step === "identifier" ? t.login.title : t.login.otpTitle}
            </h1>
            <p className="mt-1.5 text-[15px] leading-snug text-ink-secondary">
              {step === "identifier" ? t.login.subtitle : `${t.login.otpSubtitle} ${maskedTarget}`}
            </p>
          </div>

          {step === "identifier" ? (
            <form onSubmit={(e) => requestOtp(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="identifier"
                  className="mb-1.5 block text-[14px] font-medium text-ink"
                >
                  {t.login.inputLabel}
                </label>
                <input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  required
                  placeholder={t.login.inputPlaceholder}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="input-field min-h-[50px] text-[16px]"
                />
              </div>

              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-accent min-h-[50px] w-full text-[15px] font-semibold"
              >
                <span>{loading ? t.login.sending : t.login.sendCode}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <p className="flex items-center justify-center gap-1.5 pt-1 text-[12px] text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>{t.login.helperNote}</span>
              </p>
            </form>
          ) : (
            <form onSubmit={verifyOtp} className="space-y-4">
              {devOtp && (
                <div
                  className="rounded-xl border p-4"
                  style={{
                    backgroundColor: "var(--accent-soft)",
                    borderColor: "var(--accent-ring)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-ink-secondary">
                      {t.login.devCodeTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCode(devOtp)}
                      className="rounded-md bg-white px-2.5 py-1 text-[12px] font-semibold shadow-sm"
                      style={{ color: "var(--accent)" }}
                    >
                      {t.login.autoFill}
                    </button>
                  </div>
                  <p className="mt-1.5 font-mono text-[26px] font-bold tracking-[0.25em] text-ink tabular-nums">
                    {devOtp}
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="otp" className="mb-1.5 block text-[14px] font-medium text-ink">
                  {t.login.otpTitle}
                </label>
                <div className="relative">
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="••••••"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    className="input-field min-h-[54px] text-center font-mono text-[24px] tracking-[0.3em] tabular-nums"
                  />
                  <KeyRound className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                </div>
              </div>

              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="btn-accent min-h-[50px] w-full text-[15px] font-semibold"
              >
                {loading ? t.login.verifying : t.login.verifyBtn}
              </button>

              <div className="flex items-center justify-between pt-1 text-[13px] font-medium text-ink-secondary">
                <button
                  type="button"
                  onClick={() => {
                    setStep("identifier");
                    setCode("");
                    setError(null);
                    setDevOtp(null);
                  }}
                  className="underline hover:text-ink"
                >
                  {t.login.changeNumber}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => requestOtp(undefined, identifier)}
                  className="underline hover:text-ink"
                >
                  {t.login.resendCode}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Simple one-tap demo accounts (no emails/jargon clutter) */}
        <div className="card p-4">
          <p className="mb-2.5 text-center text-[12px] font-medium text-ink-muted">
            {t.login.demoTitle}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {quickAccounts.map((acct) => (
              <button
                key={acct.id}
                type="button"
                disabled={loading}
                onClick={() => requestOtp(undefined, acct.id)}
                className="rounded-lg border border-line bg-surface-subtle px-3 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-white active:scale-[0.98]"
              >
                <p className="text-[13px] font-semibold text-ink">{acct.label}</p>
                <p className="mt-0.5 text-[11px] text-ink-muted">{acct.hint}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
