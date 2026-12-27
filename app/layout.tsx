import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Icon from "@/components/Icon";
import "./globals.css";

export const metadata: Metadata = {
  title: "GreenApp",
  description: "Statistici și procente la fotbal",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "GreenApp" },
};
export const viewport: Viewport = { themeColor: "#0c5c3a", viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro">
      <body>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          GreenApp
          <span className="links">
            <Link href="/macheta">⭐ Macheta</Link>
            <Link href="/live">🔴 Live</Link>
            <Link href="/setari" aria-label="Setări" title="Setări" className="gear"><Icon name="gear" /></Link>
          </span>
        </header>
        <main>
          {children}
          <footer>18+. Procentele sunt estimări, nu garanții. Scorurile live pot avea o mică întârziere. <Link href="/istoric">Istoric</Link> · <Link href="/acuratete">Acuratețe</Link> · <Link href="/confidentialitate">Confidențialitate</Link> · <Link href="/setari#contact">Contact</Link></footer>
        </main>
        <nav>
          <Link href="/">Meciuri</Link>
          <Link href="/top">Top 15</Link>
          <Link href="/bilete">Bilete</Link>
          <Link href="/bankroll">Miză</Link>
          <Link href="/chat">Chat</Link>
        </nav>
      </body>
    </html>
  );
}
