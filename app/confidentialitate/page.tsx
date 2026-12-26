const CONTACT = "contact.greenapp@gmail.com";

export default function Privacy() {
  return (
    <>
      <h2>Politica de confidențialitate</h2>
      <p>GreenApp este un site de statistici la fotbal. Nu primește pariuri și nu încasează bani.</p>
      <h2>Ce date păstrăm</h2>
      <p>Dacă îți faci cont: emailul, parola (păstrată criptat), porecla, biletele salvate și mesajele din chat.
        Porecla și mesajele din chat sunt vizibile public.</p>
      <p>Pe telefonul tău se salvează sesiunea de conectare și biletul în lucru.</p>
      <h2>De ce le păstrăm</h2>
      <p>Doar ca să funcționeze contul, biletele și chatul. Nu le vindem.</p>
      <h2>Cine le prelucrează</h2>
      <p>Supabase (conturi și bază de date) și Vercel (găzduirea site-ului), care pot păstra jurnale tehnice, inclusiv adresa IP.</p>
      <h2>Cât timp</h2>
      <p>Până îți ștergi contul, din pagina de cont. Atunci se șterg profilul, biletele și mesajele.</p>
      <h2>Drepturile tale</h2>
      <p>Poți cere accesul la date, corectarea sau ștergerea lor, scriind la {CONTACT}.
        Poți depune o plângere la ANSPDCP (dataprotection.ro).</p>
      <p>Site destinat persoanelor de peste 18 ani.</p>
    </>
  );
}
