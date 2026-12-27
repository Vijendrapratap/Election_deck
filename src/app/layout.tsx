import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { getBrandingSetting } from "@/lib/settings";
import { LocaleProvider } from "@/components/LocaleProvider";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ElectionDeck — Constituency Field Intelligence",
  description: "Role-based Vidhan Sabha, Block, Gram Panchayat, and Booth intelligence workspace.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBrandingSetting();

  return (
    <html
      lang="hi"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
      style={
        {
          "--accent": branding.accentHex,
          "--accent-soft": branding.accentSoft,
          "--accent-ring": branding.accentRing,
        } as React.CSSProperties
      }
    >
      <body className="min-h-screen font-sans text-ink antialiased">
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
