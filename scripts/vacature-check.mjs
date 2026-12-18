#!/usr/bin/env node
/**
 * Controleert de JobPosting-data van de vacaturepagina's in de gebouwde site.
 *
 *   npm run build:apache && npm run vac:check
 *
 * Waarom op de build en niet op de content: wat Google leest is het schema in
 * de pagina, niet het YAML-bestand. Een fout in de opbouw van de beschrijving
 * of een veld dat per ongeluk wegvalt, zie je alleen hier.
 *
 * Faalt als een JobPosting geen description van minimaal 300 tekens heeft,
 * geen validThrough of geen datePosted. Dat zijn precies de drie dingen die bij
 * Google for Jobs het verschil maken tussen een vacature die getoond wordt en
 * een die stilletjes wegvalt.
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";

const ROOT = "dist-apache/public_html";
const MIN_BESCHRIJVING = 300;

if (!existsSync(ROOT)) {
  console.error(`✗ ${ROOT} bestaat niet. Draai eerst: npm run build:apache`);
  process.exit(1);
}

/** Alle vacaturepagina's in de Nederlandse, Engelse en Duitse taalprefix. */
function vacaturePaginas() {
  const uit = [];
  for (const prefix of ["", "en/", "de/"]) {
    const map = `${ROOT}/${prefix}vacatures`;
    if (!existsSync(map)) continue;
    for (const naam of readdirSync(map)) {
      const pad = `${map}/${naam}/index.html`;
      if (statSync(`${map}/${naam}`).isDirectory() && existsSync(pad)) {
        uit.push({ url: `/${prefix}vacatures/${naam}/`, pad });
      }
    }
  }
  return uit;
}

function jobPostings(html) {
  const uit = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let data;
    try {
      data = JSON.parse(m[1]);
    } catch {
      continue;
    }
    for (const node of data["@graph"] ?? [data]) {
      if (node?.["@type"] === "JobPosting") uit.push(node);
    }
  }
  return uit;
}

const fouten = [];
let metSchema = 0;
let zonderSchema = 0;

for (const { url, pad } of vacaturePaginas()) {
  const html = readFileSync(pad, "utf8");
  const posts = jobPostings(html);

  if (posts.length === 0) {
    // Een verlopen vacature hoort géén JobPosting te hebben; dan moet de
    // pagina wel de melding tonen, anders is het schema gewoon zoekgeraakt.
    const gesloten = /vacature is gesloten|vacancy is closed|Stelle ist geschlossen/i.test(html);
    if (gesloten) zonderSchema += 1;
    else fouten.push(`${url}\n    geen JobPosting én geen melding dat de vacature gesloten is.`);
    continue;
  }
  if (posts.length > 1) {
    fouten.push(`${url}\n    ${posts.length} JobPosting-blokken; er hoort er precies één te staan.`);
  }

  const j = posts[0];
  metSchema += 1;
  const mist = [];

  const d = typeof j.description === "string" ? j.description : "";
  if (d.length < MIN_BESCHRIJVING) {
    mist.push(`description is ${d.length} tekens (minimaal ${MIN_BESCHRIJVING})`);
  }
  if (!/^\d{4}-\d{2}-\d{2}/.test(j.datePosted ?? "")) {
    mist.push(`datePosted ontbreekt of heeft niet de vorm JJJJ-MM-DD (${JSON.stringify(j.datePosted)})`);
  }
  if (!/^\d{4}-\d{2}-\d{2}/.test(j.validThrough ?? "")) {
    mist.push(`validThrough ontbreekt of heeft niet de vorm JJJJ-MM-DD (${JSON.stringify(j.validThrough)})`);
  }
  if (j.validThrough && j.datePosted && j.validThrough < j.datePosted) {
    mist.push(`validThrough (${j.validThrough}) ligt vóór datePosted (${j.datePosted})`);
  }
  if (mist.length > 0) fouten.push(`${url}\n    ${mist.join("\n    ")}`);
}

if (fouten.length > 0) {
  console.error(`\n✗ ${fouten.length} probleem/problemen in de JobPosting-data:\n`);
  for (const f of fouten) console.error(`  - ${f}\n`);
  process.exit(1);
}

console.log(
  `Vacatures: ${metSchema} pagina's met geldige JobPosting-data` +
    (zonderSchema > 0 ? `, ${zonderSchema} verlopen (terecht zonder schema)` : "") +
    ".",
);
