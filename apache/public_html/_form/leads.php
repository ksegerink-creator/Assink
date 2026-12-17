<?php
/**
 * Read-only feed of stored contact requests for the HARMAX Portaal (leads).
 *
 * GET /_form/leads.php?na=<id>&max=<1-100>&sinds=<YYYY-MM-DD>
 *
 * - Only with HTTP Basic auth: the user and password in private/config.php under
 *   'portaal' (no password set = this address is off and answers 404).
 * - Only rows from the MySQL table `aanvragen` (so only when the database is set
 *   up), ascending on id, after `na`, from `sinds` on.
 * - Only the fields of the form: no IP address, no attachment contents (names
 *   and sizes only), no delivery errors. Nothing is written, deleted or logged.
 *
 * The response has the same shape as the WordPress plugin "HARMAX Portaal –
 * leads", so the portal reads it with the same code.
 */

declare(strict_types=1);

namespace Assink\Form;

use PDO;
use Throwable;

const LEADS_MAX = 100;
const LEADS_TEXT = 2000;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

/** @param array<string, mixed> $body */
function leadsAnswer(int $status, array $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** @return array<string, mixed> */
function leadsConfig(): array
{
    $path = (string) ($_SERVER['REDIRECT_ASSINK_FORM_CONFIG'] ?? $_SERVER['ASSINK_FORM_CONFIG'] ?? getenv('ASSINK_FORM_CONFIG') ?: '');
    if ($path === '') {
        $path = dirname(__DIR__, 2) . '/private/config.php';
    }
    if (!is_file($path)) {
        return [];
    }
    $config = require $path;
    return is_array($config) ? $config : [];
}

/** @return array{0:string,1:string} user and password from the Authorization header ('' when absent) */
function leadsCredentials(): array
{
    if (isset($_SERVER['PHP_AUTH_USER'])) {
        return [(string) $_SERVER['PHP_AUTH_USER'], (string) ($_SERVER['PHP_AUTH_PW'] ?? '')];
    }
    // PHP-FPM/CGI: the header only arrives with CGIPassAuth (see _form/.htaccess) or a rewrite.
    $header = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if (stripos($header, 'Basic ') !== 0) {
        return ['', ''];
    }
    $decoded = base64_decode(substr($header, 6), true);
    if ($decoded === false || !str_contains($decoded, ':')) {
        return ['', ''];
    }
    [$user, $password] = explode(':', $decoded, 2);
    return [$user, $password];
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    header('Allow: GET');
    leadsAnswer(405, ['fout' => 'Alleen GET.']);
}

$config = leadsConfig();
$portaal = is_array($config['portaal'] ?? null) ? $config['portaal'] : [];
$expectedUser = (string) ($portaal['gebruiker'] ?? '');
$expectedPassword = (string) ($portaal['wachtwoord'] ?? '');
if ($expectedUser === '' || strlen($expectedPassword) < 32) {
    // Not set up (or a password that is too short): behave as if the address does not exist.
    leadsAnswer(404, ['fout' => 'Niet gevonden.']);
}

$allowedIps = array_filter(array_map('trim', explode(',', (string) ($portaal['ips'] ?? ''))));
if ($allowedIps !== [] && !in_array((string) ($_SERVER['REMOTE_ADDR'] ?? ''), $allowedIps, true)) {
    leadsAnswer(403, ['fout' => 'Geen toegang vanaf dit adres.']);
}

[$user, $password] = leadsCredentials();
// Compare both, always, in constant time.
$ok = hash_equals(hash('sha256', $expectedUser), hash('sha256', $user))
    & hash_equals(hash('sha256', $expectedPassword), hash('sha256', preg_replace('/\s+/', '', $password) ?? ''));
if (!$ok) {
    header('WWW-Authenticate: Basic realm="HARMAX Portaal leads", charset="UTF-8"');
    leadsAnswer(401, ['fout' => 'Geen toegang.']);
}

$na = max(0, (int) ($_GET['na'] ?? 0));
$max = min(LEADS_MAX, max(1, (int) ($_GET['max'] ?? 50)));
$sinds = (string) ($_GET['sinds'] ?? '');
if ($sinds !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $sinds) !== 1) {
    leadsAnswer(400, ['fout' => 'sinds moet JJJJ-MM-DD zijn.']);
}

$db = is_array($config['database'] ?? null) ? $config['database'] : [];
$dsn = trim((string) ($db['dsn'] ?? ''));
if ($dsn === '') {
    leadsAnswer(503, ['fout' => 'Er is geen database ingesteld; aanvragen worden niet opgeslagen.']);
}

try {
    $pdo = new PDO($dsn, (string) ($db['user'] ?? ''), (string) ($db['password'] ?? ''), [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $sql = 'SELECT id, ontvangen_op, taal, soort, naam, bedrijf, email, telefoon, omschrijving, bericht, bewerking, aantal, toelichting, bijlagen
              FROM aanvragen WHERE id > :na' . ($sinds !== '' ? ' AND ontvangen_op >= :sinds' : '') . '
             ORDER BY id ASC LIMIT :limiet';
    $statement = $pdo->prepare($sql);
    $statement->bindValue(':na', $na, PDO::PARAM_INT);
    if ($sinds !== '') {
        $statement->bindValue(':sinds', $sinds . ' 00:00:00');
    }
    $statement->bindValue(':limiet', $max + 1, PDO::PARAM_INT);
    $statement->execute();
    $rows = $statement->fetchAll(PDO::FETCH_ASSOC);
} catch (Throwable $error) {
    error_log('[leads] database unavailable: ' . $error->getMessage());
    leadsAnswer(503, ['fout' => 'De database is niet bereikbaar.']);
}

$more = count($rows) > $max;
$rows = array_slice($rows, 0, $max);
$text = static fn ($value): string => mb_substr(trim((string) ($value ?? '')), 0, LEADS_TEXT);
$forms = ['hero' => 'Snelle aanvraag', 'contact' => 'Contact', 'offerte' => 'Offerteaanvraag'];

$items = array_map(static function (array $r) use ($text, $forms): array {
    $fields = ['Taal' => $text($r['taal'])];
    foreach (['bewerking' => 'Bewerking', 'aantal' => 'Aantal', 'toelichting' => 'Toelichting', 'bijlagen' => 'Bijlagen'] as $column => $label) {
        if (trim((string) ($r[$column] ?? '')) !== '') {
            $fields[$label] = $text($r[$column]);
        }
    }
    $received = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', (string) $r['ontvangen_op'], new \DateTimeZone('UTC'));
    return [
        'id' => (int) $r['id'],
        'ontvangen' => $received ? $received->format('Y-m-d\TH:i:s\Z') : null,
        'formulier' => $forms[(string) $r['soort']] ?? $text($r['soort']),
        'bedrijf' => $text($r['bedrijf']),
        'contact' => $text($r['naam']),
        'email' => $text($r['email']),
        'telefoon' => $text($r['telefoon']),
        'kvk' => '',
        'bericht' => $text(trim((string) ($r['omschrijving'] ?? '') . "\n" . (string) ($r['bericht'] ?? ''))),
        'bron' => (object) [],
        'velden' => $fields,
    ];
}, $rows);

leadsAnswer(200, [
    'inzendingen' => $items,
    'meer' => $more,
    'laatste' => $rows !== [] ? (int) end($rows)['id'] : $na,
]);
