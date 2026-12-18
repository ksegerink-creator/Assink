/**
 * 301-redirects van de oude WordPress-site naar de nieuwe.
 *
 * Bron: de sitemaps van de live site (page-, post- en category-sitemap,
 * opgehaald op 28 juli 2026). Alleen URL's die daadwerkelijk bestonden staan
 * hieronder — dit is geen bedachte lijst.
 *
 * De Nederlandse slugs zijn in de nieuwe site ongewijzigd overgenomen en
 * hebben dus géén redirect nodig. Wat hier staat:
 *  1. de oude blogartikelen (stonden in de root, nu onder /kennisbank/)
 *  2. de oude Engelse en Duitse pagina's (die gebruikten vertaalde slugs)
 *  3. WordPress-restanten (categorie-archieven, dubbele privacypagina, 404's)
 *
 * NB: het afdwingen van www → non-www kan hier niet, omdat deze redirects niet
 * op hostnaam matchen. Dat is een instelling in het Vercel-dashboard bij het
 * domein (assinkschipholt.nl als primair, www als redirect). Zie DEPLOY.md.
 */
export const REDIRECTS: Record<string, string> = {
  // ── 1. Blogartikelen → kennisbank ──────────────────────────────────────
  "/wat-maakt-een-buislaser-uniek": "/kennisbank/wat-maakt-een-buislaser-uniek/",
  "/industriele-behuizingen-op-maat-rvs-aluminium":
    "/kennisbank/industriele-behuizingen-op-maat-rvs-aluminium/",
  // Dit artikel is op 12 oktober 2026 opgegaan in de sectorpagina; direct
  // daarheen, zodat er geen redirectketen ontstaat.
  "/metaalbewerking-voedingsmiddelenindustrie": "/plaatwerk/voedingsmiddelenindustrie/",
  "/machinebouw-uitbesteden-ervaren-metaalpartner":
    "/kennisbank/machinebouw-uitbesteden-ervaren-metaalpartner/",
  "/lassen-hengelo-staal-rvs-aluminium": "/plaatwerk/lassen/",

  // ── 2a. Oude Engelse pagina's (vertaalde slugs → canonieke NL-slug) ────
  "/en/sheet-metal": "/en/plaatwerk/",
  "/en/constructions": "/en/constructies/",
  "/en/mechanical-engineering": "/en/machinebouw/",
  "/en/industrial-housing": "/en/industriele-behuizing/",
  "/en/machine-park": "/en/machinepark/",
  "/en/about-us": "/en/over-ons/",
  "/en/contact-2": "/en/contact/",
  "/en/working-at-assink-schiphol": "/en/vacatures/",
  "/en/privacy-statement": "/en/privacy/",
  "/en/404-page": "/en/",

  // ── 2b. Oude Duitse pagina's ───────────────────────────────────────────
  "/de/blech": "/de/plaatwerk/",
  "/de/konstruktionen": "/de/constructies/",
  "/de/maschinenbau": "/de/machinebouw/",
  // "Industriewohnungen" was een verkeerde vertaling (dat betekent woningen).
  "/de/industriewohnungen": "/de/industriele-behuizing/",
  "/de/maschinenpark": "/de/machinepark/",
  // "ueber-ons" was half Nederlands.
  "/de/ueber-ons": "/de/over-ons/",
  "/de/kontakt": "/de/contact/",
  "/de/arbeiten-bei-assink-schiphol": "/de/vacatures/",
  "/de/datenschutzerklaerung": "/de/privacy/",
  "/de/404-seite": "/de/",

  // ── 3. WordPress-restanten ─────────────────────────────────────────────
  // Dubbele privacypagina.
  "/privacy2": "/privacy/",
  // Categorie-archieven: de artikelen staan nu in de kennisbank.
  "/category/machinebouw": "/kennisbank/",
  "/category/rvs": "/kennisbank/",
  "/category/zonder-categorie-nl": "/kennisbank/",
  // Oude 404-pagina's waren echte, indexeerbare pagina's.
  "/404-pagina": "/",

  // ── 3c. Certificering rechtgezet (18 december 2026) ───────────────────
  // Assink & Schipholt is gecertificeerd volgens ISO 3834-4, niet -2. Het
  // kennisbankartikel droeg dat onjuiste nummer in zijn URL; die URL stond
  // live en was geïndexeerd, dus hij gaat met een 301 naar de nieuwe.
  "/kennisbank/iso-3834-2-en-en-1090-1-wat-betekenen-ze-voor-uw-laswerk":
    "/kennisbank/iso-3834-4-en-en-1090-1-wat-betekenen-ze-voor-uw-laswerk/",

  // ── 3b. Vervallen vacatures (12 november 2026) ────────────────────────
  // Deze vacatures zijn door de klant ingetrokken. De URL's stonden live en
  // waren geïndexeerd, dus ze gaan naar het vacatureoverzicht in plaats van
  // naar een 404 — daar staat wat er wél open is.
  "/vacatures/vakantiewerk": "/vacatures/",
  "/vacatures/junior-laser-operator": "/vacatures/",
  "/vacatures/constructiebankwerker-lasser-bbl": "/vacatures/",
  "/vacatures/constructiebankwerker-lasser-junior": "/vacatures/",
  "/vacatures/constructiebankwerker-lasser-senior": "/vacatures/",
  // En dezelfde in de Engelse en Duitse taalprefix.
  "/en/vacatures/vakantiewerk": "/en/vacatures/",
  "/en/vacatures/junior-laser-operator": "/en/vacatures/",
  "/en/vacatures/constructiebankwerker-lasser-bbl": "/en/vacatures/",
  "/en/vacatures/constructiebankwerker-lasser-junior": "/en/vacatures/",
  "/en/vacatures/constructiebankwerker-lasser-senior": "/en/vacatures/",
  "/de/vacatures/vakantiewerk": "/de/vacatures/",
  "/de/vacatures/junior-laser-operator": "/de/vacatures/",
  "/de/vacatures/constructiebankwerker-lasser-bbl": "/de/vacatures/",
  "/de/vacatures/constructiebankwerker-lasser-junior": "/de/vacatures/",
  "/de/vacatures/constructiebankwerker-lasser-senior": "/de/vacatures/",

  // ── 4. Samengevoegde dunne pagina's (30 september 2026) ────────────────
  // Drie dienstpagina's die hun eigen onderwerp niet droegen. De eerste
  // concurreerde met /industriele-behuizing/ op exact dezelfde zoektermen en
  // verloor daar structureel (472 vertoningen, 0 kliks, 36 woorden); de andere
  // twee kregen over de hele exportperiode geen enkele vertoning en er linkte
  // vrijwel niets naar. De inhoud is opgegaan in de doelpagina's.
  "/plaatwerk/rvs-behuizingen-machinebeplating": "/industriele-behuizing/",
  "/en/plaatwerk/rvs-behuizingen-machinebeplating": "/en/industriele-behuizing/",
  "/de/plaatwerk/rvs-behuizingen-machinebeplating": "/de/industriele-behuizing/",
  "/plaatwerk/rvs-constructies-voor-machinebouw": "/rvs-constructies/",
  "/en/plaatwerk/rvs-constructies-voor-machinebouw": "/en/rvs-constructies/",
  "/de/plaatwerk/rvs-constructies-voor-machinebouw": "/de/rvs-constructies/",
  "/plaatwerk/rvs-plaatwerk-voor-machinebouw": "/plaatwerk/rvs/",
  "/en/plaatwerk/rvs-plaatwerk-voor-machinebouw": "/en/plaatwerk/rvs/",
  "/de/plaatwerk/rvs-plaatwerk-voor-machinebouw": "/de/plaatwerk/rvs/",
  // Precisieplaatwerk (12 oktober 2026): richtte zich op hetzelfde zoekwoord
  // als /plaatwerk/ (dat "precisieplaatwerk" al in intro en meta draagt) en
  // had geen eigen inhoud die daar niet al stond. Het unieke deel —
  // servo-elektrische kantbank vs. hydraulisch, maatcontrole — staat nu op
  // /plaatwerk/.
  "/plaatwerk/precisieplaatwerk": "/plaatwerk/",
  "/en/plaatwerk/precisieplaatwerk": "/en/plaatwerk/",
  "/de/plaatwerk/precisieplaatwerk": "/de/plaatwerk/",
  // Kennisbankartikel over de voedingsmiddelenindustrie (12 oktober 2026):
  // ging over hetzelfde onderwerp als de sectorpagina, die met 60 woorden de
  // dunnere van de twee was. De inhoud (hygiënisch ontwerp, laserlassen,
  // nabewerken, EU 1935/2004, FAQ) staat nu op de sectorpagina, zodat het
  // zoekverkeer uitkomt op de pagina met de offerteknop.
  "/kennisbank/metaalbewerking-voedingsmiddelenindustrie":
    "/plaatwerk/voedingsmiddelenindustrie/",
};

/**
 * Astro-redirects: elk pad met een permanente (301) status.
 *
 * Astro schrijft het patroon altijd zónder afsluitende slash weg (gevolg van
 * `trailingSlash: "ignore"`); beide varianten registreren levert een
 * route-collision op. De oude URL's zijn juist mét slash geïndexeerd, dus die
 * variant wordt afgevangen in vercel.json — zie het commentaar daar.
 */
export const astroRedirects = Object.fromEntries(
  Object.entries(REDIRECTS).map(([from, to]) => [
    from.replace(/\/+$/, ""),
    { status: 301 as const, destination: to },
  ]),
);
