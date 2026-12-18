import { SITE, CONTACT, CERTS, SOCIAL, GROEP } from "@data/site";
import { absUrl, localizePath } from "./paths";
import type { Locale } from "@data/site";

/** Uur + minuut als "HH:MM" voor schema.org; leeg of onleesbaar → fallback. */
function hhmm(h: number | undefined, m: string | undefined, fallback: string): string {
  if (h === undefined || m === undefined) return fallback;
  return `${String(h).padStart(2, "0")}:${m}`;
}

/** Organization + LocalBusiness graph (site-wide). */
export function organizationJsonLd(site: URL | string) {
  const base = (typeof site === "string" ? site : site.href).replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": ["Organization", "LocalBusiness"],
    "@id": `${base}/#organization`,
    name: SITE.name,
    legalName: SITE.legalName,
    url: `${base}/`,
    foundingDate: String(SITE.founded),
    logo: `${base}/logos/as-logo-header.png`,
    telephone: CONTACT.telE164,
    email: CONTACT.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: CONTACT.street,
      postalCode: CONTACT.postalCode,
      addressLocality: CONTACT.city,
      addressRegion: CONTACT.region,
      addressCountry: CONTACT.country,
    },
    geo: { "@type": "GeoCoordinates", latitude: CONTACT.geo.lat, longitude: CONTACT.geo.lng },
    areaServed: "NL",
    // Openingstijden: werkdagen, met de tijden uit de CMS-waarde
    // (bedrijfsgegevens.yaml). Staan die er onleesbaar in, dan blijft de
    // bestaande 08:00-17:00 staan zodat het schema niet leegloopt.
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: hhmm(CONTACT.openingHours?.opensH, CONTACT.openingHours?.opensM, "08:00"),
      closes: hhmm(CONTACT.openingHours?.closesH, CONTACT.openingHours?.closesM, "17:00"),
    },
    // KvK-nummer als officieel identificatienummer.
    identifier: {
      "@type": "PropertyValue",
      propertyID: "KvK",
      value: CONTACT.kvk,
    },
    // Alleen bewerkingen die A&S zelf uitvoert (robotlassen gebeurt binnen de
    // groep bij Baas Metaal en staat hier daarom niet).
    knowsAbout: [
      "Precisieplaatwerk",
      "RVS-bewerking",
      "Constructiewerk",
      "Machinebouw",
      "Buislasersnijden",
      "Laserlassen",
      "Lasersnijden",
    ],
    hasCredential: CERTS.filter((c) => c.startsWith("ISO") || c.startsWith("EN ")),
    sameAs: [SOCIAL.linkedin, SOCIAL.facebook, SOCIAL.instagram].filter(Boolean),
    parentOrganization: { "@type": "Organization", name: GROEP.naam },
  };
}

/** BreadcrumbList for a page given its trail. */
export function breadcrumbJsonLd(
  site: URL | string,
  trail: { label: string; slug: string }[],
  locale: Locale,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: absUrl(site, c.slug, locale),
    })),
  };
}

/** Service schema for a service page. */
export function serviceJsonLd(
  site: URL | string,
  opts: { name: string; description: string; slug: string; locale: Locale },
) {
  const base = (typeof site === "string" ? site : site.href).replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: opts.name,
    description: opts.description,
    url: base + localizePath(opts.slug, opts.locale),
    provider: { "@id": `${base}/#organization` },
    areaServed: "NL",
  };
}

/**
 * FAQPage schema. Alleen aanroepen als dezelfde vragen ook zichtbaar op de
 * pagina staan: Google verwacht dat structured data beschrijft wat de bezoeker
 * ziet.
 */
export function faqJsonLd(faq: { vraag: string; antwoord: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.vraag,
      acceptedAnswer: { "@type": "Answer", text: f.antwoord },
    })),
  };
}

/**
 * Article schema for a kennisbank artikel.
 * `authorName` blijft leeg totdat er een echte auteur (naam + functie) wordt
 * aangeleverd — tot die tijd staat de Organization zelf als auteur, wat voor
 * Article-schema een geldige, niet-verzonnen waarde is.
 */
