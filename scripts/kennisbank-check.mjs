#!/usr/bin/env node
/**
 * Controleert dat elk gepubliceerd kennisbankartikel naar zijn eigenaarpagina
 * linkt.
 *
 *   npm run kb:check
 *
 * Waarom: kennisbankartikelen verdringen de dienstpagina's op zoekwoorden waar
 * iemand iets wil laten maken. De afspraak is dat elk artikel het signaal
 * doorgeeft aan de dienstpagina die eigenaar is van het onderwerp. Een artikel
 * dat dat niet doet, vangt het verkeer en laat het daar doodlopen — en dat is
 * precies wat je niet merkt zolang niemand erop controleert.
 *
 * De kaart staat in src/data/onderwerp-eigenaar.ts. Dit script leest die met
 * een paar reguliere expressies in plaats van hem te importeren, omdat Node
 * geen TypeScript draait. Levert het parsen te weinig op, dan stopt het script
 * met een duidelijke melding in plaats van stilletjes alles goed te keuren.
 */
import { readFileSync, readdirSync } from "node:fs";
import { parse } from "yaml";

const KAART = "src/data/onderwerp-eigenaar.ts";
const MAP = "src/content/articles";
const MAX_DIENSTLINKS = 3;

const bron = readFileSync(KAART, "utf8");

/** sleutel → slug, uit het EIGENAARS-blok. */
const eigenaars = new Map(
  [...bron.matchAll(/(\w+): \{\s*\n\s*slug: "([^"]+)",\s*\n\s*label: "([^"]+)"/g)].map((m) => [
    m[1],
    { slug: m[2], label: m[3] },
  ]),
);

const blok = (naam) => bron.split(naam)[1]?.split("};")[0] ?? "";
/** artikelslug → eigenaarsleutel. */
const artikelEigenaar = new Map(
  [...blok("ARTIKEL_EIGENAAR").matchAll(/"([a-z0-9-]+)":\s*"(\w+)"/g)].map((m) => [m[1], m[2]]),
);
/** Artikelen die bewust geen eigenaar hebben, met de reden. */
const zonderEigenaar = new Map(
  [...blok("ZONDER_EIGENAAR").matchAll(/"([a-z0-9-]+)":\s*\n?\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]),
);

if (eigenaars.size < 5 || artikelEigenaar.size < 5) {
  console.error(
    `✗ ${KAART} leverde maar ${eigenaars.size} eigenaren en ${artikelEigenaar.size} koppelingen op.\n` +
      "  Waarschijnlijk is de opmaak van dat bestand veranderd en leest dit script hem niet meer.",
  );
  process.exit(1);
}

const fouten = [];
const waarschuwingen = [];
let gecontroleerd = 0;
let overgeslagen = 0;

for (const bestand of readdirSync(MAP).filter((f) => f.endsWith(".yaml")).sort()) {
  const a = parse(readFileSync(`${MAP}/${bestand}`, "utf8"));
  if (!a?.gepubliceerd) continue;

  const tekst = [a.intro ?? "", ...(a.secties ?? []).flatMap((s) => s.alineas ?? [])].join("\n");
  const links = [...tekst.matchAll(/href="\/([^"]*?)\/"/g)].map((m) => m[1]);
  // Op unieke pagina's tellen: twee links naar dezelfde dienst is één bestemming
  // en dus geen concurrentie, waar de afspraak van maximaal drie over gaat.
  const dienstlinks = [...new Set(links.filter((l) => !l.startsWith("kennisbank/")))];

  if (zonderEigenaar.has(a.slug)) {
    overgeslagen += 1;
    continue;
  }

  const sleutel = artikelEigenaar.get(a.slug);
  if (!sleutel) {
    fouten.push(
      `${a.slug}\n    geen eigenaar in ${KAART}. Zet hem in ARTIKEL_EIGENAAR, of in ZONDER_EIGENAAR met de reden.`,
    );
    continue;
  }

  gecontroleerd += 1;
  const eigenaar = eigenaars.get(sleutel);
  if (!links.includes(eigenaar.slug)) {
    fouten.push(
      `${a.slug}\n    linkt niet naar de eigenaarpagina /${eigenaar.slug}/ (${eigenaar.label}).\n` +
        `    Zet één contextuele link in de intro of de eerste alinea, met het zoekwoord als ankertekst.`,
    );
  }
  if (dienstlinks.length > MAX_DIENSTLINKS) {
    waarschuwingen.push(
      `${a.slug}: ${dienstlinks.length} verschillende dienstpagina's gelinkt (afspraak is maximaal ${MAX_DIENSTLINKS}) — ${dienstlinks.join(", ")}`,
    );
  }
}

for (const w of waarschuwingen) console.log(`  ! ${w}`);

if (fouten.length > 0) {
  console.error(`\n✗ ${fouten.length} kennisbankartikel(en) zonder link naar de eigenaarpagina:\n`);
  for (const f of fouten) console.error(`  - ${f}\n`);
  process.exit(1);
}

console.log(
  `Kennisbank: ${gecontroleerd} artikelen linken naar hun eigenaarpagina` +
    (overgeslagen > 0 ? `, ${overgeslagen} bewust zonder eigenaar` : "") +
    (waarschuwingen.length > 0 ? `, ${waarschuwingen.length} waarschuwing(en)` : "") +
    ".",
);
