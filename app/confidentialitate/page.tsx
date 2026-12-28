import { EMAIL as CONTACT } from "@/lib/contact";

export default function Privacy() {
  return (
    <>
      <h2>Politica de confidențialitate</h2>
      <p>GreenApp este un site de statistici la fotbal. Nu primește pariuri și nu încasează bani.</p>
      <h2>Ce date păstrăm</h2>
      <p>Dacă îți faci cont: emailul, parola (păstrată criptat), porecla, poza de profil,
        biletele salvate, banca (sume adăugate și retrase) și regulile ei (miză, limită, pauză), favoritele, scorurile și grupurile din jocul de pronosticuri, mesajele și pozele din chat. Porecla, poza de profil, mesajele și pozele din chat și locul din clasamentul jocului sunt vizibile public. Scorurile puse în joc le văd ceilalți jucători după ce începe meciul.</p>
      <p>Dacă activezi notificările: ce ai ales să primești și adresa tehnică prin care browserul le livrează. Le poți opri oricând din Setări.</p>
      <p>Pe telefonul tău se salvează sesiunea de conectare și biletul în lucru.</p>
      <h2>De ce le păstrăm</h2>
      <p>Doar ca să funcționeze contul, biletele și chatul. Nu le vindem.</p>
      <h2>Cine le prelucrează</h2>
      <p>Supabase (conturi și bază de date) și Vercel (găzduirea site-ului), care pot păstra jurnale tehnice, inclusiv adresa IP.</p>
      <h2>Cât timp</h2>
      <p>Până îți ștergi contul, din Setări. Atunci se șterg profilul, biletele, scorurile din joc, mesajele și pozele.</p>
      <h2>Drepturile tale</h2>
      <p>Poți cere accesul la date, corectarea sau ștergerea lor, scriind la {CONTACT}.
        Poți depune o plângere la ANSPDCP (dataprotection.ro).</p>
      <p>Site destinat persoanelor de peste 18 ani.</p>
    </>
  );
}
