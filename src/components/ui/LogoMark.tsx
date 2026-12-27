/* Subtle, refined emblem — supports optional party image URL with clean geometric fallback */
export function LogoMark({
  shortName,
  logoUrl,
  size = 34,
}: {
  shortName: string;
  logoUrl?: string | null;
  size?: number;
}) {
  if (logoUrl) {
    return (
      <div
        className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white"
        style={{
          width: size,
          height: size,
          boxShadow: "0 0 0 1px rgba(0,0,0,0.08)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoUrl} alt={shortName} className="h-full w-full object-contain p-0.5" />
      </div>
    );
  }

  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-medium tracking-tight text-white"
      style={{
        width: size,
        height: size,
        backgroundColor: "var(--ink)",
      }}
    >
      <span
        className="absolute inset-x-0 bottom-0 h-[3px] rounded-b-lg"
        style={{ backgroundColor: "var(--accent)" }}
      />
      <span>{shortName.slice(0, 3).toUpperCase()}</span>
    </div>
  );
}
