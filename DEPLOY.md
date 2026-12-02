# Deploy — Assink & Schipholt (Vercel + Keystatic GitHub-modus)

> **November 2026: de site verhuist naar de eigen DirectAdmin-server.**
> De website en de formulieren draaien daar als Apache-build
> (`npm run build:apache`, automatisch via `.github/workflows/deploy-apache.yml`).
> Vercel blijft alleen voor Keystatic en de bloggenerator. Het draaiboek,
> `private/config.php` en de testlijst staan in **`apache/README.md`**.
> Wat hieronder over domeinen, formulieren (SMTP/Resend) en livegang op
> Vercel staat, is de situatie vóór de verhuizing en dient nog als noodplan.

Doel: de site op een (staging-)URL zetten zodat het marketingteam via de browser
teksten en foto's kan bewerken. De code is hiervoor al voorbereid:

- Adapter: **Vercel** (`@astrojs/vercel`) — `astro.config.mjs`.
- Node: vastgezet op **22.x** (`package.json` → `engines`).
- Keystatic schakelt **automatisch** naar GitHub-modus zodra de omgevingsvariabele
  `KEYSTATIC_GITHUB_REPO` is ingesteld; lokaal blijft het "local mode".

Alles hieronder zijn stappen die **jij** doet (account/inlog); ik kan ze niet
namens jou uitvoeren. Volgorde:

## 1. Code naar GitHub
De repo is lokaal al geïnitialiseerd met een eerste commit. Maak een lege repo
aan op GitHub (privé mag), bv. `harmax/assink-schipholt`, en push:

```bash
git remote add origin https://github.com/<eigenaar>/<repo>.git
git branch -M main
git push -u origin main
```

## 2. Vercel-project koppelen
1. Ga naar vercel.com → **Add New… → Project** → importeer de GitHub-repo.
2. Framework preset: **Astro** (wordt meestal automatisch herkend).
3. Nog **niet** deployen met defaults — eerst de env-vars (stap 3), of deploy en
   voeg ze daarna toe + redeploy.

## 3. Omgevingsvariabelen op Vercel (Project → Settings → Environment Variables)
De repo staat direct in `keystatic.config.ts`; er is dus GEEN repo-variabele nodig.
| Variabele | Waarde |
|---|---|
| `KEYSTATIC_SECRET` | willekeurige lange string (bv. `openssl rand -hex 32`) |
| `KEYSTATIC_GITHUB_CLIENT_ID` | volgt uit stap 4 |
| `KEYSTATIC_GITHUB_CLIENT_SECRET` | volgt uit stap 4 |
| `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` | volgt uit stap 4 |
| `PUBLIC_GA_ID` | Google Analytics 4 measurement ID, exact in de vorm `G-XXXXXXXXXX`, alleen actief bij `PUBLIC_SITE_LIVE=true`. Wijkt de waarde van die vorm af, dan slaat de build de tag over met een waarschuwing in het buildlog — de pagina blijft dus heel, maar er wordt niets gemeten. Let op: dit is een `PUBLIC_`-variabele, die wordt bij de **build** vastgezet. Wijzigen betekent opnieuw deployen. |
| `ANTHROPIC_API_KEY` | Voor de automatische blogconceptgenerator (zie sectie hieronder) |
| `GITHUB_TOKEN` | Fine-grained GitHub PAT, alleen deze repo, "Contents: Read and write" |
| `CRON_SECRET` | Willekeurige lange string, beveiligt de cron-route |
| `BLOG_NOTIFY_TO` | Optioneel — ontvanger(s) van de blogmelding, standaard `kelvin@twentekracht.nl, l.baas@baas-metaal.nl` |

## 4. Keystatic ↔ GitHub-app koppelen (eenmalig, begeleid in de browser)
1. Open na de eerste deploy `https://<jouw-vercel-url>/keystatic`.
2. Keystatic detecteert GitHub-modus en toont **"Create GitHub App"** — dit
   opent GitHub en maakt automatisch een app aan voor jouw repo.
