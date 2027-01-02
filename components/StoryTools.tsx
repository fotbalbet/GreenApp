"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/client";
import { useDrafts } from "@/lib/drafts";

// Doar adminul: poza și textul pentru rețele, iar la știrea automată și butonul de schimbat
export default function StoryTools({ id, title, body, image, auto }: { id: number; title: string; body: string; image: string | null; auto: boolean }) {
  const { admin } = useDrafts(), router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (!admin) return null;
  async function photo() {
    try {
      const blob = await (await fetch(image!)).blob(), file = new File([blob], `GreenApp-stire-${id}.${blob.type === "image/png" ? "png" : "jpg"}`, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    } catch (e) { if ((e as Error).name !== "AbortError") setMsg("Nu am putut lua poza. Ține apăsat pe ea ca să o salvezi."); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(`${title}\n\n${body}\n\n#fotbal #statistici #greenapp`); setMsg("Text copiat."); }
    catch { setMsg("Nu am putut copia."); }
  }
  async function other() {
    if (!confirm("Pui altă știre în locul acesteia? Notificarea nu se mai trimite o dată.")) return;
    setBusy(true); setMsg("Se caută altă serie…");
    try {
      const s = (await sb.auth.getSession()).data.session;
      const r = await fetch(`/api/stirea?id=${id}`, { method: "POST", headers: { authorization: `Bearer ${s?.access_token}` } }), j = await r.json();
      setMsg(r.ok ? "Gata, am schimbat-o." : j.error);
      if (r.ok) router.refresh();
    } catch { setMsg("Nu a mers. Încearcă din nou."); }
    setBusy(false);
  }
  return (
    <div className="card form" style={{ marginTop: 12 }}>
      <small className="hint" style={{ margin: 0 }}>Doar pentru tine</small>
      <div className="line">
        {image && <button style={{ flex: 1 }} onClick={photo}>Salvează poza</button>}
        <button style={{ flex: 1 }} onClick={copy}>Copiază textul</button>
      </div>
      {auto && <button disabled={busy} onClick={other}>↻ Altă știre</button>}
      {msg && <span role="status">{msg}</span>}
    </div>
  );
}
