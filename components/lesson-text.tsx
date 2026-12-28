import Link from "next/link";
import { Fair, Long, Ten } from "@/components/Lessons";
import { Help } from "@/components/Pause";
import type { Slug } from "@/lib/lessons";

// Cifrele vin din baza GreenApp: 16.622 de meciuri terminate, februarie 2025 – 28 decembrie 2026.
// Acuratețea e cea afișată pe /acuratete la 28 decembrie 2026.
const Source = ({ children = "peste 16 000 de meciuri din GreenApp, februarie 2025 – decembrie 2026" }: { children?: React.ReactNode }) => <small className="hint">Calculat pe {children}.</small>;
const Bars = ({ rows, unit = "%", max = 100 }: { rows: [string, number, boolean?][]; unit?: string; max?: number }) => (
  <div className="card bars">{rows.map(([name, v, on]) => (
    <div className={on ? "bar-row on" : "bar-row"} key={name}><span>{name}</span><i><em style={{ width: `${(v / max) * 100}%` }} /></i><b>{v}{unit}</b></div>
  ))}</div>
);

export const TEXT: Record<Slug, { body: React.ReactNode; short: string }> = {
  "ce-inseamna-70": {
    body: <>
      <p>Imaginează-ți 100 de meciuri, toate cu 70%. Cam 70 ies și cam 30 nu. Nimeni nu știe dinainte care.</p>
      <div className="dots" role="img" aria-label="70 de puncte verzi din 100">{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < 70 ? "yes" : "no"} />)}</div>
      <p>Pe puține meciuri, norocul face ce vrea. Din 10 meciuri de 70% pot ieși 5 sau pot ieși 9, iar procentul să fie la fel de bun.</p>
      <Ten />
      <p>Pe multe meciuri lucrurile se liniștesc. Din 10 ies aproape mereu între 4 și 9. Din 100, între 61 și 79. Din 1000, între 671 și 728.</p>
    </>,
    short: "Un meci de 70% care nu iese nu e o greșeală. Se întâmplă de 3 ori din 10.",
  },
  "procent-si-cota": {
    body: <>
      <p>Orice șansă are o cotă corectă: 100 împărțit la procent. La 70% iese 1.43. La 50% iese 2.00.</p>
      <p>Dacă agenția dă mai puțin, pierzi pe termen lung chiar dacă nimerești des. Mută bara și vezi:</p>
      <Fair />
      <p>Agențiile pun de obicei cote puțin sub cea corectă. Diferența e câștigul lor.</p>
      <p>Și procentul nostru e o estimare. Dacă noi zicem 70%, iar cota arată cu totul altceva, poate piața știe ceva ce noi nu știm: o accidentare, rezerve în teren.</p>
    </>,
    short: "Întrebarea nu e „iese?”, ci „plătește cota cât riscul?”. De multe ori răspunsul e nu.",
  },
  "forma-5-meciuri": {
    body: <>
      <p>„Au câștigat ultimele 5, câștigă și azi.” Am verificat. Iată cât de des a câștigat o echipă meciul următor, după câte victorii avea în ultimele 5:</p>
      <Bars rows={[["0 victorii", 30], ["1 victorie", 33], ["2 victorii", 38], ["3 victorii", 43], ["4 victorii", 48], ["5 victorii", 56, true]]} />
      <Source />
      <p>Forma contează, dar mai puțin decât pare. După 5 din 5, echipa nu a câștigat în <b>44%</b> din cazuri. După 0 din 5, a câștigat totuși aproape o dată din trei.</p>
      <p>Mai e ceva: 5 meciuri pot fi cu 5 adversari slabi. De aceea GreenApp se uită la mult mai multe meciuri și ține cont de adversari.</p>
    </>,
    short: "Uită-te cu cine a jucat, nu doar la șirul de victorii.",
  },
  "acasa-deplasare": {
    body: <>
      <p>Cum s-au terminat meciurile din GreenApp:</p>
      <Bars rows={[["Câștigă gazdele", 44, true], ["Egal", 25], ["Câștigă oaspeții", 31]]} />
      <Source />
      <p>Gazdele marchează în medie <b>1.58</b> goluri, iar oaspeții <b>1.26</b>. Cam un gol în plus la trei meciuri.</p>
      <p>Avantajul există, dar gazdele tot nu câștigă în <b>56%</b> din meciuri. Terenul singur nu e un motiv.</p>
      <p>Procentele noastre îl au deja în ele, calculat separat pentru fiecare ligă. Nu îl mai aduna încă o dată în minte.</p>
    </>,
    short: "Egalul vine o dată la patru meciuri. E rezultatul pe care îl uităm cel mai des.",
  },
  "cornere-cartonase": {
    body: <>
      <p>Media e de <b>9.8 cornere</b> pe meci. Dar de la un meci la altul diferă mult: în cam 8 din 10 meciuri sunt între <b>6 și 14</b>. „Media lor e 10” nu înseamnă că ies 10.</p>
      <p>La cartonașe contează mult și liga. Media pe meci, la ambele echipe:</p>
      <Bars unit="" max={6} rows={[["Olanda 1", 3.3], ["Italia 1", 3.8], ["Anglia 1", 4.1], ["România 1", 4.5], ["Spania 1", 4.8], ["Portugalia 1", 5], ["Spania 2", 5.6, true]]} />
      <Source>peste 12 000 de meciuri cu statistici, februarie 2025 – decembrie 2026. Un cartonaș roșu e numărat ca unul galben</Source>
      <p>Același prag, „peste 4.5 cartonașe”, e altceva în Spania 2 decât în Olanda. De aceea apropiem mereu cifra echipelor de cea a ligii.</p>
      <p>Arbitrul și miza meciului contează și ele, iar procentul nostru nu le știe.</p>
    </>,
    short: "Verifică liga înainte de echipă și nu te încrede într-o medie din 3–4 meciuri.",
  },
  "bilete-lungi": {
    body: <>
      <p>Ca să iasă biletul, trebuie să iasă <b>toate</b>. Așa că șansele se înmulțesc: 70% din 70% e 49%. Și tot așa.</p>
      <Long />
      <p>Biletul lung „pică la un meci” nu din ghinion. La 10 meciuri de 70%, normal e să pice cam 3.</p>
      <p>Mai pierzi și la cotă: agenția își oprește partea la fiecare meci, iar partea ei se înmulțește și ea.</p>
      <p>Pentru orice bilet, GreenApp îți arată șansa să iasă tot, chiar sub meciuri. Uită-te la ea înainte de cotă.</p>
    </>,
    short: "Fiecare meci adăugat scade șansa. Două sau trei bine alese bat zece puse la grămadă.",
  },
  "cum-citesti-acuratetea": {
    body: <>
      <p>Un procent e bun dacă se ține de cuvânt: din toate cele de 70%, să iasă cam 70%. Asta arată pagina <Link href="/acuratete"><u>Acuratețe</u></Link>. „Estimat” e ce am spus noi, „ieșite” e ce s-a întâmplat.</p>
      <div className="card"><table className="table sim"><thead><tr><th style={{ textAlign: "left" }}>Procentul</th><th>Estimat</th><th>Ieșite</th></tr></thead>
        <tbody>{[["50–60%", "54.9%", "56.5%"], ["60–70%", "65.0%", "65.2%"], ["70–80%", "75.1%", "75.6%"], ["80% și peste", "85.2%", "82.8%"]].map((r) =>
          <tr key={r[0]}><td style={{ textAlign: "left" }}>{r[0]}</td><td>{r[1]}</td><td><b className="pct">{r[2]}</b></td></tr>)}</tbody></table></div>
      <small className="hint">Test pe ultimele 8 săptămâni, la 28 decembrie 2026. Pagina Acuratețe se recalculează zilnic.</small>
      <p>Vezi ultimul rând? Peste 80% am fost puțin prea optimiști. Tocmai de asta există pagina: am văzut și am făcut calculul mai prudent.</p>
      <p>Uită-te și la numărul de pronosticuri. Din 15 meciuri de 65% pot ieși 6 sau 13 doar din noroc. O zi bună nu dovedește nimic, nici una proastă.</p>
    </>,
    short: "Cere oricui dă pronosticuri două lucruri: câte a dat în total și câte au ieșit. Nu doar biletele câștigate.",
  },
  "protejeaza-banca": {
    body: <>
      <p>Chiar dacă nimerești 7 din 10, în 100 de pariuri e de așteptat și o serie proastă: ai <b>86%</b> șanse să pierzi cel puțin 3 la rând și <b>43%</b> să pierzi 4.</p>
      <p>Ce îți rămâne din bancă după 5 pierdute la rând, după cât pui de fiecare dată:</p>
      <Bars rows={[["Miza de 1%", 95, true], ["Miza de 2%", 90], ["Miza de 5%", 77], ["Miza de 10%", 59]]} />
      <p>Greșeala cea mai scumpă vine după: mărești miza ca să recuperezi. Meciul următor nu știe că ai pierdut.</p>
      <p>În <Link href="/banca"><u>Banca mea</u></Link> îți pui singur regula de miză și limita pe lună, iar în <Link href="/simulator"><u>Simulator</u></Link> vezi cum arată 100 de pariuri.</p>
      <p>Dacă jocul nu mai e distracție, vorbește cu cineva. E gratuit:</p>
      <Help />
    </>,
    short: "Pune doar bani pe care îți permiți să îi pierzi, mereu aceeași parte mică din bancă.",
  },
};