3. GitHub geeft daarna de **Client ID**, **Client Secret** en de **app-slug**;
   zet die in de Vercel env-vars (stap 3) en **redeploy**.
4. Autoriseer de app op de repo. Klaar: editors loggen nu in via GitHub en elke
   wijziging wordt een commit → Vercel bouwt automatisch opnieuw.

> Tip: geef marketingcollega's **read/write** toegang tot alleen deze repo
> (GitHub → repo → Settings → Collaborators). Ze hebben geen technische kennis
> nodig; ze werken volledig via `/keystatic`.

## 4b. Automatische blogconceptgenerator (optioneel)

Elke maandagochtend (07:00 UTC) haalt een Vercel Cron Job het bovenste
openstaande onderwerp op uit Keystatic → Kennisbank → **Blog-onderwerpen
(wachtrij)**, laat er via de Anthropic API een conceptartikel voor schrijven,
en zet dat concept als nieuwe commit in `src/content/articles/` met
`gepubliceerd: false`. Er verschijnt **geen** pagina op de site totdat iemand
het concept in Keystatic controleert en het vinkje "Gepubliceerd" aanzet.

Benodigd:
1. Vul de wachtrij: Keystatic → Blog-onderwerpen → nieuw item, met een
   concrete instructie (hoe concreter, hoe beter het resultaat).
2. Zet de drie omgevingsvariabelen uit stap 3 (`ANTHROPIC_API_KEY`,
   `GITHUB_TOKEN`, `CRON_SECRET`).
3. Bij een lege wachtrij of een mislukte poging stuurt de route een mailtje
   naar `MAIL_TO` (dezelfde SMTP-instellingen als de formulieren).
4. Handmatig testen kan met:
   `curl -H "Authorization: Bearer <CRON_SECRET>" https://<domein>/api/cron/blog-generator`

## 5. Toegang beperken tijdens staging (optioneel)
Zolang het staging is: zet in Vercel **Deployment Protection** aan (Vercel
Authentication), zodat alleen ingelogde teamleden de site zien.

## Andere host dan Vercel?
Vervang in `astro.config.mjs` alleen de adapter-regel (`vercel()` →
`netlify()` na `npm i @astrojs/netlify`). De rest van de opzet blijft gelijk.

## Draaiboek livegang

De volgorde is belangrijk: DNS pas omzetten als de rest klaarstaat, anders staat
er even een halve site. De DNS-records worden beheerd door **Joey**.

### Stap 0 — vooraf (klaar)
- Build groen, 135 pagina's in NL/EN/DE.
- 12.539 interne links gecontroleerd: geen dode links.
- 301-redirects van alle 59 oude URL's getest op de deploy: 60/60 komen uit op
  een werkende pagina.
- Site staat op `noindex` zolang `PUBLIC_SITE_LIVE` niet op `true` staat.

### Stap 1 — domein toevoegen in Vercel [jij]
Project → **Settings → Domains → Add Domain**:
1. Voeg `assinkschipholt.nl` toe (zonder www). Vercel vraagt dan of je `www`
   ook wilt toevoegen — ja, en zet die op **redirect naar** `assinkschipholt.nl`.
   De huidige site is zonder www geïndexeerd; daarom is dat de primaire variant.
2. Vercel toont daarna de **exacte DNS-waarden**. Neem die letterlijk over.

> **Let op:** de CNAME-waarde is per project uniek (bijvoorbeeld
> `d1d4fc829fe7bc7c.vercel-dns-017.com`). Geef Joey dus de waarden die in
> jullie dashboard staan — niet een waarde uit een handleiding.

### Stap 2 — DNS zetten [Joey]
Joey heeft nodig, letterlijk zoals Vercel ze toont:

| Naam | Type | Waarde | Voor |
|---|---|---|---|
| `@` (root) | A | *IP uit het Vercel-dashboard* | assinkschipholt.nl |
| `www` | CNAME | *projectspecifieke waarde uit het dashboard* | www → redirect |

