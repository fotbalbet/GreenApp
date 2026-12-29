import type { Metadata, Viewport } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import Back from "@/components/Back";
import HeadLinks from "@/components/HeadLinks";
import Icon from "@/components/Icon";
import Mark from "@/components/Mark";
import Nav from "@/components/Nav";
import "./globals.css";

const font = localFont({ src: "./archivo.woff2", variable: "--font", weight: "100 900" });

export const metadata: Metadata = {
  title: "GreenApp",
  description: "Statistici și procente la fotbal",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "GreenApp" },
};
export const viewport: Viewport = { themeColor: "#0a0f0c", viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro" className={font.variable}>
      <body>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Link href="/" className="brand"><Mark />GreenApp</Link>
          <span className="links">
            <HeadLinks />
            <Link href="/setari" aria-label="Setări" title="Setări" className="gear"><Icon name="gear" /></Link>
          </span>
        </header>
        <main>
          <Back />
          {children}
          <footer>18+. Procentele sunt estimări, nu garanții. Scorurile live pot avea o mică întârziere. <Link href="/stiri">Știri</Link> · <Link href="/invata">Învață cifrele</Link> · <Link href="/rezumat">Rezumat</Link> · <Link href="/istoric">Istoric</Link> · <Link href="/acuratete">Acuratețe</Link> · <Link href="/confidentialitate">Confidențialitate</Link> · <Link href="/setari#contact">Contact</Link></footer>
        </main>
        <Nav />
      </body>
    </html>
  );
}
