import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { stringify, Document, Scalar } from "yaml";
import nodemailer from "nodemailer";
import { SITE, CERTS } from "@data/site";
import { eigenaarVoorZoekwoord, eigenaarPad } from "@data/onderwerp-eigenaar";

/**
 * Automatische blogconceptgenerator — draait via een Vercel Cron Job
 * (zie vercel.json) op basis van de wachtrij in Keystatic ("Blog-onderwerpen").
 *
 * Belangrijk: dit schrijft ALLEEN concepten (gepubliceerd: false). Niets komt
 * live zonder dat iemand het artikel in Keystatic controleert en het vinkje
 * "Gepubliceerd" aanzet. Zie DEPLOY.md voor de benodigde omgevingsvariabelen.
 */
export const prerender = false;

const GITHUB_REPO = "ksegerink-creator/Assink";
const GITHUB_BRANCH = "main";
// Keystatic draait niet op het productiedomein: sinds de verhuizing naar de
// eigen Apache-server (november 2026) is assinkschipholt.nl statisch en geeft
// /keystatic daar een 404. Het CMS staat op de Vercel-kopie; zie apache/README.md.
const KEYSTATIC_URL = (import.meta.env.KEYSTATIC_URL || "https://assink.vercel.app").replace(/\/+$/, "");
const MODEL = "claude-sonnet-5";

/**
 * Handmatig samengestelde, geverifieerde feiten — bewust NIET automatisch
 * uit alle servicepagina's gehaald. Zo weten we precies wat het model als
 * "waar" krijgt aangereikt en voorkomen we dat verzonnen of verouderde
 * claims (zoals eerder de foute machinefoto en de niet-bestaande norm
 * "ISO 1090-1") zich via een blogartikel opnieuw een weg naar de site banen.
 */
const VERIFIED_FACTS = `
- Bedrijf: ${SITE.legalName}, metaalbedrijf in Hengelo (Ov.), opgericht in ${SITE.founded}.
- Materialen die wij verwerken: RVS 304, RVS 316, aluminium, messing, staal.
- Eigen machinepark: Trumpf TruLaser 3040 (2D-lasersnijden met fiberlaser, 4 kW;
  staal, RVS, aluminium en gegalvaniseerd staal), Trumpf TruLaser Tube 3000
  (buislasersnijden), Safan Darley E-Brake 150-3100 T3 (servo-elektrische kantbank,
  150 ton perskracht, werklengte tot 3100 mm), Timesavers 42 Series RB (borstel- en
  afbraammachine), Straalcabine 8×4×3 m (glasparelstralen, 100–200 μm, 3,0 bar,
  voor aluminium en RVS).
- Plaatdikte bij lasersnijden (bevestigd door productie, 19 augustus 2026): staal
  0,5-25 mm, RVS 0,5-20 mm, aluminium 0,5-15 mm, gegalvaniseerd staal 0,5-10 mm.
  De 25 mm in staal is hoger dan de 22 mm die Trumpf voor een standaard 4 kW-machine
  opgeeft, omdat onze 3040 het dikkeplaatsnijpakket heeft (bevestigd 6 oktober 2026).
  Corrigeer die 25 mm dus niet naar beneden.
- Nabehandeling van RVS, in deze volgorde: ontbramen, waar nodig glasparelstralen,
  en na het lassen passiveren. Stralen haalt aanloopkleuren en verontreiniging weg;
  passiveren is de stap die de beschermende oxidelaag herstelt. Noem bij RVS en
  laswerk dus altijd passiveren — het weglaten daarvan spreekt onze eigen
  dienstpagina en ons artikel over passiveren tegen.
- Constructiewerk: max. stukgewicht 10 ton, max. bouwhoogte 8 m. In de hal hangen
  vijf bovenloopkranen van 5 ton; in tandem hijsen gaat tot 10 ton.
- Certificeringen: ${CERTS.filter((c) => c.startsWith("ISO") || c.startsWith("EN ")).join(", ")}.
- Wij doen géén: robotlassen in eigen huis (dat gebeurt binnen de groep bij Baas
  Metaal), en werken niet met een cobot. Verspaningswerk (draaien, frezen, boren,
  kotteren) voeren wij niet zelf uit: dat laten wij maken door een vaste partner,
  wij verzorgen de regie en de samenstelling.
- Maximale plaatmaat bij lasersnijden (bevestigd door productie, 1 oktober 2026):
  4000 x 2000 mm.
- Buislaser (bevestigd door productie, 1 oktober 2026): rond tot diameter 150 mm,
  vierkant en rechthoekig tot 120 x 120 mm, wanddikte tot 6 mm in staal en tot
  4 mm in RVS. Maximale buislengte 6500 mm; het is een fiberlaser met een
  LoadMaster Tube van 6,5 m (bevestigd 6 oktober 2026). Alleen staal, RVS en
  aluminium: messing en koper snijden wij NIET op de buislaser. Afwijkende
  afmetingen gaan via de werkvoorbereiding.
- Kantwerk: toleranties volgens ISO 2768; noem geen tolerantie in mm.
- Wij zeggen "kanten" en "kantbank", niet "zetten", "zetwerk" of "kantpers".
- Lasmethoden in huis: TIG, MIG, MAG en laserlassen. MIG met inert gas voor
  RVS en aluminium, MAG met actief gas voor staal. Noem MAG dus mee bij staal.
- Wat wij bij een aanvraag vragen: een PDF-tekening en een 3D STEP-bestand.
  Schrijf nooit "een tekening of 3D-model" — wij willen allebei.
- Puntlassen bieden wij aan (bevestigd door productie, 1 oktober 2026).
- Wij maken GEEN ATEX-gecertificeerde behuizingen; noem ATEX nooit.
`.trim();