Bestaande records die blijven werken: laat MX (e-mail) en eventuele TXT-records
voor SPF/DKIM **ongemoeid**. Alleen de A- en CNAME-records voor de website
wijzigen. Wordt dit verkeerd gedaan, dan valt de e-mail uit — dat is het
grootste risico van deze stap.

### Stap 2b — formulieren activeren [jij]
De drie formulieren (hero-offerte, contact, offerte) posten naar
`/api/aanvraag`. Die route verstuurt via **jullie eigen mailserver**, niet via
een externe formulierdienst — klanten sturen tekeningen mee en die horen niet
door een derde partij te lopen.

**Gekozen route: Resend.** De Microsoft 365-route (SMTP AUTH op `info@`) viel
destijds af. Resend biedt gewone SMTP, dus de code hoeft niet aangepast te worden.

> **Correctie (november 2026):** hier stond dat het beheer van de
> `assinkschipholt.nl`-tenant buiten ons bereik lag. Dat klopt niet:
> `assinkschipholt.nl` zit in dezelfde Microsoft 365-tenant als
> `baas-metaal.nl` en `twentekracht.nl` ("Metaalbedrijf Baas B.V."), beheerd
> door Detec. Te controleren via
> `https://login.microsoftonline.com/assinkschipholt.nl/v2.0/.well-known/openid-configuration`:
> de tenant-ID in `issuer` is voor alle drie de domeinen gelijk. Op de eigen
> server verstuurt het formulier daarom via Microsoft 365 (Graph-API), met een
> app-registratie in die tenant; zie `apache/README.md`. Deze Resend-route
> geldt alleen nog voor het formulier op Vercel (noodplan).

**1. Account en domein.** Maak een account op resend.com en voeg onder
**Domains** het subdomein `send.assinkschipholt.nl` toe (niet het rootdomein).
Kies zo mogelijk de EU-regio.

**2. DNS-records naar Joey.** Resend toont drie records. Ze staan allemaal op
het `send`-subdomein of op een DKIM-selector:

| Type | Host | Waarvoor |
|---|---|---|
| MX | `send` | bezorging bij Resend |
| TXT | `send` | SPF |
| TXT | `resend._domainkey.send` | DKIM |

> **Veiligheidscheck:** de MX-record hoort op host `send`, **nooit** op `@`.
> Het MX-record van het rootdomein blijft `assinkschipholt-nl.mail.protection.outlook.com`
> — dat is jullie Microsoft 365-mail. Wordt dat overschreven, dan ligt de
> e-mail eruit. Laat Joey dit expliciet nakijken vóór hij opslaat.

**3. API-sleutel.** Maak onder **API Keys** een sleutel met verzendrechten en
kopieer die (begint met `re_`).

**4. Variabelen in Vercel** → Settings → Environment Variables, **Production**:

