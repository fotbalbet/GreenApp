"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { disablePush } from "@/components/Notify";
import { sb } from "@/lib/client";
import { toJpeg } from "@/lib/image";
import { useUser } from "@/lib/useUser";

const ro = (e: { message: string; code?: string }) => {
  if (e.code === "23505") return "Porecla e deja folosită.";
  const m = e.message.toLowerCase();
  if (m.includes("invalid login")) return "Email sau parolă greșită.";
  if (m.includes("already registered")) return "Există deja un cont cu acest email.";
  if (m.includes("not confirmed")) return "Confirmă întâi emailul primit la înregistrare.";
  if (m.includes("should be different")) return "Parola nouă trebuie să fie diferită de cea veche.";
  if (m.includes("password")) return "Parola nu e acceptată. Alege una mai lungă, de minimum 6 caractere.";
  if (m.includes("rate limit")) return "Prea multe încercări. Așteaptă puțin.";
  return e.message;
};
const okNick = (n: string) => n.length >= 3 && n.length <= 20;

export default function Account() {
  const user = useUser();
  if (user === undefined) return <p>Se încarcă...</p>;
  return user ? <Profile key={user.id} user={user} /> : <Login />;
}

function Login() {
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ email: "", password: "", nick: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    const nickname = f.nick.trim(), email = f.email.trim();
    setMsg("");
    if (signup && !okNick(nickname)) return setMsg("Porecla trebuie să aibă 3–20 de caractere.");
    setBusy(true);
    const { data, error } = signup
      ? await sb.auth.signUp({ email, password: f.password })
      : await sb.auth.signInWithPassword({ email, password: f.password });
    setBusy(false);
    if (error) return setMsg(ro(error));
    if (!data.session) return setMsg("Verifică emailul ca să confirmi contul, apoi conectează-te.");
    // dacă porecla e luată, profilul de mai jos o cere din nou
    if (signup) await sb.from("profiles").insert({ id: data.session.user.id, nickname });
  }
  const tab = (name: string, v: boolean) =>
    <button type="button" aria-pressed={signup === v} onClick={() => { setSignup(v); setMsg(""); }}>{name}</button>;

  return (
    <form className="form card" onSubmit={go}>
      <div className="tabs">{tab("Conectare", false)}{tab("Înregistrare", true)}</div>
      {signup && <label>Poreclă<input value={f.nick} maxLength={20} autoComplete="nickname" required
        onChange={(e) => setF({ ...f, nick: e.target.value })} /></label>}
      <label>Email<input type="email" value={f.email} autoComplete="email" required
        onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label>Parolă<input type="password" value={f.password} minLength={6} required
        autoComplete={signup ? "new-password" : "current-password"} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
      <button className="main" disabled={busy}>{signup ? "Creează cont" : "Intră în cont"}</button>
      {msg && <p role="alert">{msg}</p>}
      {signup && <small>Prin crearea contului confirmi că ai peste 18 ani. <Link href="/confidentialitate"><u>Confidențialitate</u></Link></small>}
    </form>
  );
}

