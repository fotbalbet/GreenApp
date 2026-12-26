import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "GreenApp",
  description: "Statistici și procente la fotbal",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "GreenApp" },
};
export const viewport: Viewport = { themeColor: "#0c5c3a", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro">
      <body>
        <header>GreenApp</header>
        <main>
          {children}
          <footer>18+. Procentele sunt estimări, nu garanții. Scorurile live pot avea o mică întârziere. <Link href="/acuratete">Acuratețe</Link> · <Link href="/confidentialitate">Confidențialitate</Link></footer>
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