| Variabele | Waarde |
|---|---|
| `SMTP_HOST` | `smtp.resend.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | `resend` |
| `SMTP_PASS` | de API-sleutel (`re_…`) |
| `MAIL_TO` | `info@assinkschipholt.nl` |
| `MAIL_FROM` | `website@send.assinkschipholt.nl` |

`MAIL_FROM` moet op het geverifieerde subdomein liggen, anders weigert Resend
de verzending. `MAIL_TO` mag elk adres zijn.

**5. Redeployen** en een testaanvraag doen via het contactformulier.

Grenzen van deze route: een bericht mag maximaal 40 MB zijn inclusief
base64-codering, dus onze bijlagelimiet van 10 MB past ruim. CAD-formaten
(`.dwg`, `.dxf`, `.step`, `.stp`) staan niet op de lijst met geblokkeerde
bestandstypen — die kunnen dus gewoon mee.

Wat er is ingebouwd en getest: verplichte AVG-checkbox met link naar de
privacyverklaring, honeypot- en tijdslotcontrole tegen bots, bestandsupload
(PDF, DWG, DXF, STEP, PNG, JPG; max. 10 MB), `Reply-To` op de aanvrager zodat
antwoorden direct bij de klant komen, en een bedanktpagina in alle drie de
talen. Zonder JavaScript werkt het formulier ook — dan stuurt de server door
naar de bedanktpagina.

> **Belangrijk:** ontbreken de SMTP-variabelen, dan verdwijnt een aanvraag
> **niet** stil. De bezoeker krijgt dan de melding dat het versturen niet lukte,
> met telefoonnummer en e-mailadres erbij. Zo raken jullie geen aanvraag kwijt
> zolang de koppeling nog niet staat.

### Stap 3 — indexering aanzetten [jij]
Zet in Vercel `PUBLIC_SITE_LIVE=true` (Production) en **redeploy**. Controleer
daarna dat de `noindex`-regel weg is:

```bash
curl -s https://assinkschipholt.nl/ | grep -c "noindex"
```

Uitkomst `0` is goed. Staat er `1`, dan is de variabele niet actief of is er
niet opnieuw gedeployd.

### Stap 4 — controleren na livegang
```bash
curl -s -o /dev/null -w "%{http_code}\n" https://assinkschipholt.nl/
curl -s -o /dev/null -w "%{http_code} -> %{redirect_url}\n" https://www.assinkschipholt.nl/
curl -s -o /dev/null -w "%{http_code} -> %{redirect_url}\n" https://assinkschipholt.nl/wat-maakt-een-buislaser-uniek/
```
Verwacht: `200`, een redirect naar de non-www variant, en een redirect van het
oude blogartikel naar `/kennisbank/...`.

### Stap 5 — Search Console [jij]
Verifieer het domein via **DNS** (niet via de metatag van de oude site; die
staat niet in de nieuwe). Dien daarna de sitemap in:
`https://assinkschipholt.nl/sitemap-index.xml`

### Terugdraaien
Gaat er iets mis, dan zet Joey de DNS terug naar de oude host. De oude site
blijft ondertussen ongewijzigd staan, dus terugvallen kost alleen de
DNS-propagatietijd (meestal minuten tot een uur, afhankelijk van de TTL).
Zet de TTL daarom **vóór** de omzetting laag, bijvoorbeeld 300 seconden.

## Zoekmachines: verificatie en IndexNow

**Google Search Console** is via DNS geverifieerd.

**Bing Webmaster Tools** is geverifieerd met `public/BingSiteAuth.xml`. Dat
bestand moet blijven staan: Bing hercontroleert periodiek en trekt de
verificatie in zodra `/BingSiteAuth.xml` een 404 geeft.

**De sitemap** dien je handmatig in bij Bing Webmaster Tools onder Sitemaps:
`https://assinkschipholt.nl/sitemap-index.xml`. Dien de *index* in, niet
`sitemap-0.xml` — Bing volgt de index zelf, en dat blijft goed gaan als er
later een tweede deelsitemap bijkomt. De oude ping-route
(`www.bing.com/ping?sitemap=...`) is afgeschaft en antwoordt met 410 Gone.

**IndexNow** is de opvolger van die ping-route en meldt gewijzigde pagina's
direct aan bij Bing, Yandex en Seznam:

```
npm run indexnow -- https://assinkschipholt.nl/plaatwerk/zetten/
npm run indexnow -- --sitemap        # alles, alleen na een herstructurering
npm run indexnow -- --dry-run <url>  # toont wat er verstuurd zou worden
```

De sleutel staat als `public/<sleutel>.txt` in de repo en is bewust géén
geheim: zoekmachines halen dat bestand op om te controleren dat de melding van
de domeineigenaar komt. Raakt het bestand weg, dan mislukt elke melding met
een 403. Het script controleert vooraf of de bestandsnaam en de inhoud
overeenkomen en of alle URL's bij het eigen domein horen.

Meld bij voorkeur alleen wat daadwerkelijk gewijzigd is. Herhaald de hele
sitemap indienen terwijl er niets veranderde, wegen zoekmachines negatief.

## Nog te doen vóór PUBLIEKE livegang

Bijgewerkt 28 juli 2026. De punten met **[jij]** kan ik niet zelf uitvoeren.

