import Link from "next/link";
import Account from "@/components/Account";
import Notify from "@/components/Notify";
import { EMAIL, WHATSAPP } from "@/lib/contact";

export const metadata = { title: "Setări · GreenApp" };

export default function Settings() {
  return (
    <>
      <h1 className="title">Setări</h1>
      <h2>Cont</h2>
      <Account />
      <h2>Notificări</h2>
      <Notify />
      <h2>Ajutor</h2>
      <div className="box"><Link className="row" href="/invata">Învață cifrele<span>›</span></Link></div>
      <h2 id="contact">Contact</h2>
      <div className="box">
        <a className="row" href={`mailto:${EMAIL}`}><span>Email</span><b>{EMAIL}</b></a>
        {WHATSAPP && <a className="row" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer"><span>WhatsApp</span><b>+{WHATSAPP}</b></a>}
        <Link className="row" href="/confidentialitate">Confidențialitate<span>›</span></Link>
      </div>
    </>
  );
}
