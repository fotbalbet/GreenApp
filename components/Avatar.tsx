import { sb } from "@/lib/client";

const COLORS = ["#0c5c3a", "#2c5aa0", "#8a3ffc", "#b4481e", "#0f766e", "#a3265c", "#5b6e1f", "#444c9c"];

export default function Avatar({ id, name, path, size = 34 }: { id: string; name?: string; path?: string | null; size?: number }) {
  const box = { width: size, height: size, borderRadius: "50%", flex: "none" } as const;
  if (path) return <img src={sb.storage.from("chat").getPublicUrl(path).data.publicUrl} alt="" style={{ ...box, objectFit: "cover" }} />;
  const color = COLORS[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length];
  return <span aria-hidden="true" style={{ ...box, display: "grid", placeItems: "center", background: color, color: "#fff",
    fontWeight: 700, fontSize: size * 0.44 }}>{(name || "?")[0].toUpperCase()}</span>;
}
