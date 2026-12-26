"use client";
import { useState } from "react";
import { sb } from "@/lib/client";

export default function Admin() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  async function send() {
    if (!confirm("Trimiți notificarea tuturor abonaților?")) return;
    const { data } = await sb.auth.getSession();
    const r = await fetch("/api/admin", {
      method: "POST", body: JSON.stringify({ title, body }),
      headers: { authorization: `Bearer ${data.session?.access_token}` },
    });
    const j = await r.json();
    setMsg(r.ok ? `Trimisă pe ${j.sent} dispozitive.` : j.error);
  }
  return (
    <div className="form">
      <h2>Trimite notificare</h2>
      <input placeholder="Titlu" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />
      <input placeholder="Mesaj" maxLength={180} value={body} onChange={(e) => setBody(e.target.value)} />
      <button onClick={send}>Trimite</button>
      <p>{msg}</p>
    </div>
  );
}
