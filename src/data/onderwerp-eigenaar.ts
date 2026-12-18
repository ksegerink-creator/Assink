/**
 * Onderwerpeigenaarschap: per onderwerp één dienstpagina die mag ranken.
 *
 * Aanleiding (Search Console, 90 dagen, NL): kennisbankartikelen verdringen de
 * dienstpagina's op transactiezoekwoorden. Op "aluminium plaatbewerking" (924
 * vertoningen) staat het artikel op 8,9 en /plaatwerk/aluminium/ op 12,9; op
 * "rvs plaatbewerking" (765) staat het artikel op 10,1 en /plaatwerk/rvs/ op
 * 17,2. Het artikel wint het van de pagina waar iemand iets kan aanvragen.
 *
 * De afspraak die dat moet rechttrekken: elk onderwerp heeft één eigenaar. De
 * kennisbank linkt met het zoekwoord als ankertekst naar die eigenaar, en nooit
 * met datzelfde anker naar een concurrerende pagina. Zo gaat het signaal van de
 * artikelen naar de pagina die de aanvraag moet opleveren.
 *
 * Deze kaart is de enige plek waar dat vastligt. De artikelpagina leest hem
 * voor het blok "Laten maken?", de blogconceptgenerator krijgt hem mee in de
 * instructie, en scripts/kennisbank-check.mjs faalt als een gepubliceerd
 * artikel niet naar zijn eigenaar linkt.
 */

export interface Eigenaar {
  /** Canonieke NL-slug van de dienstpagina, zonder begin- en eindslash. */
  slug: string;
  /** Hoe de pagina heet, voor in het blok "Laten maken?". */
  label: string;
  /** Standaard ankertekst: het zoekwoord, niet "lees meer". */
  anker: string;
}

/** De acht eigenaarpagina's, op sleutel. */
export const EIGENAARS = {
  aluminiumLassen: {
    slug: "aluminium-lassen",
    label: "Aluminium lassen",
    anker: "aluminium lassen",
  },
  aluminiumPlaatwerk: {
    slug: "plaatwerk/aluminium",
    label: "Aluminium plaatwerk",
    anker: "aluminium plaatbewerking",
  },
  rvsPlaatwerk: {
    slug: "plaatwerk/rvs",
    label: "RVS-plaatwerk",
    anker: "RVS plaatwerk",
  },
  rvsConstructies: {
    slug: "rvs-constructies",
    label: "RVS-constructies",
    anker: "RVS constructies",
  },
  lassen: {
    slug: "plaatwerk/lassen",
    label: "Lassen",
    anker: "laswerk",
  },
  persmoeren: {
    slug: "plaatwerk/persmoeren-trekmoeren",
    label: "Pers- en trekmoeren",
    anker: "persmoeren laten inpersen",
  },
  behuizing: {
    slug: "industriele-behuizing",
    label: "Industriële behuizing",
    anker: "industriële behuizing",
  },
  kanten: {
    slug: "plaatwerk/zetten",
    label: "Kanten",
    anker: "kanten",
  },

  // Niet in de oorspronkelijke opdracht, maar deze pagina's bestaan al en
  // hadden artikelen zonder eigenaar. Zonder eigenaar krijgt een artikel geen
  // blok "Laten maken?" en faalt de controle; met deze vijf is dat opgelost
  // zonder dat er één pagina bij hoeft te komen.
  lasersnijden: {
    slug: "plaatwerk/lasersnijden",
    label: "Lasersnijden",
    anker: "lasersnijden",
  },
  buislaser: {
    slug: "buizenlaser",
    label: "Buislasersnijden",
    anker: "buislasersnijden",
  },
  ontbramen: {
    slug: "plaatwerk/ontbramen",
    label: "Ontbramen",
    anker: "ontbramen",
  },
  verspaning: {
    slug: "verspaning",
    label: "Verspaning",
    anker: "verspaning",
  },
  machinebouw: {
    slug: "machinebouw",
    label: "Machinebouw",
    anker: "machinebouw uitbesteden",
  },

  // Geen dienstpagina's, maar wel de plek waar deze twee onderwerpen
  // thuishoren: /semicon/ is een sectorpagina en /offerte/ is de aanvraag zelf.
  semicon: {
    slug: "semicon",
    label: "Semicon",
    anker: "precisieplaatwerk voor de semicon",
  },
  offerte: {
    slug: "offerte",
    label: "Offerte aanvragen",
    anker: "offerte aanvragen",
  },
} as const satisfies Record<string, Eigenaar>;