const SYSTEM_PROMPT = `
Je schrijft een technisch kennisbank-artikel voor de website van ${SITE.legalName},
een metaalbedrijf in Hengelo. Doelgroep: technische inkopers, werkvoorbereiders en
engineers bij machinebouwers en industriële bedrijven.

Toon: nuchter, technisch correct, zakelijk. Geen overdreven marketingtaal, geen
uitroeptekens, geen loze superlatieven ("de beste", "ongeëvenaard").

Geverifieerde feiten over dit bedrijf (gebruik ALLEEN deze, verzin niets extra's
over machines, certificeringen, toleranties of cijfers die hier niet in staan):
${VERIFIED_FACTS}

Dit is een CONCEPT dat een mens beoordeelt voordat het gepubliceerd wordt. Wees
liever voorzichtig en algemeen dan specifiek en verzonnen. Als je twijfelt over
een concreet getal of een claim, laat het weg of formuleer het in algemene
termen. Schrijf in het Nederlands.
`.trim();

const ARTICLE_TOOL = {
  name: "write_article",
  description: "Lever het kennisbank-artikel in gestructureerde vorm aan.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "Titel van het artikel, max. ~70 tekens." },
      intro: { type: "string", description: "Inleidende alinea van 2-4 zinnen. Bevat precies één link naar de eigenaarpagina van dit onderwerp, als <a href=\"/pad/\">zoekwoord</a>, met het zoekwoord als ankertekst. Verder geen HTML." },
      secties: {
        type: "array",
        minItems: 2,
        maxItems: 5,
        items: {
          type: "object",
          properties: {
            kop: { type: "string" },
            alineas: { type: "array", items: { type: "string" }, minItems: 1 },
            lijst: { type: "array", items: { type: "string" } },
          },
          required: ["kop", "alineas"],
        },
      },
      faq: {
        type: "array",
        minItems: 2,
        maxItems: 4,
        items: {
          type: "object",
          properties: { vraag: { type: "string" }, antwoord: { type: "string" } },
          required: ["vraag", "antwoord"],
        },
      },
      seoTitle: { type: "string", description: "Max. 55 tekens, kort en concreet. Bevat NIET de bedrijfsnaam: de site plakt die er zelf achter, maar alleen als de titel dan onder de 60 tekens blijft." },
      seoDescription: { type: "string", description: "Max. ~155 tekens." },
    },
    required: ["title", "intro", "secties", "faq", "seoTitle", "seoDescription"],
  },
};

