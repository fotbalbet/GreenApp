"use client";
import { useEffect, useState } from "react";
import Notify from "@/components/Notify";
import { sb } from "@/lib/client";

export default function Login() {
  const [user, setUser] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => { sb.auth.getSession().then(({ data }) => setUser(data.session?.user.email ?? null)); }, []);

  async function go(signup: boolean) {
    setMsg("");
    if (signup && (nickname.trim().length < 3 || nickname.trim().length > 20))
      return setMsg("Porecla trebuie să aibă 3–20 de caractere.");
    const { data, error } = signup
      ? await sb.auth.signUp({ email, password })
      : await sb.auth.signInWithPassword({ email, password });
    if (error) return setMsg(error.message);
    if (!data.session) return setMsg("Verifică emailul ca să confirmi contul.");
    if (signup) {
      const r = await sb.from("profiles").insert({ id: data.session.user.id, nickname: nickname.trim() });
      if (r.error) setMsg("Porecla e deja folosită.");
    }
    setUser(email);
  }

  if (user) return (
    <>
      <p>Ești conectat ca {user}.</p>
      <p><a href="/bilete"><b>Vezi biletele</b></a></p>
      <Notify />
      <button onClick={async () => { await sb.auth.signOut(); setUser(null); }}>Deconectare</button>
      <p><button onClick={async () => {
        if (msg !== "confirm") return setMsg("confirm");
        const { data } = await sb.auth.getSession();
        const r = await fetch("/api/delete-account", {
          method: "POST", headers: { authorization: `Bearer ${data.session?.access_token}` },
        });
        if (!r.ok) return setMsg("Nu am putut șterge contul.");
        await sb.auth.signOut({ scope: "local" });
        setMsg(""); setUser(null);
      }}>{msg === "confirm" ? "Apasă din nou: ștergere definitivă" : "Șterge contul"}</button></p>
      {msg !== "confirm" && <p>{msg}</p>}
    </>
  );
  return (
    <div className="form">
      <h2>Cont</h2>
      <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="Parolă (minim 6 caractere)" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button onClick={() => go(false)}>Intră în cont</button>
      <input placeholder="Poreclă (doar la cont nou)" value={nickname} onChange={(e) => setNickname(e.target.value)} />
      <button onClick={() => go(true)}>Creează cont</button>
      <p>{msg}</p>
      <p><small>Prin crearea contului confirmi că ai peste 18 ani. <a href="/confidentialitate">Confidențialitate</a></small></p>
    </div>
  );
}
