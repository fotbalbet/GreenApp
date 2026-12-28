"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/client";
import { toJpeg } from "@/lib/image";
import { useUser } from "@/lib/useUser";

// Formularul de știri, vizibil doar pentru admin. Cu item = modifică știrea, fără = știre nouă.
export default function NewsForm({ item }: { item?: { id: number; title: string; body: string } }) {
  const user = useUser(), router = useRouter();
  const [admin, setAdmin] = useState(false);
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [notify, setNotify] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setAdmin(false);
    if (user) sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle().then(({ data }) => setAdmin(!!data));
  }, [user]);
  if (!admin) return null;

  async function call(method: string, query = "", data?: FormData) {
    setBusy(true); setMsg("");
    try {
      const s = (await sb.auth.getSession()).data.session;
      const r = await fetch("/api/stiri" + query, { method, body: data, headers: { authorization: `Bearer ${s?.access_token}` } });
      const j = await r.json();
      if (r.ok) return j;
      setMsg(j.error);
    } catch { setMsg("Nu a mers. Verifică internetul și încearcă din nou."); }
    finally { setBusy(false); }
  }
  async function pick(file?: File) {
    if (!file) return;
    try { const blob = await toJpeg(file, 1350); setPhoto({ blob, url: URL.createObjectURL(blob) }); setMsg(""); }
    catch { setMsg("Nu am putut deschide poza. Alege alta."); }
  }
  async function save() {
    const f = new FormData();
    f.set("title", title); f.set("body", body);
    if (item) f.set("id", String(item.id));
    if (photo) f.set("photo", photo.blob, "poza.jpg");
    if (notify) f.set("notify", "1");
    const j = await call("POST", "", f);
    if (!j) return;
    if (item) { setPhoto(null); setMsg("Salvat."); router.refresh(); }
    else router.push(`/stiri/${j.id}`);
  }
  async function remove() {
    if (!confirm("Ștergi știrea? Nu se mai poate recupera.")) return;
    if (await call("DELETE", `?id=${item!.id}`)) { router.push("/stiri"); router.refresh(); }
  }

  return (
    <details className="fold edit">
      <summary><b>{item ? "Modifică știrea" : "+ Adaugă o știre"}</b></summary>
      <div className="form">
        <input aria-label="Titlu" placeholder="Titlu" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea aria-label="Text" placeholder="Textul știrii" rows={6} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} />
        {photo && <img className="shot" src={photo.url} alt="Poza aleasă" />}
        <label className="btn" style={{ position: "relative", textAlign: "center" }}>{photo || item ? "Schimbă poza" : "Alege o poză"}
          <input className="hide" type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {!item && <label className="switch line" style={{ alignItems: "center", justifyContent: "space-between" }}>
          <span>Trimite și notificare</span>
          <input type="checkbox" role="switch" style={{ flex: "none" }} checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        </label>}
        <button className="main" disabled={busy || !title.trim() || !body.trim()} onClick={save}>
          {busy ? "Se salvează…" : item ? "Salvează" : "Publică"}</button>
        {item && <button className="danger" style={{ margin: 0 }} disabled={busy} onClick={remove}>Șterge știrea</button>}
        {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
      </div>
    </details>
  );
}