interface Artikel {
  title: string;
  intro: string;
  secties: { kop: string; alineas: string[]; lijst?: string[] }[];
  faq: { vraag: string; antwoord: string }[];
  seoTitle: string;
  seoDescription: string;
}

/** Fout in de vórm van het modelantwoord, niet in de verbinding of de inhoud. */
class ModelVormFout extends Error {}

/**
 * Controleert of het model werkelijk de afgesproken vorm heeft geleverd.
 *
 * Waarom dit nodig is: de tool-invoer werd hiervoor met een `as`-cast naar het
 * verwachte type gedwongen. Een cast is een belofte aan TypeScript, geen
 * controle bij het draaien. Toen het model op 30 november 2026 `secties` niet
 * als lijst teruggaf, liep de run stuk op "artikel.secties.map is not a
 * function" — een melding die niet vertelt wélk veld fout was, en die pas in
 * de storingsmail zichtbaar werd. Nu benoemt de fout het veld, en probeert de
 * aanroeper het eerst nog een keer.
 */
function leesArtikel(invoer: unknown): Artikel {
  const fout = (veld: string, gekregen: unknown) =>
    new ModelVormFout(`veld "${veld}" klopt niet: ${beschrijf(gekregen)}`);

  if (typeof invoer !== "object" || invoer === null) throw fout("(geheel)", invoer);
  const a = invoer as Record<string, unknown>;

  for (const veld of ["title", "intro", "seoTitle", "seoDescription"] as const) {
    if (typeof a[veld] !== "string" || !a[veld]) throw fout(veld, a[veld]);
  }
  if (!Array.isArray(a.secties) || a.secties.length === 0) throw fout("secties", a.secties);
  if (!Array.isArray(a.faq) || a.faq.length === 0) throw fout("faq", a.faq);

  const secties = a.secties.map((s, i) => {
    if (typeof s !== "object" || s === null) throw fout(`secties[${i}]`, s);
    const sec = s as Record<string, unknown>;
    if (typeof sec.kop !== "string" || !sec.kop) throw fout(`secties[${i}].kop`, sec.kop);
    if (!Array.isArray(sec.alineas) || sec.alineas.some((x) => typeof x !== "string")) {
      throw fout(`secties[${i}].alineas`, sec.alineas);
    }
    const lijst = Array.isArray(sec.lijst) ? sec.lijst.filter((x): x is string => typeof x === "string") : [];
    return { kop: sec.kop, alineas: sec.alineas as string[], ...(lijst.length ? { lijst } : {}) };
  });

  const faq = a.faq.map((v, i) => {
    if (typeof v !== "object" || v === null) throw fout(`faq[${i}]`, v);
    const q = v as Record<string, unknown>;
    if (typeof q.vraag !== "string" || !q.vraag) throw fout(`faq[${i}].vraag`, q.vraag);
    if (typeof q.antwoord !== "string" || !q.antwoord) throw fout(`faq[${i}].antwoord`, q.antwoord);
    return { vraag: q.vraag, antwoord: q.antwoord };
  });

  return {
    title: a.title as string,
    intro: a.intro as string,
    secties,
    faq,
    seoTitle: a.seoTitle as string,
    seoDescription: a.seoDescription as string,
  };
}

/** Korte omschrijving van wat er in plaats van het verwachte veld stond. */
function beschrijf(waarde: unknown): string {
  if (waarde === undefined) return "ontbreekt";
  if (waarde === null) return "is null";
  if (Array.isArray(waarde)) return waarde.length ? `is een lijst van ${waarde.length}` : "is een lege lijst";
  if (typeof waarde === "string") return waarde ? `is de tekst "${waarde.slice(0, 40)}"` : "is een lege tekst";
  return `is van het type ${typeof waarde}`;
}

