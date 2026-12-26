"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/client";

const EMOJI = ["😀","😂","🤣","😎","🤔","😭","😡","🙏","👍","👎","👏","💪","🔥","⚽","🥅","🏆","💰","🍀","✅","❌"];
const STICKERS: Record<string, [string, string, string]> = {
  gol: ["⚽", "GOOOL!", "#0c5c3a"], verde: ["💰", "PE VERDE", "#1f9d55"], rosu: ["💔", "PE ROȘU", "#c0392b"],
  foc: ["🔥", "BILET DE FOC", "#d35400"], ultimul: ["🙏", "HAI, ULTIMUL!", "#2c5aa0"],
  ungol: ["🤦", "PENTRU UN GOL", "#6c4a9c"], var: ["📺", "VAR...", "#444c56"], noroc: ["🍀", "BAFTĂ!", "#2e7d32"],
};
const Sticker = ({ id }: { id: string }) => {
  const [icon, text, color] = STICKERS[id];
  return (
    <span style={{ display: "inline-block", textAlign: "center", background: color, color: "#fff", borderRadius: 16,
      padding: "8px 14px", marginTop: 4, fontWeight: 800 }}>
      <span style={{ display: "block", fontSize: 40 }}>{icon}</span>{text}
    </span>
  );
};

export default function Chat() {
  const [list, setList] = useState<any[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [nick, setNick] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [panel, setPanel] = useState<"" | "emoji" | "sticker">("");

  async function load() {
    const { data, error } = await sb.from("messages").select("*, profiles(nickname)")
      .order("created_at", { ascending: false }).limit(100);
    if (error) return setMsg(error.message);
    setList(data.reverse());
  }

  useEffect(() => {
    load();
    sb.auth.getSession().then(async ({ data }) => {
      const id = data.session?.user.id;
      if (!id) return;
      setUid(id);
      const p = await sb.from("profiles").select("nickname").eq("id", id).maybeSingle();
      setNick(p.data?.nickname ?? "");
      const a = await sb.from("admins").select("user_id").eq("user_id", id).maybeSingle();
      setAdmin(!!a.data);
    });
    const channel = sb.channel("chat")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => load())
      .subscribe();
    return () => { sb.removeChannel(channel); };
  }, []);

  useEffect(() => { window.scrollTo(0, document.body.scrollHeight); }, [list.length]);

  async function photo(file: File) {
    setMsg("Se încarcă...");
    try {
      // micșorează poza (scoate și datele ascunse, ex. locația)
      const img = await createImageBitmap(file);
      const k = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * k; c.height = img.height * k;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.8));
      const path = `${uid}/${Date.now()}.jpg`;
      const up = await sb.storage.from("chat").upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) return setMsg(up.error.message);
      const r = await sb.from("messages").insert({ body: text.trim() || "📷", image: path });
      if (r.error) { await sb.storage.from("chat").remove([path]); return setMsg(r.error.message); }
      setText(""); setMsg(""); load();
    } catch { setMsg("Nu am putut trimite poza."); }
  }

  async function sticker(id: string) {
    const r = await sb.from("messages").insert({ body: `[sticker:${id}]` });
    setMsg(r.error ? r.error.message : "");
    if (!r.error) { setPanel(""); load(); }
  }

  async function send() {
    const body = text.trim();
    if (!body) return;
    setMsg("");
    if (nick === "") {
      // cont fără poreclă: primul text trimis devine porecla
      const r = await sb.from("profiles").insert({ id: uid, nickname: body });
      if (r.error) return setMsg("Porecla trebuie să fie unică, de 3–20 caractere.");
      setNick(body); setText(""); return;
    }
    const r = await sb.from("messages").insert({ body });
    if (r.error) return setMsg(r.error.message);
    setText(""); load();
  }

  return (
    <>
      <h2>Chat</h2>
      <div className="box">
        {list.map((m) => (
          <div className="row" key={m.id}>
            <span className="teams" style={{ overflowWrap: "anywhere" }}>
              <small>{m.profiles?.nickname} · {new Date(m.created_at).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}</small>
              <br />{STICKERS[m.body.match(/^\[sticker:(\w+)\]$/)?.[1] ?? ""]
                ? <Sticker id={m.body.slice(9, -1)} /> : m.body}
              {m.image && <a href={sb.storage.from("chat").getPublicUrl(m.image).data.publicUrl} target="_blank">
                <img src={sb.storage.from("chat").getPublicUrl(m.image).data.publicUrl} alt="Poză din chat"
                  style={{ display: "block", maxWidth: "100%", maxHeight: 320, borderRadius: 8, marginTop: 4 }} /></a>}
            </span>
            {(admin || m.user_id === uid) &&
              <button onClick={async () => { if (m.image) await sb.storage.from("chat").remove([m.image]); await sb.from("messages").delete().eq("id", m.id); load(); }}>✕</button>}
          </div>
        ))}
        {!list.length && <div className="row">Niciun mesaj încă.</div>}
      </div>
      {uid ? (
        <div className="form" style={{ marginTop: 10 }}>
          <input value={text} maxLength={nick === "" ? 20 : 500}
            placeholder={nick === "" ? "Alege-ți o poreclă" : "Scrie un mesaj"}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
          <button onClick={send}>{nick === "" ? "Salvează porecla" : "Trimite"}</button>
          {nick && <div className="days">
            <button onClick={() => setPanel(panel === "emoji" ? "" : "emoji")}>😀 Emoji</button>
            <button onClick={() => setPanel(panel === "sticker" ? "" : "sticker")}>🏷️ Stickere</button>
          </div>}
          {panel === "emoji" && <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {EMOJI.map((e) => <button key={e} style={{ fontSize: 22, padding: "4px 8px" }}
              onClick={() => setText((t) => (t + e).slice(0, 500))}>{e}</button>)}
          </div>}
          {panel === "sticker" && <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {Object.keys(STICKERS).map((id) => <button key={id} onClick={() => sticker(id)}><Sticker id={id} /></button>)}
          </div>}
          {nick && <label>📷 Trimite poză <input type="file" accept="image/*"
            onChange={(e) => { const x = e.target.files?.[0]; if (x) photo(x); e.target.value = ""; }} /></label>}
        </div>
      ) : <p><Link href="/login"><b>Intră în cont ca să scrii</b></Link></p>}
      <p>{msg}</p>
    </>
  );
}