### Blokkerend — moet af vóór livegang
1. **`PUBLIC_SITE_LIVE=true` zetten** op Vercel (Project → Settings →
   Environment Variables), daarna redeployen. Zolang die ontbreekt krijgt élke
   pagina `noindex` — bedoeld om de vercel.app-preview uit Google te houden.
   Vergeet dit niet, anders wordt de nieuwe site niet geïndexeerd.
2. **Domein instellen** [jij] — `assinkschipholt.nl` als **primair** domein en
   `www.assinkschipholt.nl` als **redirect** daarnaartoe (Vercel → Project →
   Settings → Domains). De huidige site is zónder www geïndexeerd; de code
   verwijst daarom overal naar de non-www variant. Deze redirect kan niet in
   `vercel.json`, want die matcht niet op hostnaam.
3. **Formulieren koppelen** (hero-offerte, contact, offerte) aan een
   e-mail-/verzenddienst — ze versturen nu niets. Nodig: bestandsupload,
   spamfilter en een AVG-checkbox met link naar de privacyverklaring (die had
   de oude site wel).
4. **Search Console** [jij] — verificatie via DNS regelen zodat de toegang
   behouden blijft; de metatag van de oude site staat niet in de nieuwe.
   Daarna de nieuwe sitemap indienen: `https://assinkschipholt.nl/sitemap-index.xml`.

### Content-check met de werkvloer
5. **Cijferclaims** laten bevestigen door productie/werkvoorbereiding.
   Bevestigd (19 augustus, via productie):
   - max. stukgewicht is **10 t**, niet 5 t. De homepage stond op 5 t terwijl
     Over ons, Constructies, Offshore en Apparatenbouw al 10 ton noemden;
     de homepage is gelijkgetrokken.
   - plaatdiktes lasersnijden: staal 0,5–25 mm, RVS 0,5–20 mm, aluminium
     0,5–15 mm, gegalvaniseerd staal 0,5–10 mm. Staan in de spectabel van
     /plaatwerk/lasersnijden/.
   - laserbron TruLaser 3040: fiber, 4 kW.

   Nog te bevestigen: `±0,1 mm` zetwerk en `±50 m²` constructieoppervlak (die
   laatste noemde Leonard onwaarschijnlijk). Staan ongewijzigd in NL, EN en DE
   — pas ze op één plek aan in het CMS en het werkt overal door.

   Openstaande vraag: **maximale plaatmaat**. Voor snijden zou 4000 mm passen
   bij de TruLaser 3040, maar zetwerk tot 4000 mm kan niet op de Safan E-Brake
   150-**3100** T3, en zetwerk wordt niet binnen de groep uitbesteed. De 4000 mm
   uit de Plaatweb-/Baas-cijfers is daarom niet zonder meer overgenomen.
6. **Foto van de Trumpf TruLaser 3040** maken [jij]. De Mazak is weg en de
   laserfoto op de huidige site is AI-gegenereerd; die gebruiken we niet.
7. **Drie echte referentieprojecten** met foto en klanttoestemming [jij]. De
   sectie "Recent werk" is van Over ons verwijderd tot die er zijn.
8. **HR-check** [jij]: staat de vacature "junior laser operator" nog open? Die
   staat op het sollicitatieformulier van de huidige site, maar niet in de
   vacaturelijst.
9. **Native-check EN/DE** [jij] — laat de Engelse en Duitse teksten nalezen
   door een klant of contactpersoon in die taal. Zie `TERMINOLOGIE.md` voor de
   gemaakte terminologiekeuzes; dat maakt de check snel.

### Al geregeld (ter controle)
- **301-redirects** van alle 59 oude URL's → nieuwe routes. Mapping staat in
  `src/data/redirects.ts`; `vercel.json` wordt daaruit gegenereerd met
  `npm run gen:redirects` (nodig omdat de oude URL's mét trailing slash zijn
  geïndexeerd). Getest op de deploy: alle 60 komen uit op een werkende pagina.
