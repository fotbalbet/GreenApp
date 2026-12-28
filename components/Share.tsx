"use client";
import { useState } from "react";

export default function Share({ title }: { title: string }) {
  const [msg, setMsg] = useState("Distribuie");
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); setMsg("Link copiat"); }
    } catch {} // a închis fereastra de distribuire
  }
  return <button className="main" onClick={share}>{msg}</button>;
}
