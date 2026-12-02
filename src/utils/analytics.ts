/**
 * Meting van aanvragen in GA4.
 *
 * Waarom dit bestaat: de formulieren op de site versturen met `fetch` en
 * roepen daarbij `preventDefault()` aan, zodat de bezoeker zijn plek op de
 * pagina niet verliest. De verbeterde meting van GA4 telt een `form_submit`
 * alleen als de verzending NIET is afgebroken — in de code van gtag.js komt
 * een afgebroken verzending in een aparte, lege lijst terecht en valt het
 * event weg. Sinds de nieuwe site live staat telde GA4 daardoor nul
 * formulieren, terwijl de aanvragen gewoon binnenkwamen. `form_start` vuurde
 * wel, wat bevestigt dat GA4 het formulier ziet maar de verzending mist.
 *
 * De oplossing is hetzelfde als bij Baas Metaal: we sturen het event zelf,
 * pas als de server heeft bevestigd dat de aanvraag is aangenomen.
 *
 * Over toestemming: de site heeft geen cookiebanner en geen consent mode. Komt
 * die er, dan hoeft hier niets te veranderen — `gtag` houdt de gegevens dan
 * zelf tegen tot er toestemming is (consent mode), of de tag wordt helemaal
 * niet geladen en dan doet dit bestand niets. Het omzeilt dus nooit een
 * banner.
 */

/** De vorm van `gtag` zoals die in BaseLayout.astro op `window` wordt gezet. */
type Gtag = (commando: "event", naam: string, params?: Record<string, unknown>) => void;

/**
 * Wat er deze pagina al gemeld is. Voorkomt dubbeltellen bij een dubbelklik of
 * een tweede klik op dezelfde knop. Leeft per pagina-lading, net als `gtag`
 * zelf.
 */
const alGemeld = new Set<string>();

/**
 * Stuurt één event naar GA4.
 *
 * @param naam    Naam van het event, bijvoorbeeld "generate_lead".
 * @param params  Extra parameters. `page_location` en `page_title` komen er
 *                altijd bij, want die horen bij het moment van het event en
 *                niet bij de laatste pageview.
 * @param sleutel Waarop "één keer per pagina" wordt bepaald. Standaard de
 *                naam van het event; geef iets specifiekers mee als hetzelfde
 *                event voor meerdere dingen op één pagina kan vuren.
 * @returns       of het event daadwerkelijk is verstuurd.
 */
export function meldEvent(
  naam: string,
  params: Record<string, unknown> = {},
  sleutel: string = naam,
): boolean {
  if (alGemeld.has(sleutel)) return false;

  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  // Geen tag: previews, dev, of een bezoeker met een blokkeerder. Gewoon niets
  // doen — nooit een fout die de pagina zou kunnen breken.
  if (typeof gtag !== "function") return false;

  alGemeld.add(sleutel);
  gtag("event", naam, {
    ...params,
    page_location: window.location.href,
    page_title: document.title,
  });
  return true;
}

/** De drie aanvraagformulieren, zoals het verborgen veld "soort" ze noemt. */
export type Formulier = "hero" | "contact" | "offerte";

/**
 * Een echte aanvraag: het formulier is verstuurd én de server heeft dat
 * bevestigd. Dit is het event dat in GA4 als key event wordt gemarkeerd.
 */
export function meldAanvraag(formulier: Formulier | string): boolean {
  return meldEvent("generate_lead", { form_name: formulier }, `generate_lead:${formulier}`);
}

/**
 * Sollicitatie. Bewust geen `generate_lead`: een sollicitant is geen
 * commerciële aanvraag, en als beide onder hetzelfde event zouden vallen is
 * het aantal aanvragen in GA4 niet meer te vertrouwen.
 *
 * Solliciteren gaat via een `mailto:`-link, dus we meten de klik. Of de mail
 * daarna echt verstuurd wordt, kan de site niet zien.
 */
export function meldSollicitatie(vacature: string): boolean {
  return meldEvent("job_application", { form_name: "vacature", job_slug: vacature }, "job_application");
}
