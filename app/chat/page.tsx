"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import Icon from "@/components/Icon";
import { sb } from "@/lib/client";
import { toJpeg } from "@/lib/image";
import { useUser } from "@/lib/useUser";

const EMOJI = ["😀","😂","🤣","😊","😍","😎","🤔","😏","😅","😭","😡","🤯","😱","🥳","🤦","🤷","🙏","👍","👎","👏","🤝","💪","👀","🔥",
  "⚽","🥅","🏆","🟨","🟥","🚩","📺","💰","💸","🍀","🍻","❤️","💔","💯","✅","❌"];
const STICKERS: Record<string, [string, string, string]> = {
  gol: ["⚽", "GOOOL!", "#0c5c3a"], verde: ["💰", "PE VERDE", "#187a43"], rosu: ["💔", "PE ROȘU", "#c0392b"],
  foc: ["🔥", "BILET DE FOC", "#b84a00"], ultimul: ["🙏", "HAI, ULTIMUL!", "#2c5aa0"],
  ungol: ["🤦", "PENTRU UN GOL", "#6c4a9c"], var: ["📺", "VAR...", "#444c56"], noroc: ["🍀", "BAFTĂ!", "#2e7d32"],
};
const Sticker = ({ id }: { id: string }) => {
  const [icon, text, color] = STICKERS[id];
  return <span className="sticker" style={{ background: color }}><span>{icon}</span>{text}</span>;
};
const stickerOf = (body: string) => {
  const id = body.match(/^\[sticker:(\w+)\]$/)?.[1] ?? "";
  return Object.hasOwn(STICKERS, id) ? id : null;
};
const onlyEmoji = (s: string) => /^(?:\p{Extended_Pictographic}|\uFE0F|\u200D|\s){1,8}$/u.test(s);
const time = (d: string) => new Date(d).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const day = (d: string | number) => {
  const k = (x: string | number) => new Date(x).toDateString();
  return k(d) === k(Date.now()) ? "Azi" : k(d) === k(Date.now() - 864e5) ? "Ieri"
    : new Date(d).toLocaleDateString("ro-RO", { day: "numeric", month: "long" });
};
const url = (path: string) => sb.storage.from("chat").getPublicUrl(path).data.publicUrl;

