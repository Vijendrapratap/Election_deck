export type RoleValue = "ADMIN" | "MINISTER" | "BLOCK_HEAD";

export const ROLE_LABELS: Record<RoleValue, string> = {
  ADMIN: "Admin",
  MINISTER: "Minister",
  BLOCK_HEAD: "Block Head",
};

export const ACCENT_PRESETS = [
  { key: "saffron", label: "Warm Saffron", hex: "#B45309", soft: "rgba(180, 83, 9, 0.08)", ring: "rgba(180, 83, 9, 0.22)" },
  { key: "civic-blue", label: "Civic Indigo", hex: "#1E40AF", soft: "rgba(30, 64, 175, 0.08)", ring: "rgba(30, 64, 175, 0.22)" },
  { key: "emerald", label: "Field Emerald", hex: "#047857", soft: "rgba(4, 120, 87, 0.08)", ring: "rgba(4, 120, 87, 0.22)" },
  { key: "burgundy", label: "Heritage Maroon", hex: "#9F1239", soft: "rgba(159, 18, 57, 0.08)", ring: "rgba(159, 18, 57, 0.22)" },
  { key: "slate", label: "Neutral Slate", hex: "#334155", soft: "rgba(51, 65, 85, 0.08)", ring: "rgba(51, 65, 85, 0.22)" },
] as const;

export type AccentPresetKey = (typeof ACCENT_PRESETS)[number]["key"];

export function getAccentTokens(presetOrHex: string | null | undefined) {
  const match = ACCENT_PRESETS.find((p) => p.key === presetOrHex || p.hex.toLowerCase() === presetOrHex?.toLowerCase());
  return match ?? ACCENT_PRESETS[0];
}

export const SENTIMENT_META = {
  POSITIVE: { label: "Positive", color: "#15803D", bg: "rgba(21, 128, 61, 0.10)" },
  LEANING_POSITIVE: { label: "Leaning Positive", color: "#2F855A", bg: "rgba(47, 133, 90, 0.10)" },
  NEUTRAL: { label: "Neutral", color: "#4B5563", bg: "rgba(75, 85, 99, 0.10)" },
  MIXED: { label: "Mixed / Swing", color: "#B45309", bg: "rgba(180, 83, 9, 0.10)" },
  NEGATIVE: { label: "Negative", color: "#B91C1C", bg: "rgba(185, 28, 28, 0.10)" },
} as const;

export const LEANING_META = {
  FAVORABLE: { label: "Favorable", color: "#15803D", bg: "rgba(21, 128, 61, 0.10)" },
  SWING: { label: "Swing", color: "#B45309", bg: "rgba(180, 83, 9, 0.10)" },
  NEUTRAL: { label: "Neutral", color: "#4B5563", bg: "rgba(75, 85, 99, 0.10)" },
  UNFAVORABLE: { label: "Unfavorable", color: "#B91C1C", bg: "rgba(185, 28, 28, 0.10)" },
} as const;

export const SEVERITY_META = {
  LOW: { label: "Low", color: "#4B5563", bg: "rgba(75, 85, 99, 0.10)" },
  MEDIUM: { label: "Medium", color: "#B45309", bg: "rgba(180, 83, 9, 0.10)" },
  HIGH: { label: "High", color: "#C2410C", bg: "rgba(194, 65, 12, 0.11)" },
  CRITICAL: { label: "Critical", color: "#B91C1C", bg: "rgba(185, 28, 28, 0.12)" },
} as const;

export const ISSUE_STATUS_META = {
  OPEN: { label: "Open", color: "#B91C1C", bg: "rgba(185, 28, 28, 0.09)" },
  IN_PROGRESS: { label: "In Progress", color: "#B45309", bg: "rgba(180, 83, 9, 0.09)" },
  RESOLVED: { label: "Resolved", color: "#15803D", bg: "rgba(21, 128, 61, 0.09)" },
} as const;

export const ISSUE_CATEGORIES = [
  "Roads & Connectivity",
  "Drinking Water",
  "Electricity",
  "Healthcare",
  "Education",
  "Drainage & Sanitation",
  "Agriculture & Irrigation",
  "Employment & Youth",
  "Law & Order",
  "Welfare Schemes",
  "Other",
] as const;

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-IN").format(n);
}

export function formatRelativeDate(input: Date | string | null | undefined): string {
  if (!input) return "Never";
  const date = typeof input === "string" ? new Date(input) : input;
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