export type EigenaarSleutel = keyof typeof EIGENAARS;

/**
 * Zoekwoord → eigenaar. Alles in kleine letters; de vergelijking gebeurt op
 * kleine letters. Een zoekwoord staat hier hoogstens één keer: twee pagina's
 * die dezelfde term claimen is precies het probleem dat we oplossen.
 */
export const ONDERWERPEN: Record<string, EigenaarSleutel> = {
  // Aluminium lassen — alle "aluminium las…"-zoekwoorden horen bij één pagina.
  "aluminium lassen": "aluminiumLassen",
  "aluminium laten lassen": "aluminiumLassen",
  "aluminium laswerk": "aluminiumLassen",
  "aluminium lasbedrijf": "aluminiumLassen",
  "aluminium tig lassen": "aluminiumLassen",
  "aluminium mig lassen": "aluminiumLassen",

  // Aluminium plaatwerk — bewust zonder "lassen".
  "aluminium plaatwerk": "aluminiumPlaatwerk",
  "aluminium plaatbewerking": "aluminiumPlaatwerk",
  "aluminium bewerking": "aluminiumPlaatwerk",

  // RVS plaatwerk.
  "rvs plaatwerk": "rvsPlaatwerk",
  "plaatwerk rvs": "rvsPlaatwerk",
  "rvs plaatbewerking": "rvsPlaatwerk",

  // RVS constructiewerk.
  "rvs constructie": "rvsConstructies",
  "rvs constructies": "rvsConstructies",
  "rvs constructiewerk": "rvsConstructies",
  "rvs frame": "rvsConstructies",
  "rvs frame laten maken": "rvsConstructies",

  // Lassen algemeen: staal en RVS. Aluminium hoort hier NIET.
  lassen: "lassen",
  laswerk: "lassen",
  "staal lassen": "lassen",
  "rvs lassen": "lassen",
  "rvs laswerk": "lassen",

  // Pers- en trekmoeren.
  persmoer: "persmoeren",
  persmoeren: "persmoeren",
  trekmoer: "persmoeren",
  trekmoeren: "persmoeren",

  // Behuizingen.
  "rvs behuizing": "behuizing",
  "industriële behuizing": "behuizing",
  "industriele behuizing": "behuizing",
  behuizingen: "behuizing",

  // Kanten.
  kanten: "kanten",
  zetten: "kanten",
  zetwerk: "kanten",

  lasersnijden: "lasersnijden",
  "2d-lasersnijden": "lasersnijden",
  buislasersnijden: "buislaser",
  buislaser: "buislaser",
  ontbramen: "ontbramen",
  braam: "ontbramen",
  verspaning: "verspaning",
  "verspaning uitbesteden": "verspaning",
  "machinebouw uitbesteden": "machinebouw",
  semicon: "semicon",
  "plaatwerk semicon": "semicon",
  "precisieplaatwerk semicon": "semicon",
  offerte: "offerte",
  "offerte aanvragen": "offerte",
  "tekening aanleveren plaatwerk": "offerte",
};

/**
 * Artikel → eigenaar. Expliciet, want een artikel raakt vaak meer onderwerpen
 * dan er in de titel staan en de keuze is redactioneel, niet automatisch.
 *
 * Artikelen zonder logische eigenaar staan hier niet in. Dat is geen
 * vergetelheid: er is voor die onderwerpen geen dienstpagina, en er komt er ook
 * geen bij alleen om een link te kunnen leggen.
 */
