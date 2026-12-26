"use client";
import { useState } from "react";
import { sb } from "@/lib/client";

export default function Notify() {
  const [msg, setMsg] = useState("");
  async function enable() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return setMsg("Pe iPhone: adaugă întâi site-ul pe ecranul principal și deschide-l de acolo.");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setMsg("Notificările nu sunt permise.");
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      });
      const { data } = await sb.auth.getSession();
      const r = await fetch("/api/push", {
        method: "POST", body: JSON.stringify(sub),
        headers: { authorization: `Bearer ${data.session?.access_token}` },
      });
      setMsg(r.ok ? "Notificări activate." : "Nu am putut activa notificările.");
    } catch { setMsg("Nu am putut activa notificările."); }
  }
  return (
    <p>
      <button onClick={enable}>🔔 Activează notificările</button> {msg}<br />
      <a href="/admin"><small>Panou administrator</small></a>
    </p>
  );
}
