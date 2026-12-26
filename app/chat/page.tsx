"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/client";

export default function Chat() {
  const [list, setList] = useState<any[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [nick, setNick] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");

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
              <br />{m.body}
            </span>
            {(admin || m.user_id === uid) &&
              <button onClick={async () => { await sb.from("messages").delete().eq("id", m.id); load(); }}>✕</button>}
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
        </div>
      ) : <p><Link href="/login"><b>Intră în cont ca să scrii</b></Link></p>}
      <p>{msg}</p>
    </>
  );
}