export default function Chat() {
  const user = useUser();
  const uid = user?.id;
  const [list, setList] = useState<any[] | null>(null);
  const [nick, setNick] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ blob: Blob; src: string } | null>(null);
  const [panel, setPanel] = useState<"" | "emoji" | "sticker">("");
  const [menu, setMenu] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [below, setBelow] = useState(false); // mesaje noi cât timp ești mai sus în chat
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const atEnd = useRef(true);
  const lastId = useRef(0);
  const lastTop = useRef(0);

  const toEnd = () => { if (box.current) box.current.scrollTop = box.current.scrollHeight; atEnd.current = true; setBelow(false); };

  async function load() {
    const { data, error } = await sb.from("messages").select("*, profiles(nickname, avatar)")
      .order("created_at", { ascending: false }).limit(100);
    if (error) return setMsg("Nu am putut încărca mesajele.");
    setList(data.reverse());
  }

  useEffect(() => {
    load();
    const channel = sb.channel("chat")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => load()).subscribe();
    const back = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", back);
    // înălțimea rămasă când se deschide tastatura (iPhone)
    const vv = window.visualViewport, root = document.documentElement;
    let full = 0, width = 0;
    const fit = () => {
      if (vv!.width !== width) { width = vv!.width; full = 0; } // ecran rotit
      full = Math.max(full, vv!.height);
      // cu tastatura deschisă meniul de jos dispare, iar bara de scris stă lipită de tastatură
      root.classList.toggle("typing", full - vv!.height > 120);
      root.style.setProperty("--vvh", `${vv!.height}px`);
      window.scrollTo(0, 0);
      if (atEnd.current) toEnd();
    };
    if (vv) { fit(); vv.addEventListener("resize", fit); }
    return () => {
      sb.removeChannel(channel);
      document.removeEventListener("visibilitychange", back);
      vv?.removeEventListener("resize", fit);
      root.style.removeProperty("--vvh");
      root.classList.remove("typing");
    };
  }, []);

  useEffect(() => {
    setNick(null); setAdmin(false);
    if (!uid) return;
    sb.from("profiles").select("nickname").eq("id", uid).maybeSingle().then(({ data, error }) => { if (!error) setNick(data?.nickname ?? ""); });
    sb.from("admins").select("user_id").eq("user_id", uid).maybeSingle().then(({ data }) => setAdmin(!!data));
  }, [uid]);

  useLayoutEffect(() => {
    const last = list?.[list.length - 1];
    if (!last) return;
    const fresh = last.id > lastId.current, first = lastId.current === 0;
    lastId.current = Math.max(lastId.current, last.id);
    if (atEnd.current || (fresh && last.user_id === uid)) toEnd();
    else if (fresh && !first) setBelow(true);
  }, [list]);
  // orice schimbă înălțimea (cont încărcat, emoji, poză) ține chatul la ultimul mesaj
  useLayoutEffect(() => { if (atEnd.current) toEnd(); });
  useLayoutEffect(() => {
    const t = input.current;
    if (t) { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 2, 120) + "px"; }
  }, [text]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.src); }, [photo]);

  async function choose(file: File) {
    setMsg("");
    try {
      const blob = await toJpeg(file, 1200);
      setPhoto({ blob, src: URL.createObjectURL(blob) }); setPanel("");
    } catch { setMsg("Nu am putut citi poza. Încearcă una JPG sau PNG."); }
  }

  async function post(row: { body: string; image?: string }) {
    const { error } = await sb.from("messages").insert(row);
    if (error) { setMsg(error.message); return false; }
    atEnd.current = true;
    await load();
    return true;
  }
  async function send(sticker?: string) {
    if (busy) return;
    const body = text.trim();
    if (!sticker && !body && !photo) return;
    setBusy(true); setMsg("");
    if (nick === "") {
      // cont fără poreclă: primul text trimis devine porecla
      const { error } = await sb.from("profiles").insert({ id: uid, nickname: body });
      if (error) setMsg("Porecla trebuie să fie unică, de 3–20 caractere."); else { setNick(body); setText(""); }
    } else if (sticker) {
      if (await post({ body: `[sticker:${sticker}]` })) setPanel("");
    } else if (photo) {
      const path = `${uid}/${Date.now()}.jpg`;
      const up = await sb.storage.from("chat").upload(path, photo.blob, { contentType: "image/jpeg" });
      if (up.error) setMsg("Nu am putut trimite poza.");
      else if (await post({ body: body || "📷", image: path })) { setText(""); setPhoto(null); }
      else await sb.storage.from("chat").remove([path]);
    } else if (await post({ body })) setText("");
    setBusy(false);
  }
  async function remove(m: any) {
    setMenu(0);
    if (!confirm("Ștergi mesajul?")) return;
    const { error } = await sb.from("messages").delete().eq("id", m.id);
    if (error) return setMsg("Nu am putut șterge mesajul.");
    if (m.image) await sb.storage.from("chat").remove([m.image]);
    load();
  }
  // tastatura rămâne deschisă când apeși pe butoane
  const keep = { onMouseDown: (e: React.MouseEvent) => e.preventDefault() };

  return (
    <div className="chat">
      <div className="msgs" ref={box} onClick={() => menu && setMenu(0)} onScroll={(e) => {
        const b = e.currentTarget;
        // doar o derulare în sus te scoate de la capăt, nu și o poză care tocmai s-a încărcat
        if (b.scrollHeight - b.scrollTop - b.clientHeight < 80) atEnd.current = true;
        else if (b.scrollTop < lastTop.current) atEnd.current = false;
        lastTop.current = b.scrollTop;
        if (atEnd.current && below) setBelow(false);
      }}>
        {!list && <p className="empty">Se încarcă...</p>}
        {list && !list.length && <p className="empty">Niciun mesaj încă. Scrie tu primul.</p>}
        {list?.map((m, i) => {
          const prev = list[i - 1], mine = m.user_id === uid, stick = stickerOf(m.body);
          const newDay = !prev || day(prev.created_at) !== day(m.created_at);
          const head = newDay || prev.user_id !== m.user_id || Date.parse(m.created_at) - Date.parse(prev.created_at) > 5 * 6e4;
          const caption = m.image && m.body === "📷" ? "" : m.body;
          const bare = stick || (!m.image && onlyEmoji(m.body));
          return (
            <div key={m.id}>
              {newDay && <div className="day"><span>{day(m.created_at)}</span></div>}
              <div className={`msg${mine ? " mine" : ""}${head ? " head" : ""}`}>
                {!mine && <span className="who">{head && <Avatar id={m.user_id} name={m.profiles?.nickname} path={m.profiles?.avatar} />}</span>}
                <div className="col">
                  {!mine && head && <small className="name">{m.profiles?.nickname ?? "Utilizator"}</small>}
                  <div className={`bubble${bare ? " bare" : ""}`}>
                    {m.image && <a href={url(m.image)} target="_blank" rel="noreferrer">
                      <img src={url(m.image)} alt="Poză din chat" onLoad={() => atEnd.current && toEnd()} /></a>}
                    {stick ? <Sticker id={stick} /> : caption && <span className={bare ? "big" : undefined}>{caption}</span>}
                    <time dateTime={m.created_at}>{time(m.created_at)}</time>
                  </div>
                </div>
                {(admin || mine) && <span className="more">
                  <button aria-label="Opțiuni mesaj" aria-expanded={menu === m.id}
                    onClick={(e) => { e.stopPropagation(); setMenu(menu === m.id ? 0 : m.id); }}>⋯</button>
                  {menu === m.id && <button className="del" onClick={(e) => { e.stopPropagation(); remove(m); }}>Șterge</button>}
                </span>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="composer">
        {below && <button className="below" onClick={toEnd}><Icon name="down" size={16} /> Mesaje noi</button>}
        {msg && <p role="alert">{msg}</p>}
        {user === null && <Link className="btn main" href="/login">Intră în cont ca să scrii</Link>}
        {uid && nick !== null && <>
          {panel && <div className="panel">
            <div className="tabs">
              <button {...keep} aria-pressed={panel === "emoji"} onClick={() => setPanel("emoji")}>Emoji</button>
              <button {...keep} aria-pressed={panel === "sticker"} onClick={() => setPanel("sticker")}>Stickere</button>
            </div>
            {panel === "emoji"
              ? <div className="emojis">{EMOJI.map((e) => <button key={e} {...keep} onClick={() => setText((t) => (t + e).slice(0, 500))}>{e}</button>)}</div>
              : <div className="stickers">{Object.keys(STICKERS).map((id) =>
                <button key={id} {...keep} disabled={busy} onClick={() => send(id)}><Sticker id={id} /></button>)}</div>}
          </div>}
          {photo && <div className="preview"><img src={photo.src} alt="Poza aleasă" />
            <button onClick={() => setPhoto(null)} aria-label="Renunță la poză">✕</button></div>}
          <div className="bar">
            {nick && <>
              <button {...keep} aria-label="Emoji și stickere" aria-expanded={!!panel} className={panel ? "on" : undefined}
                onClick={() => setPanel(panel ? "" : "emoji")}><Icon name="smile" /></button>
              <label className="btn" aria-label="Trimite o poză" title="Trimite o poză"><Icon name="photo" />
                <input type="file" accept="image/*" className="hide"
                  onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) choose(x); }} /></label>
            </>}
            <textarea ref={input} rows={1} value={text} maxLength={nick ? 500 : 20} enterKeyHint="send"
              aria-label={nick ? "Mesaj" : "Poreclă"}
              placeholder={!nick ? "Alege-ți o poreclă" : photo ? "Adaugă un text (opțional)" : "Scrie un mesaj"}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <button {...keep} className="send" aria-label={nick ? "Trimite" : "Salvează porecla"}
              disabled={busy || (!text.trim() && !photo)} onClick={() => send()}><Icon name="send" /></button>
          </div>
        </>}
      </div>
    </div>
  );
}