- **EN/DE-versies** van alle pagina's, met `hreflang` en `x-default` → NL.
- **Kennisbank** met de 4 artikelen van de oude blog.
- **Structured data**: Organization + LocalBusiness (incl. openingstijden en
  KvK), BreadcrumbList, JobPosting bij vacatures, FAQPage bij artikelen.

### Nog open, niet blokkerend
- **Privacyverklaring** is alleen Nederlands; EN/DE verwijzen daarnaartoe.

### Let op bij het testen van deelvoorbeelden
De `og:image`-URL's zijn absoluut en verwijzen naar `https://assinkschipholt.nl`
(het productiedomein), niet naar de vercel.app-preview. Dat is met opzet: bij
livegang moeten ze kloppen. Gevolg: als je nú een preview-link in LinkedIn of
WhatsApp plakt, ziet die geen afbeelding — het domein wijst nog naar de oude
site. Na livegang werkt het direct. Wil je het eerder controleren, gebruik dan
de LinkedIn Post Inspector op de definitieve URL zodra het domein is omgezet.

## Meting formulieren

De site stuurt zelf drie events naar GA4. Dat moet, want de verbeterde meting
van GA4 telt een `form_submit` alleen als de verzending níét is afgebroken, en
onze formulieren roepen `preventDefault()` aan om de bezoeker op de pagina te
houden. `form_start` vuurde wel, `form_submit` niet — vandaar dat GA4 sinds de
livegang van de nieuwe site nul formulieren telde terwijl de aanvragen gewoon
binnenkwamen.

| event | wanneer | parameters |
| --- | --- | --- |
| `generate_lead` | de server heeft een aanvraag aangenomen (`res.ok && data.ok`) | `form_name`: `hero`, `contact` of `offerte` |
| `job_application` | klik op een sollicitatieknop (een `mailto:`-link) | `form_name`: `vacature`, `job_slug`: de vacature |

Beide krijgen er `page_location` en `page_title` bij, gemeten op het moment van
het event zelf en niet op dat van de laatste pageview.

**Waar het vandaan komt**

- `src/utils/analytics.ts` — de enige plek die `gtag` aanroept. Bestaat `gtag`
  niet (preview, dev, een blokkeerder), dan doet de functie niets en gaat de
  pagina gewoon door.
- `src/components/forms/FormExtras.astro` — meldt de aanvraag nadat de server
  heeft bevestigd. Een afgewezen verzending (spamfilter, ontbrekend veld, te
  groot bestand) telt dus niet mee.
- `src/pages/[...lang]/bedankt.astro` — alleen voor bezoekers zónder
  JavaScript. Die worden door de server naar `/bedankt/?van=<soort>` gestuurd
  en de pagina meldt het daar. Met JavaScript komt niemand op die pagina, dus
  dubbeltellen kan niet.
- `src/pages/[...lang]/vacatures/[slug].astro` — de twee sollicitatieknoppen.

**Niet dubbel tellen.** `analytics.ts` houdt per pagina-lading bij wat er al
gemeld is: dubbelklikken, of allebei de sollicitatieknoppen aanraken, levert
één event. De bedanktpagina heeft daarbovenop een `sessionStorage`-zekering,
zodat F5 of de terugknop niets extra's telt. Een `/bedankt/` zonder
`?van=`-parameter (bookmark, ingetikt adres) meldt helemaal niets.

**Spam telt niet mee.** Loopt een inzending vast op de honeypot of op het
tijdslot, dan krijgt de bot wel een "gelukt"-antwoord, maar zonder de
`?van=`-parameter — zo'n inzending kan dus nooit als aanvraag in GA4 belanden.

**Toestemming.** De site heeft geen cookiebanner en geen consent mode. Komt die
er, dan hoeft aan deze code niets te veranderen: `gtag` houdt de gegevens dan
zelf tegen tot er toestemming is, of de tag wordt niet geladen en dan doet
`analytics.ts` niets. Deze opzet omzeilt dus nooit een banner.

**In GA4 zelf** moeten twee dingen eenmalig gezet worden: `generate_lead` als
key event, en `form_name` als custom dimension (scope: event).