export function articleJsonLd(
  site: URL | string,
  article: { headline: string; description: string; datePublished: string; image?: string; authorName?: string },
) {
  const base = (typeof site === "string" ? site : site.href).replace(/\/+$/, "");
  const org = { "@id": `${base}/#organization` };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.headline,
    description: article.description,
    datePublished: article.datePublished,
    ...(article.image ? { image: article.image } : {}),
    publisher: org,
    author: article.authorName ? { "@type": "Person", name: article.authorName } : org,
  };
}

/** JobPosting schema for a vacancy. */
/**
 * Google for Jobs accepteert alleen vaste waarden voor employmentType. In het
 * CMS staat leesbare tekst per taal ("Fulltime", "Vollzeit", "Oproepkracht");
 * die zetten we hier om. Onbekend → OTHER, zodat de data geldig blijft.
 */
const DIENSTVERBAND: Record<string, string> = {
  fulltime: "FULL_TIME",
  vollzeit: "FULL_TIME",
  parttime: "PART_TIME",
  deeltijd: "PART_TIME",
  teilzeit: "PART_TIME",
  stage: "INTERN",
  internship: "INTERN",
  praktikum: "INTERN",
  oproepkracht: "TEMPORARY",
  oncall: "TEMPORARY",
  aushilfe: "TEMPORARY",
  vakantiewerk: "TEMPORARY",
  tijdelijk: "TEMPORARY",
  temporary: "TEMPORARY",
  befristet: "TEMPORARY",
  freelance: "CONTRACTOR",
  zzp: "CONTRACTOR",
};

export function googleDienstverband(tekst?: string): string {
  if (!tekst) return "FULL_TIME";
  const sleutel = tekst.toLowerCase().replace(/[^a-z]/g, "");
  return DIENSTVERBAND[sleutel] ?? "OTHER";
}

export function jobPostingJsonLd(
  site: URL | string,
  job: {
    title: string;
    /** Volledige vacaturetekst als HTML; Google eist taken, profiel en voorwaarden. */
    description: string;
    employmentType?: string;
    datePosted: string;
    validThrough?: string;
    /** Canonieke URL van de vacaturepagina. */
    url?: string;
    /** Slug van de vacature, voor identifier.value. */
    slug?: string;
    /** Alleen true als er op de pagina zelf gesolliciteerd kan worden. */
    directApply?: boolean;
    salaris?: { min?: number; max?: number; per: "maand" | "uur" };
  },
) {
  const base = (typeof site === "string" ? site : site.href).replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description,
    employmentType: googleDienstverband(job.employmentType),
    datePosted: job.datePosted,
    ...(job.validThrough ? { validThrough: job.validThrough } : {}),
    ...(job.url ? { url: job.url } : {}),
    ...(job.slug
      ? {
          identifier: {
            "@type": "PropertyValue",
            name: SITE.legalName,
            value: job.slug,
          },
        }
      : {}),
    // Google: alleen meegeven als het ook klopt. Loopt solliciteren via een
    // mailto of een andere site, dan is het geen directe sollicitatie en laten
    // we het veld weg in plaats van false te sturen.
    ...(job.directApply ? { directApply: true } : {}),
    ...(job.salaris && (job.salaris.min || job.salaris.max)
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: "EUR",
            value: {
              "@type": "QuantitativeValue",
              ...(job.salaris.min ? { minValue: job.salaris.min } : {}),
              ...(job.salaris.max ? { maxValue: job.salaris.max } : {}),
              unitText: job.salaris.per === "uur" ? "HOUR" : "MONTH",
            },
          },
        }
      : {}),
    // Verwijst naar het organisatieknooppunt dat elke pagina meekrijgt, en
    // herhaalt name, sameAs en logo: Google leest de JobPosting los van de
    // rest van de pagina en heeft die velden zelf nodig.
    hiringOrganization: {
      "@type": "Organization",
      "@id": `${base}/#organization`,
      name: SITE.legalName,
      sameAs: SITE.url,
      logo: `${base}/logos/as-logo-header.png`,
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        streetAddress: CONTACT.street,
        postalCode: CONTACT.postalCode,
        addressLocality: CONTACT.city,
        // Google for Jobs meldt het ontbreken als probleem in Search Console.
        ...(CONTACT.region ? { addressRegion: CONTACT.region } : {}),
        addressCountry: CONTACT.country,
      },
    },
  };
}
