"use client";

import type { Locale } from "@/lib/i18n";
import { useLocale } from "../LocaleProvider";

const OPTIONS: { key: Locale; label: string }[] = [
  { key: "hi", label: "हिन्दी" },
  { key: "hg", label: "Hinglish" },
  { key: "en", label: "English" },
];

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useLocale();

  return (
    <div
      className="flex shrink-0 rounded-lg border border-line bg-surface-subtle p-0.5"
      role="group"
      aria-label="Language"
    >
      {OPTIONS.map((opt) => {
        const active = locale === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => setLocale(opt.key)}
            className={`rounded-md font-semibold transition-colors ${
              compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1.5 text-[12px]"
            }`}
            style={{
              backgroundColor: active ? "var(--ink)" : "transparent",
              color: active ? "#fff" : "var(--ink-muted)",
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