export const ARTIKEL_EIGENAAR: Record<string, EigenaarSleutel> = {
  "aluminium-lassen-waarom-warmte-inbreng-bepaalt-of-het-maatvast-blijft": "aluminiumLassen",
  "aluminium-plaatbewerking-wat-anders-gaat-dan-bij-staal-en-rvs": "aluminiumPlaatwerk",
  "rvs-304-of-316-welke-kies-je-voor-plaatwerk-en-laswerk": "rvsPlaatwerk",
  "rvs-plaatwerk-voor-medische-apparatuur-waar-let-je-op": "rvsPlaatwerk",
  "waarom-rvs-passiveren-na-het-lassen": "rvsPlaatwerk",
  "rvs-frame-laten-maken-wat-de-werkvoorbereider-van-u-nodig-heeft": "rvsConstructies",
  "puntlassen-of-laserlassen-bij-rvs-wanneer-kies-je-wat": "lassen",
  "tig-mig-of-mag-lassen-welk-lasproces-past-bij-welk-materiaal": "lassen",
  "iso-3834-2-en-en-1090-1-wat-betekenen-ze-voor-uw-laswerk": "lassen",
  "gegalvaniseerd-staal-lasersnijden-en-lassen-waar-let-je-op": "lassen",
  "persmoeren-of-trekmoeren-wanneer-kies-je-welke-verbinding": "persmoeren",
  "industriele-behuizingen-op-maat-rvs-aluminium": "behuizing",
  "lasersnijden-versus-buislasersnijden-wanneer-kiest-u-wat": "lasersnijden",
  "wat-maakt-een-buislaser-uniek": "buislaser",
  "ontbramen-van-plaatwerk-waarom-die-stap-niet-overgeslagen-mag-worden": "ontbramen",
  "verspaning-uitbesteden-wat-wij-zelf-doen-en-wat-de-partner-doet": "verspaning",
  "machinebouw-uitbesteden-ervaren-metaalpartner": "machinebouw",
  "precisieplaatwerk-voor-de-semiconindustrie-afwerking-en-maatvoering": "semicon",
  "tekening-aanleveren-voor-plaatwerk-wat-moet-erop-staan": "offerte",
};

/**
 * Kennisbankartikelen zonder eigenaar, met de reden. Ze krijgen geen blok
 * "Laten maken?" en de controle slaat ze over. Dit is een bewuste keuze, geen
 * gat: er komt geen pagina bij om een link te kunnen leggen.
 */
export const ZONDER_EIGENAAR: Record<string, string> = {
  "glasparelstralen-van-rvs-en-aluminium-wanneer-kies-je-ervoor":
    "Er is geen dienstpagina voor stralen of glasparelstralen; het staat alleen als stap op andere pagina's.",
  "een-metaalbedrijf-kiezen-in-twente-waar-let-een-inkoper-op":
    "Oriënterend artikel over leverancierskeuze; geen enkele dienstpagina is hier de logische eigenaar.",
};

/** De eigenaarpagina van een kennisbankartikel, of undefined als die er niet is. */
export function eigenaarVoorArtikel(artikelSlug: string): Eigenaar | undefined {
  const sleutel = ARTIKEL_EIGENAAR[artikelSlug];
  return sleutel ? EIGENAARS[sleutel] : undefined;
}

/** De eigenaarpagina van een zoekwoord, of undefined als het niet in de kaart staat. */
export function eigenaarVoorZoekwoord(zoekwoord: string): Eigenaar | undefined {
  const sleutel = ONDERWERPEN[zoekwoord.trim().toLowerCase()];
  return sleutel ? EIGENAARS[sleutel] : undefined;
}

/** Pad met begin- en eindslash, zoals het in een href hoort. */
export function eigenaarPad(e: Eigenaar): string {
  return `/${e.slug}/`;
}
