import type { Metadata } from "next";
import Link from "next/link";
import Mark from "@/components/Mark";
import { EMAIL } from "@/lib/contact";

const title = "GreenApp: vezi cum stau echipele înainte de meci";
const description = "Statistici de fotbal din peste 50 de competiții: procente, formă, clasamente, scoruri live și notificări.";
export const metadata: Metadata = {
  title, description,
  metadataBase: new URL("https://greenapp-ten.vercel.app"),
  alternates: { canonical: "/prezentare" },
  openGraph: { title, description, url: "/prezentare", siteName: "GreenApp", locale: "ro_RO", type: "website",
    images: [{ url: "/prezentare/share.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title, description, images: ["/prezentare/share.png"] },
};

const PARTS = [
  { img: "procente", h: 871, title: "Procente la fiecare meci",
    text: "Estimări pentru goluri, cornere și cartonașe, calculate din meciurile jucate de cele două echipe.",
    alt: "Ecran cu procente estimate pentru goluri, cornere și cartonașe" },
  { img: "clasament", h: 1029, title: "Forma și clasamentul",
    text: "Ultimele cinci rezultate și locul fiecărei echipe, chiar în pagina meciului.",
    alt: "Ecran cu forma echipelor și clasamentul" },
  { img: "live", h: 894, title: "Scoruri live și notificări",
    text: "Urmărești scorul în direct și alegi când ești anunțat: start, gol, pauză sau final.",
    alt: "Ecran cu scor live și o notificare de gol" },
  { img: "chat", h: 819, title: "Chat cu ceilalți",
    text: "Vorbești despre meci cu ceilalți utilizatori, cu poze și stickere.",
    alt: "Ecran cu o conversație în chat" },
];

export default function Presentation() {
  return (
    <div className="land">
      <section className="hero">
        <Mark size={132} />
        <h1>Vezi cum stau echipele <em>înainte de meci</em></h1>
        <p>Statistici de fotbal din peste 50 de competiții, simplu, pe telefon.</p>
        <Link className="btn main" href="/">Deschide aplicația</Link>
      </section>

      {PARTS.map((x) => (
        <section className="part" key={x.img}>
          <div><h2>{x.title}</h2><p>{x.text}</p></div>
          <img src={`/prezentare/${x.img}.webp`} width={700} height={x.h} alt={x.alt} loading="lazy" />
        </section>
      ))}

      <section className="say">
        <h2>70% înseamnă <em>7 din 10</em></h2>
        <p>Din 10 meciuri asemănătoare, cam 3 ies altfel. Procentele sunt estimări, nu garanții. Pagina <Link href="/acuratete"><u>Acuratețe</u></Link> arată cât de aproape au fost de realitate.</p>
      </section>

      <section className="say">
        <h2>Nu lucrăm cu <em>case de pariuri</em></h2>
        <p>Nu câștigăm nimic dacă pariezi sau dacă pierzi. De aceea nu vezi la noi reclame la pariuri, linkuri către agenții sau cote. Doar cifre, ca să știi mai bine la ce te uiți.</p>
      </section>

      <section className="say">
        <h2>Pune-o pe ecranul telefonului</h2>
        <p><b>iPhone:</b> deschide aplicația în Safari, apasă Distribuie, apoi „Adaugă la ecranul principal”.</p>
        <p><b>Android:</b> deschide-o în Chrome, apasă meniul ⋮, apoi „Adaugă pe ecranul de pornire”.</p>
        <Link className="btn main" href="/">Deschide aplicația</Link>
      </section>

      <p className="fine">Pentru persoane de peste 18 ani. GreenApp este un site de statistici: nu primește pariuri și nu încasează bani.
        Aplicația are și instrumente pentru evidența personală a biletelor. Echipele și cifrele din imagini sunt un exemplu.<br />
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a> · <Link href="/confidentialitate">Confidențialitate</Link></p>
    </div>
  );
}
