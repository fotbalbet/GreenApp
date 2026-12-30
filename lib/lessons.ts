// Învață cifrele: ordinea de aici e ordinea lecțiilor
export const LESSONS = [
  { slug: "ce-inseamna-70", title: "Ce înseamnă, de fapt, 70%", lead: "Nu înseamnă „sigur”. Înseamnă că din 10, cam 3 nu ies." },
  { slug: "procent-si-cota", title: "Procent mare nu înseamnă alegere bună", lead: "Contează și cât plătește cota pentru riscul pe care îl iei." },
  { slug: "forma-5-meciuri", title: "Forma ultimelor 5 meciuri te poate păcăli", lead: "O echipă cu 5 victorii la rând tot nu câștigă aproape jumătate din dăți." },
  { slug: "acasa-deplasare", title: "Cât contează terenul propriu", lead: "Gazdele au un avantaj, dar mai mic decât pare." },
  { slug: "intervale-goluri", title: "Intervale de goluri: cât de larg le iei", lead: "Un gol în plus la capăt schimbă mult șansa." },
  { slug: "prima-repriza", title: "Prima repriză nu e jumătate de meci", lead: "Până la pauză se dau doar 44% din goluri." },
  { slug: "cornere-cartonase", title: "Cornere și cartonașe, fără surprize", lead: "Media spune puțin dacă nu știi cât de mult variază." },
  { slug: "bilete-lungi", title: "De ce pică biletele lungi", lead: "Cinci meciuri de 70% ies toate doar în 17% din cazuri." },
  { slug: "cum-citesti-acuratetea", title: "Cum citești Acuratețea", lead: "Procentele bune ies atât cât spun, nici mai mult, nici mai puțin." },
  { slug: "protejeaza-banca", title: "Cum îți protejezi banca", lead: "Seriile proaste vin și la cei buni. Miza decide dacă le duci." },
] as const;
export type Slug = (typeof LESSONS)[number]["slug"];
