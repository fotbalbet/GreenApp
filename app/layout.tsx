import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "GreenApp",
  description: "Statistici și procente la fotbal",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "GreenApp" },
};
export const viewport: Viewport = { themeColor: "#0c5c3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro">
      <body style={{ margin: 0, padding: 16, fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
