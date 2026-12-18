/**
 * Hulpfuncties voor vacatures: de beschrijving voor Google for Jobs, en de
 * vraag tot wanneer een vacature geldig is.
 *
 * Waarom dit bestaat: Google eist in de JobPosting-data een `description` die
 * "a complete representation of the job" is — dus taken, profiel en
 * voorwaarden, niet alleen de intro. Die beschrijving uit dezelfde velden
 * opbouwen als de pagina zelf toont, is de enige manier om te voorkomen dat
 * schema en zichtbare tekst uit elkaar lopen zodra iemand de vacature in
 * Keystatic aanpast.
 */

/** Tekst HTML-veilig maken; de beschrijving gaat als HTML het schema in. */
function veilig(tekst: string): string {
  return tekst
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export interface BeschrijvingDelen {
  intro: string;
  /** Kop en punten per blok, in dezelfde volgorde als op de pagina. */
  blokken: { kop: string; punten: string[] }[];
}

/**
 * De volledige vacaturetekst als HTML.
 *
 * Google herkent alleen <p>, <ul> en <li>; koppen als <h3> worden genegeerd
 * maar mogen er wel in staan. We gebruiken daarom een <p> met de kop erin,
 * gevolgd door de lijst — dan leest het ook goed in de weergave van Google
 * zelf, die de opmaak plat slaat.
 */
export function vacatureBeschrijving({ intro, blokken }: BeschrijvingDelen): string {
  const stukken: string[] = [];
  for (const alinea of intro.split(/\n{2,}/).map((a) => a.trim()).filter(Boolean)) {
    stukken.push(`<p>${veilig(alinea)}</p>`);
  }
  for (const blok of blokken) {
    const punten = blok.punten.map((p) => p.trim()).filter(Boolean);
    if (punten.length === 0) continue;
    stukken.push(`<p>${veilig(blok.kop)}</p>`);
    stukken.push(`<ul>${punten.map((p) => `<li>${veilig(p)}</li>`).join("")}</ul>`);
  }
  return stukken.join("");
}

/** Aantal dagen dat een vacature standaard geldig blijft als er niets is ingevuld. */
export const STANDAARD_GELDIGHEID_DAGEN = 90;

/** Wat we van een vacature nodig hebben om te bepalen of hij nog loopt. */
export interface Looptijd {
  /** Doorlopend geworven: geen einddatum, sluiten gebeurt met de hand. */
  doorlopend?: boolean;
  validThrough?: string;
  geplaatst?: string;
}

/**
 * Tot wanneer de vacature geldig is, als JJJJ-MM-DD.
 *
 * Een doorlopende vacature heeft geen einddatum: die blijft staan tot iemand
 * hem in Keystatic sluit. Anders telt de datum uit de content, en als die
 * leeg is rekenen we vanaf de plaatsingsdatum 90 dagen door. Bewust niet
 * vanaf de builddatum: dan zou elke publicatie van de site de houdbaarheid
 * oprekken en zou een vacature uit 2024 vandaag nog "geldig" heten.
 */
export function geldigTot(v: Looptijd): string | undefined {
  if (v.doorlopend !== false) return undefined;
  if (v.validThrough) return v.validThrough;
  if (!v.geplaatst) return undefined;
  const d = new Date(`${v.geplaatst}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return undefined;
  d.setUTCDate(d.getUTCDate() + STANDAARD_GELDIGHEID_DAGEN);
  return d.toISOString().slice(0, 10);
}

/**
 * Is de vacature verlopen? Een doorlopende vacature nooit. En zonder einddatum
 * én zonder plaatsingsdatum kunnen we er niets over zeggen; die telt dan als
 * lopend, zodat een vacature niet per ongeluk verdwijnt door een leeg veld.
 */
export function isVerlopen(v: Looptijd, nu: Date = new Date()): boolean {
  const tot = geldigTot(v);
  if (!tot) return false;
  return tot < nu.toISOString().slice(0, 10);
}
