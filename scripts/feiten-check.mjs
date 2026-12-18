#!/usr/bin/env node
/**
 * Bewaakt feiten die niet opnieuw de site in mogen sluipen.
 *
 *   npm run feiten:check
 *
 * Aanleiding: de site claimde op 22 plaatsen in drie talen ISO 3834-2, terwijl
 * Assink & Schipholt gecertificeerd is volgens ISO 3834-4. Zoiets komt terug
 * zodra iemand een oude tekst kopieert, een model een artikel schrijft of een
 * vertaling van vroeger wordt hergebruikt. Daarom staat het nu in code.
 *
 * Een patroon toevoegen: zet hem in VERBODEN, met de reden erbij. Die reden
 * verschijnt in de foutmelding, zodat degene die erop stuit meteen weet wat
 * het wél moet zijn.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";

const VERBODEN = [
  {
    patroon: /ISO\s*3834[-\s]*2\b/i,
    waarom: "Assink & Schipholt is gecertificeerd volgens ISO 3834-4, niet -2.",
    gebruik: "Schrijf ISO 3834-4.",
  },
  {
    patroon: /3834[-\s]*deel\s*2\b/i,
    waarom: "Assink & Schipholt is gecertificeerd volgens ISO 3834-4, niet -2.",
    gebruik: "Schrijf ISO 3834-4.",
  },
  {
    patroon: /uitgebreide kwaliteitseisen/i,
    waarom:
      "Dat beschrijft het niveau van ISO 3834-2. Welke eisen ISO 3834-4 precies stelt, staat niet in onze geverifieerde feiten.",
    gebruik: 'Schrijf "gecertificeerd volgens ISO 3834-4", zonder uitleg over het niveau.',
  },
];

/** Waar gezocht wordt. */
const MAPPEN = ["src/content", "src/data", "src/pages", "src/components", "src/utils", "scripts"];
const EXTENSIES = [".yaml", ".yml", ".json", ".ts", ".astro", ".mjs", ".md"];

/**
 * Bestanden die de oude term mogen bevatten:
 * - redirects.ts bevat de oude URL, want daar gaat de 301 juist vandaan;
 * - dit script zelf, want hier staan de patronen in.
 */
const UITGEZONDERD = ["src/data/redirects.ts", "scripts/feiten-check.mjs"];

function* bestanden(map) {
  for (const naam of readdirSync(map)) {
    const pad = `${map}/${naam}`;
    if (statSync(pad).isDirectory()) yield* bestanden(pad);
    else if (EXTENSIES.some((e) => naam.endsWith(e))) yield pad;
  }
}

const fouten = [];
let gescand = 0;

for (const map of MAPPEN) {
  for (const pad of bestanden(map)) {
    if (UITGEZONDERD.includes(pad)) continue;
    gescand += 1;
    const regels = readFileSync(pad, "utf8").split("\n");
    regels.forEach((regel, i) => {
      for (const v of VERBODEN) {
        if (v.patroon.test(regel)) {
          fouten.push({ pad, regel: i + 1, tekst: regel.trim().slice(0, 110), ...v });
        }
      }
    });
  }
}

if (fouten.length > 0) {
  console.error(`\n✗ ${fouten.length} verboden patroon/patronen gevonden:\n`);
  for (const f of fouten) {
    console.error(`  ${f.pad}:${f.regel}`);
    console.error(`    ${f.tekst}`);
    console.error(`    ${f.waarom} ${f.gebruik}\n`);
  }
  process.exit(1);
}

console.log(`Feiten: ${gescand} bestanden gecontroleerd op ${VERBODEN.length} verboden patronen — niets gevonden.`);