function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

async function ghRequest(path: string, init?: RequestInit) {
  const token = import.meta.env.GITHUB_TOKEN;
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  return res;
}

async function ghGetFileSha(path: string): Promise<string | undefined> {
  const res = await ghRequest(`contents/${path}?ref=${GITHUB_BRANCH}`);
  if (!res.ok) return undefined;
  const data = (await res.json()) as { sha?: string };
  return data.sha;
}

async function ghPutFile(path: string, content: string, message: string, sha?: string) {
  const res = await ghRequest(`contents/${path}`, {
    method: "PUT",
    body: JSON.stringify({
      message,
      content: Buffer.from(content, "utf-8").toString("base64"),
      branch: GITHUB_BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub-commit mislukt (${path}): ${res.status} ${body}`);
  }
}

async function sendMail(subject: string, text: string) {
  const host = import.meta.env.SMTP_HOST;
  const port = Number(import.meta.env.SMTP_PORT || 587);
  const user = import.meta.env.SMTP_USER;
  const pass = import.meta.env.SMTP_PASS;
  // Blogmeldingen gaan naar een eigen adres (niet de algemene MAIL_TO van de
  // formulieren), zodat de conceptartikelen niet in de gedeelde inbox verdwijnen.
  const naar = import.meta.env.BLOG_NOTIFY_TO || "kelvin@twentekracht.nl, l.baas@baas-metaal.nl";
  const van = import.meta.env.MAIL_FROM || user;
  if (!host || !user || !pass) {
    console.warn("[blog-generator] SMTP niet geconfigureerd — geen meldingsmail verstuurd.");
    return;
  }
  const transporter = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
  await transporter.sendMail({ from: van, to: naar, subject, text });
}

/**
 * Bepaalt of er vandaag een concept geschreven moet worden.
 *
 * De cron draait elke ochtend, maar schrijft hooguit ongeveer één artikel per
 * week. Reden: met één vaste kans per week — de oude opzet — levert een gemiste
 * run meteen een week zonder artikel op, en dat merk je pas als je eraan denkt.
 * Nu is een gemiste maandag een dag vertraging in plaats van een week.
 *
 * De regel: er moeten minstens zes dagen tussen zitten, én het is maandag of
 * het is al acht dagen geleden. Daarmee:
 *  - draait hij normaal gesproken op maandag;
 *  - haalt hij een gemiste maandag de dinsdag erna in;
 *  - pakt hij na zo'n inhaalslag vanzelf de maandag weer op (zes dagen later);
 *  - doet hij niets als er die week al een artikel is, ook niet wanneer iemand
 *    de cron handmatig nog eens aanzet.
 *
 * De peildatum is de nieuwste `date` uit de kennisbank, concepten meegerekend:
 * een concept dat nog niet gepubliceerd is, telt als "er ligt al iets klaar".
 */
function aanDeBeurt(laatsteDatum: string | null, vandaag: Date): { ja: boolean; reden: string } {
  if (!laatsteDatum) return { ja: true, reden: "nog geen enkel artikel" };
  const verschil = Date.parse(`${vandaag.toISOString().slice(0, 10)}T00:00:00Z`) -
    Date.parse(`${laatsteDatum}T00:00:00Z`);
  if (Number.isNaN(verschil)) return { ja: true, reden: `datum "${laatsteDatum}" onleesbaar` };
  const dagen = Math.floor(verschil / 86_400_000);
  const maandag = vandaag.getUTCDay() === 1;
  if (dagen < 6) return { ja: false, reden: `laatste artikel is ${dagen} dag(en) oud` };
  if (!maandag && dagen < 8) return { ja: false, reden: `${dagen} dagen oud, maar het is geen maandag` };
  return { ja: true, reden: maandag ? `maandag, ${dagen} dagen sinds het laatste artikel` : `inhaalslag, ${dagen} dagen sinds het laatste artikel` };
}

/**
 * Mailt een storingsmelding, maar laat een mislukte mail nooit de
 * oorspronkelijke fout overschrijven: dan zou je in de logs de verkeerde
 * oorzaak zien staan.
 */
async function meldStil(subject: string, text: string) {
  try {
    await sendMail(subject, text);
  } catch (mailErr) {
    console.error("[blog-generator] storingsmail kon niet verstuurd worden:", mailErr);
  }
}

export const GET: APIRoute = async ({ request }) => {
  // Beveiliging: alleen aanroepbaar met het gedeelde cron-secret, zodat deze
  // (publiek bereikbare) route niet door iemand anders getriggerd kan worden.
  const secret = import.meta.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return new Response(JSON.stringify({ ok: false, message: "Niet geautoriseerd." }), { status: 401 });
  }

  const anthropicKey = import.meta.env.ANTHROPIC_API_KEY;
  const githubToken = import.meta.env.GITHUB_TOKEN;
  if (!anthropicKey || !githubToken) {
    const missing = [!anthropicKey && "ANTHROPIC_API_KEY", !githubToken && "GITHUB_TOKEN"].filter(Boolean).join(", ");
    console.error(`[blog-generator] Ontbrekende omgevingsvariabele(n): ${missing}`);
    await meldStil(
      "Blogconcept MISLUKT — configuratie ontbreekt",
      `De blogconceptgenerator kon niet starten omdat deze omgevingsvariabele(n) ontbreken: ${missing}.\n\n` +
        `Stel ze in bij Vercel → project assink → Settings → Environment Variables en deploy opnieuw.`,
    );
    return new Response(JSON.stringify({ ok: false, message: `Ontbrekende configuratie: ${missing}` }), { status: 500 });
  }

  try {
    // ── Is er vandaag iets te doen? ────────────────────────────────────────
    // Dit staat vóór alles wat geld of tijd kost. Zes van de zeven dagen stopt
    // de functie hier binnen een paar milliseconden, zonder API-aanroep.
    const alleArtikelen = await getCollection("articles");
    const laatsteDatum = alleArtikelen
      .map((a) => a.data.date)
      .filter((d): d is string => typeof d === "string" && d.length > 0)
      .sort()
      .pop() ?? null;
    const forceren = new URL(request.url).searchParams.get("force") === "1";
    const beurt = aanDeBeurt(laatsteDatum, new Date());
    if (!beurt.ja && !forceren) {
      return new Response(
        JSON.stringify({ ok: true, overgeslagen: true, message: `Niet aan de beurt: ${beurt.reden}.` }),
        { status: 200 },
      );
    }

    // Sorteren op het volgorde-veld: het onderwerp met het laagste nummer gaat
    // als eerste de deur uit. Zonder deze sortering bepaalt de bestandsnaam de
    // planning, en die volgt in Keystatic de titel.
    const wachtrij = (await getCollection("blogQueue", ({ data }) => !data.gebruikt)).sort(
      (a, b) => (a.data.volgorde ?? 50) - (b.data.volgorde ?? 50) || a.id.localeCompare(b.id),
    );
    if (wachtrij.length === 0) {
      await sendMail(
        "Blog-wachtrij is leeg",
        "De automatische blogconceptgenerator vond geen openstaande onderwerpen meer.\n\n" +
          `Voeg nieuwe onderwerpen toe via Keystatic → Kennisbank → Blog-onderwerpen (wachtrij):\n${KEYSTATIC_URL}/keystatic/branch/${GITHUB_BRANCH}/collection/blogOnderwerpen`,
      );
      return new Response(JSON.stringify({ ok: true, message: "Wachtrij leeg — mail verstuurd." }), { status: 200 });
    }

    const onderwerp = wachtrij[0];

    /**
     * De dienstpagina die eigenaar is van dit onderwerp. Zonder zo'n link vangt
     * het artikel het zoekverkeer en loopt het daar dood; met de link gaat het
     * door naar de pagina waar iemand een aanvraag kan doen. Staat het
     * kernwoord niet in de kaart, dan vragen we er niets over en vangt
     * scripts/kennisbank-check.mjs het later af.
     */
    const eigenaar = eigenaarVoorZoekwoord(onderwerp.data.kernwoord ?? "");
    const eigenaarOpdracht = eigenaar
      ? `\n\nZet in de intro precies één link naar de eigenaarpagina van dit onderwerp: ` +
        `<a href="${eigenaarPad(eigenaar)}">${eigenaar.anker}</a>. Gebruik die ankertekst letterlijk, ` +
        `verwerk hem in een lopende zin, en link nergens anders in het artikel naar een andere ` +
        `dienstpagina met diezelfde ankertekst.`
      : "";

    // Al gepubliceerde kennisbankartikelen meegeven. Zonder deze lijst schrijft
    // het model over een onderwerp waar al een artikel over bestaat zonder
    // ernaar te verwijzen — zo miste het artikel over RVS 304/316 de link naar
    // ons eigen artikel over passiveren. Alinea's worden met set:html
    // gerenderd, dus een <a href> werkt.
    const gepubliceerd = await getCollection("articles", ({ data }) => data.gepubliceerd);
    const bestaandeArtikelen = gepubliceerd.length
      ? `\n\nDeze kennisbankartikelen staan al op de site. Verwijst jouw onderwerp ` +
        `inhoudelijk naar een van deze, link er dan één keer naartoe met ` +
        `<a href="/kennisbank/<slug>/">…</a>:\n` +
        gepubliceerd.map((a) => `- "${a.data.title}" → /kennisbank/${a.data.slug}/`).join("\n")
      : "";

    // ── Artikel laten schrijven ────────────────────────────────────────────
    // Eén keer vragen, en bij een antwoord in de verkeerde vorm één keer
    // opnieuw. Een tweede poging kost een paar seconden; een mislukte run kost
    // een week, want de cron komt pas na de inhaalslag terug.
    const vraagArtikel = async (): Promise<Artikel> => {
      const aiRes = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 4096,
          system: SYSTEM_PROMPT,
          messages: [
            {
              role: "user",
              content: `Schrijf een artikel over: "${onderwerp.data.titel}"\n\nInstructie: ${onderwerp.data.onderwerp}${
                onderwerp.data.kernwoord ? `\n\nRicht je waar natuurlijk op de zoekterm: "${onderwerp.data.kernwoord}".` : ""
              }${eigenaarOpdracht}${bestaandeArtikelen}`,
            },
          ],
          tools: [ARTICLE_TOOL],
          tool_choice: { type: "tool", name: "write_article" },
        }),
      });
      if (!aiRes.ok) {
        throw new Error(`Anthropic API-fout: ${aiRes.status} ${await aiRes.text()}`);
      }
      const aiData = (await aiRes.json()) as {
        content: { type: string; input?: Record<string, unknown> }[];
      };
      const toolUse = aiData.content.find((b) => b.type === "tool_use");
      if (!toolUse?.input) throw new ModelVormFout("het model gaf geen gestructureerd antwoord terug");
      return leesArtikel(toolUse.input);
    };

    let artikel: Artikel;
    try {
      artikel = await vraagArtikel();
    } catch (eerste) {
      if (!(eerste instanceof ModelVormFout)) throw eerste;
      console.warn("[blog-generator] eerste poging afgekeurd:", eerste.message);
      try {
        artikel = await vraagArtikel();
      } catch (tweede) {
        if (!(tweede instanceof ModelVormFout)) throw tweede;
        throw new Error(
          `Het model gaf twee keer een antwoord in de verkeerde vorm terug. ` +
            `Eerste poging: ${eerste.message}. Tweede poging: ${tweede.message}.`,
        );
      }
    }

    const slug = slugify(artikel.title);
    const vandaag = new Date().toISOString().slice(0, 10);

    // `date` moet als tekst worden opgeslagen (het schema verwacht een
    // string). Een kale "JJJJ-MM-DD"-waarde wordt door de YAML-parser anders
    // als een echte datum gelezen, wat het contentschema laat falen — vandaar
    // hier expliciet dwingen tot een gequote scalar in plaats van de generieke
    // `stringify()`.
    const doc = new Document({
      title: artikel.title,
      slug,
      date: vandaag,
      intro: artikel.intro,
      secties: artikel.secties,
      faq: artikel.faq,
      // Zodat het artikel meteen onder "Verder lezen in de kennisbank" op de
      // eigenaarpagina verschijnt; in Keystatic kan er met de hand bij.
      ...(eigenaar ? { diensten: [eigenaar.slug] } : {}),
      gepubliceerd: false,
      seo: { title: artikel.seoTitle, description: artikel.seoDescription },
    });
    const dateNode = doc.createNode(vandaag);
    dateNode.type = Scalar.QUOTE_DOUBLE;
    doc.set("date", dateNode);
    const yamlContent = String(doc);

    // ── Wegschrijven als concept + wachtrij-item afvinken ──────────────────
    await ghPutFile(
      `src/content/articles/${slug}.yaml`,
      yamlContent,
      `Concept (automatisch): ${artikel.title}`,
    );

    // Let op: `onderwerp.id` is hier NIET bruikbaar als bestandsnaam — Astro
    // geeft het id zonder extensie terug. `filePath` is het echte, relatieve
    // pad (mét .yaml) zoals het in de repo staat.
    const queuePath = onderwerp.filePath ?? `src/content/blog-queue/${onderwerp.id}.yaml`;
    const queueSha = await ghGetFileSha(queuePath);
    await ghPutFile(
      queuePath,
      stringify({ ...onderwerp.data, gebruikt: true }),
      `Blog-onderwerp afgevinkt: ${onderwerp.data.titel}`,
      queueSha,
    );

    await sendMail(
      `Nieuw conceptartikel klaar: ${artikel.title}`,
      `Er staat een nieuw conceptartikel klaar in Keystatic:\n\n"${artikel.title}"\n\n` +
        // In GitHub-modus (productie) heeft Keystatic een /branch/<naam>/-segment
        // nodig in de URL; zonder dat geeft de link "Not found".
        `Bekijk en publiceer het (of pas het aan) via:\n${KEYSTATIC_URL}/keystatic/branch/${GITHUB_BRANCH}/collection/artikelen/item/${slug}\n\n` +
        `Het artikel is NIET live totdat je in Keystatic het vinkje "Gepubliceerd" aanzet en opslaat.`,
    );

    return new Response(JSON.stringify({ ok: true, message: `Concept aangemaakt: ${artikel.title}`, slug }), { status: 200 });
  } catch (err) {
    console.error("[blog-generator]", err);
    // Een mislukte run was hiervoor volledig stil: alleen een regel in de
    // Vercel-logs en een 500 die niemand ziet. Het enige signaal was dat de
    // wekelijkse mail uitbleef — niet te onderscheiden van een cron die
    // helemaal niet draaide. Daarom meldt een fout zichzelf nu ook per mail.
    await meldStil(
      "Blogconcept MISLUKT — geen artikel aangemaakt",
      `De wekelijkse blogconceptgenerator is vastgelopen.\n\n` +
        `Foutmelding:\n${(err as Error).message}\n\n` +
        `Er is geen conceptartikel aangemaakt en de wachtrij is niet afgevinkt; ` +
        `het onderwerp staat dus nog klaar voor de volgende run.\n\n` +
        `Logs: Vercel → project assink → Logs, filter op /api/cron/blog-generator.`,
    );
    return new Response(JSON.stringify({ ok: false, message: (err as Error).message }), { status: 500 });
  }
};
