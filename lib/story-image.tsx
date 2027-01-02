import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Story } from "@/lib/story";

const font = (name: string) => readFile(join(process.cwd(), "lib/fonts", name));
const COLOR = { V: "#25E06B", E: "#33463b", "Î": "#c93c3c" };
// Poza știrii: 1080 x 1350, bună și pentru Instagram, Facebook și TikTok. Fără sigle de club.
export async function storyImage(s: Story): Promise<ArrayBuffer> {
  const [title, text, bold] = await Promise.all([font("titlu.ttf"), font("text.ttf"), font("text-gros.ttf")]);
  const name = s.title.replace("la rând", "la\u00a0rând").replace(/(\d+) (de )?(\S+)/, (_, n, de, x) => `${n}\u00a0${de ? "de\u00a0" : ""}${x}`); // numărul rămâne lângă cuvântul lui
  const colon = name.indexOf(": "), head = colon > 0 ? [name.slice(0, colon + 1), name.slice(colon + 2)] : [name];
  const size = s.title.length > 48 ? 88 : s.title.length > 34 ? 100 : 114;
  const many = s.games.length > 10, per = s.games.length > 8 ? 5 : 4, w = (936 - (per - 1) * 14) / per, h = many ? 150 : s.games.length > 5 ? 196 : 260;
  // golurile contează la seriile de goluri: acolo toate căsuțele sunt verzi
  const goals = ["over", "both", "scores", "clean"].includes(s.kind);
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0A0F0C", color: "#f1f6f3", padding: "64px 72px", fontFamily: "text" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: "titlu", fontSize: 46 }}>
        <svg width="60" height="60" viewBox="7 7 86 86"><defs><clipPath id="b"><circle cx="50" cy="50" r="42" /></clipPath></defs><g clipPath="url(#b)">
          <rect x="8" y="66" width="18" height="34" fill="#fff" /><rect x="30" y="50" width="18" height="50" fill="#fff" /><rect x="52" y="32" width="18" height="68" fill="#fff" /><rect x="74" y="8" width="18" height="92" fill="#25E06B" /></g></svg>
        GreenApp
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 44, fontFamily: "titlu", fontSize: size, lineHeight: 1.03, letterSpacing: "-0.02em" }}>
        {head.map((x, i) => <div key={i} style={{ display: "flex", color: i === head.length - 1 && i > 0 ? "#25E06B" : "#f1f6f3" }}>{x}</div>)}
      </div>
      <div style={{ display: "flex", marginTop: 24, fontSize: 36, color: "#b9c7bf" }}>{`${s.league} · ${s.n > s.games.length ? `ultimele ${s.games.length} din ${s.n}` : "meci cu meci"}`}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 30 }}>
        {s.games.map((g, i) => (
          <div key={i} style={{ width: w, height: h, borderRadius: 24, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            background: goals ? "#25E06B" : COLOR[g.r], color: goals || g.r === "V" ? "#06140b" : "#fff" }}>
            <div style={{ display: "flex", fontFamily: "titlu", fontSize: h > 150 ? 72 : 60, lineHeight: 1 }}>{g.score}</div>
            <div style={{ display: "flex", fontSize: 26, marginTop: 8 }}>{g.date}</div>
          </div>))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", background: "#151d18", borderRadius: 32, padding: "30px 40px" }}>
        <div style={{ display: "flex", fontFamily: "gros", fontSize: s.match.length > 34 ? 36 : 44 }}>{s.match}</div>
        <div style={{ display: "flex", marginTop: 8, fontSize: 32, color: "#b9c7bf" }}>{`${s.when} · în scoruri, golurile echipei sunt primele`}</div>
      </div>
    </div>,
    { width: 1080, height: 1350, fonts: [{ name: "titlu", data: title }, { name: "text", data: text }, { name: "gros", data: bold }] });
  return r.arrayBuffer();
}