function Profile({ user }: { user: { id: string; email: string } }) {
  const [p, setP] = useState<{ nickname: string; avatar: string | null } | null>(null);
  const [nick, setNick] = useState("");
  const [pass, setPass] = useState({ old: "", next: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [open, setOpen] = useState(false);

  async function load(first = false) {
    const { data, error } = await sb.from("profiles").select("nickname, avatar").eq("id", user.id).maybeSingle();
    if (error) return setMsg(error.message);
    setP(data ?? { nickname: "", avatar: null });
    setNick(data?.nickname ?? "");
    if (first && !data) { setOpen(true); setMsg("Alege-ți o poreclă ca să poți scrie în chat."); }
  }
  useEffect(() => {
    // la înregistrare profilul se scrie imediat după conectare
    const t = setTimeout(() => load(true), 600);
    sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle().then(({ data }) => setAdmin(!!data));
    return () => clearTimeout(t);
  }, []);

  async function run(job: () => Promise<string>) {
    setBusy(true); setMsg("");
    try { setMsg(await job()); } catch (e: any) { setMsg(ro(e)); }
    setBusy(false);
  }
  const saveNick = () => run(async () => {
    const nickname = nick.trim();
    if (!okNick(nickname)) return "Porecla trebuie să aibă 3–20 de caractere.";
    const { error } = await sb.from("profiles").upsert({ id: user.id, nickname });
    if (error) throw error;
    await load();
    return "Porecla a fost salvată.";
  });
  const saveAvatar = (file: File | null) => run(async () => {
    if (!p?.nickname) return "Salvează întâi o poreclă.";
    const store = sb.storage.from("chat"), old = p.avatar;
    let path: string | null = null;
    if (file) {
      let blob: Blob;
      try { blob = await toJpeg(file, 256, true); } catch { return "Nu am putut citi poza. Încearcă una JPG sau PNG."; }
      path = `${user.id}/avatar-${Date.now()}.jpg`;
      const up = await store.upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
    }
    const { error } = await sb.from("profiles").update({ avatar: path }).eq("id", user.id);
    if (error) { if (path) await store.remove([path]); throw error; }
    if (old) await store.remove([old]);
    await load();
    return path ? "Poza a fost schimbată." : "Poza a fost scoasă.";
  });
  const savePass = () => run(async () => {
    if (pass.next.length < 6) return "Parola nouă trebuie să aibă minimum 6 caractere.";
    const check = await sb.auth.signInWithPassword({ email: user.email, password: pass.old });
    if (check.error) return check.error.message.toLowerCase().includes("invalid login") ? "Parola actuală e greșită." : ro(check.error);
    const { error } = await sb.auth.updateUser({ password: pass.next });
    if (error) throw error;
    setPass({ old: "", next: "" });
    return "Parola a fost schimbată.";
  });
  async function logout() {
    setBusy(true);
    await disablePush().catch(() => {});
    await sb.auth.signOut({ scope: "local" });
  }
  const remove = () => {
    if (!confirm("Ștergi definitiv contul, biletele și mesajele? Nu se mai pot recupera.")) return;
    run(async () => {
      const { data } = await sb.auth.getSession();
      const r = await fetch("/api/delete-account", { method: "POST", headers: { authorization: `Bearer ${data.session?.access_token}` } });
      if (!r.ok) return "Nu am putut șterge contul.";
      await sb.auth.signOut({ scope: "local" });
      return "";
    });
  };

  if (!p) return <p>{msg || "Se încarcă..."}</p>;
  return (
    <>
      <div className="box">
        <div className="row" style={{ justifyContent: "flex-start" }}>
          <Avatar id={user.id} name={p.nickname} path={p.avatar} size={52} />
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><b>{p.nickname || "Fără poreclă"}</b><br /><small>{user.email}</small></span>
        </div>
        {msg && <p className="note" role="status">{msg}</p>}
        <details className="edit" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
          <summary>Editează profilul</summary>
          <div className="form">
            <h3>Poză de profil</h3>
            <div className="line">
              <label className="btn">{p.avatar ? "Schimbă poza" : "Adaugă poză"}
                <input type="file" accept="image/*" hidden disabled={busy}
                  onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) saveAvatar(x); }} /></label>
              {p.avatar && <button disabled={busy} onClick={() => saveAvatar(null)}>Scoate poza</button>}
            </div>
            <h3>Poreclă</h3>
            <div className="line">
              <input aria-label="Poreclă" value={nick} maxLength={20} onChange={(e) => setNick(e.target.value)} />
              <button disabled={busy || nick.trim() === p.nickname} onClick={saveNick}>Salvează</button>
            </div>
            <h3>Parolă</h3>
            <input type="password" placeholder="Parola actuală" aria-label="Parola actuală" autoComplete="current-password" value={pass.old}
              onChange={(e) => setPass({ ...pass, old: e.target.value })} />
            <input type="password" placeholder="Parola nouă" aria-label="Parola nouă" autoComplete="new-password" value={pass.next}
              onChange={(e) => setPass({ ...pass, next: e.target.value })} />
            <button disabled={busy || !pass.old || !pass.next} onClick={savePass}>Schimbă parola</button>
            <button className="danger" disabled={busy} onClick={remove}>Șterge contul</button>
          </div>
        </details>
        {admin && <Link className="row" href="/admin">Panou administrator<span>›</span></Link>}
        <button className="row plain" disabled={busy} onClick={logout}>Deconectare</button>
      </div>
    </>
  );
}
