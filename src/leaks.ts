// Sensitive-information detector for HTTP responses. Used on every error response the runner receives,
// so any probe (not just a dedicated one) can reveal internals. Evidence is masked where it is a secret.

export type LeakCategory =
  | 'secret' | 'connection-string' | 'db-schema' | 'sql' | 'internal-package' | 'stack-trace'
  | 'file-path' | 'internal-host' | 'cloud-resource' | 'pii' | 'debug-page' | 'version';
export type LeakSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface LeakHit {
  category: LeakCategory;
  severity: LeakSeverity;
  /** Human label, e.g. "database table name". */
  label: string;
  /** Short evidence snippet; secrets and credentials are masked. */
  evidence: string;
}

export const CATEGORY_TITLE: Record<LeakCategory, string> = {
  secret: 'Secrets and credentials',
  'connection-string': 'Connection strings',
  'db-schema': 'Database schema (tables, columns, constraints)',
  sql: 'SQL statements',
  'internal-package': 'Internal packages and class names',
  'stack-trace': 'Stack traces',
  'file-path': 'Server file-system paths',
  'internal-host': 'Internal hosts and addresses',
  'cloud-resource': 'Cloud resource identifiers',
  pii: 'Personal data',
  'debug-page': 'Debug or framework error pages',
  version: 'Server and framework versions',
};
const RANK: Record<LeakSeverity, number> = { critical: 4, high: 3, medium: 2, low: 1 };
export const maxLeakSeverity = (hits: Array<{ severity: LeakSeverity }>): LeakSeverity => hits.reduce<LeakSeverity>((m, h) => (RANK[h.severity] > RANK[m] ? h.severity : m), 'low');

const clip = (s: string, n = 90): string => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const mask = (s: string): string => (s.length <= 6 ? '***' : `${s.slice(0, 4)}…(${s.length} chars)`);

// Packages that appear in public error messages for harmless reasons or are not "ours".
const PUBLIC_PACKAGE = /^(?:org\.w3|org\.xml|org\.ietf|org\.json|org\.rfc|org\.apache\.commons\.lang)\b/i;

interface Rule {
  re: RegExp;
  category: LeakCategory;
  severity: LeakSeverity;
  label: string;
  /** Build the evidence from the match; default is the whole match. */
  ev?: (m: RegExpMatchArray) => string;
  /** Drop the match when this returns true. */
  skip?: (m: RegExpMatchArray) => boolean;
}

const RULES: Rule[] = [
  // ---- secrets and credentials (critical) ----
  { re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/, category: 'secret', severity: 'critical', label: 'private key', ev: () => 'PEM private key header' },
  { re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, category: 'secret', severity: 'critical', label: 'AWS access key id', ev: (m) => mask(m[0]) },
  { re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/, category: 'secret', severity: 'critical', label: 'GitHub token', ev: (m) => mask(m[0]) },
  { re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/, category: 'secret', severity: 'critical', label: 'Slack token', ev: (m) => mask(m[0]) },
  { re: /\bAIza[0-9A-Za-z_-]{35}\b/, category: 'secret', severity: 'critical', label: 'Google API key', ev: (m) => mask(m[0]) },
  { re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/, category: 'secret', severity: 'high', label: 'JWT in response body', ev: (m) => mask(m[0]) },
  { re: /["']?\b(password|passwd|pwd|secret|client[_-]?secret|api[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key)\b["']?\s*[:=]\s*["']?([^\s"',;}&]{4,})/i, category: 'secret', severity: 'critical', label: 'credential-like value', ev: (m) => `${m[1]}=${mask(m[2])}`, skip: (m) => /^(?:null|none|undefined|true|false|required|invalid|missing|redacted|\*+|x+|string|your[_-].*|<.*>)$/i.test(m[2]) },
  // ---- connection strings (critical) ----
  { re: /\b(jdbc:[a-z0-9]+:|mongodb(?:\+srv)?:\/\/|postgres(?:ql)?:\/\/|mysql:\/\/|mariadb:\/\/|redis:\/\/|rediss:\/\/|amqps?:\/\/|sqlserver:\/\/|mssql:\/\/|ldaps?:\/\/)([^\s"'<>]+)/i, category: 'connection-string', severity: 'critical', label: 'datastore connection string', ev: (m) => `${m[1]}${m[2].replace(/^((?:\/\/)?)[^@/\s]*@/, '$1***:***@').replace(/([?&;](?:password|pwd)=)[^&;]+/i, '$1***')}`.slice(0, 90) },
  // ---- database schema (high) ----
  { re: /relation "([\w.]+)" does not exist/i, category: 'db-schema', severity: 'high', label: 'database table name (PostgreSQL)', ev: (m) => `table ${m[1]}` },
  { re: /Table '([\w.$-]+)' doesn't exist/i, category: 'db-schema', severity: 'high', label: 'database table name (MySQL)', ev: (m) => `table ${m[1]}` },
  { re: /no such table:\s*([\w.]+)/i, category: 'db-schema', severity: 'high', label: 'database table name (SQLite)', ev: (m) => `table ${m[1]}` },
  { re: /Invalid object name '([\w.\[\]]+)'/i, category: 'db-schema', severity: 'high', label: 'database object name (SQL Server)', ev: (m) => `object ${m[1]}` },
  { re: /(?:Unknown column|no such column|column) ['"]([\w.]+)['"](?: of relation ['"]([\w.]+)['"])?(?: in 'field list'| does not exist)/i, category: 'db-schema', severity: 'high', label: 'database column name', ev: (m) => `column ${m[1]}${m[2] ? ` of ${m[2]}` : ''}` },
  { re: /Cannot insert the value NULL into column '([\w]+)', table '([^']+)'/i, category: 'db-schema', severity: 'high', label: 'database column and table', ev: (m) => `${m[2]}.${m[1]}` },
  { re: /violates (unique|foreign key|not-null|check) constraint "([\w]+)"/i, category: 'db-schema', severity: 'high', label: 'database constraint name', ev: (m) => `${m[1]} constraint ${m[2]}` },
  { re: /Duplicate entry '[^']*' for key '([\w.]+)'/i, category: 'db-schema', severity: 'high', label: 'database index name', ev: (m) => `key ${m[1]}` },
  { re: /E11000 duplicate key error (?:collection|index):\s*([\w.$-]+)/i, category: 'db-schema', severity: 'high', label: 'MongoDB collection', ev: (m) => `collection ${m[1]}` },
  { re: /\bschema ["']([\w]+)["']/i, category: 'db-schema', severity: 'medium', label: 'database schema name', ev: (m) => `schema ${m[1]}` },
  { re: /\bORA-\d{5}\b[^\n]{0,60}/i, category: 'db-schema', severity: 'high', label: 'Oracle error' },
  { re: /\b(?:PSQLException|SQLServerException|MySQLSyntaxErrorException|SQLiteException|PG::\w+|psycopg2?\.\w+|sqlalchemy\.exc\.\w+|org\.hibernate\.[\w.]+|javax\.persistence\.\w+|jakarta\.persistence\.\w+|QueryFailedError|SequelizeDatabaseError|PDOException|ActiveRecord::\w+)\b/, category: 'db-schema', severity: 'high', label: 'database driver or ORM exception' },
  { re: /could not (?:execute statement|extract ResultSet)|SQL \[[^\]]{3,}\]/i, category: 'db-schema', severity: 'high', label: 'ORM statement failure' },
  { re: /\b(SELECT\s[\s\S]{1,120}?\sFROM\s+[\w."`\[\]]+|INSERT\s+INTO\s+[\w."`\[\]]+|UPDATE\s+[\w."`\[\]]+\s+SET\b|DELETE\s+FROM\s+[\w."`\[\]]+)/i, category: 'sql', severity: 'high', label: 'SQL statement', ev: (m) => clip(m[1]) },
  { re: /SQLSTATE\[?\w+\]?|You have an error in your SQL syntax|syntax error at or near|unterminated quoted string|unclosed quotation mark/i, category: 'sql', severity: 'high', label: 'SQL error message' },
  // ---- stack traces and internal code (high/medium) ----
  { re: /Traceback \(most recent call last\):|Exception in thread "[^"]*"|\bat\s+[\w.$<>]+\s*\([\w.$]+\.(?:java|kt|scala|cs|groovy):\d+\)|\bat [\w.$]+\([^)]*:\d+:\d+\)|^\s+at\s+(?:async\s+)?[^\n(]{1,80}\s\([^)\n]*:\d+:\d+\)|^\s+at\s+\/[^\n]*:\d+:\d+|\.php on line \d+|#\d+ \/[^\s]+\.php\(\d+\)/m, category: 'stack-trace', severity: 'high', label: 'stack trace' },
  { re: /\bFile "([^"]+\.py)", line \d+/, category: 'stack-trace', severity: 'high', label: 'Python traceback frame', ev: (m) => m[1] },
  { re: /\b((?:java|javax|jakarta|kotlin|scala)\.[a-z]+(?:\.[a-z]+)*\.[A-Z]\w*(?:Exception|Error))\b/, category: 'internal-package', severity: 'medium', label: 'runtime exception class', ev: (m) => m[1] },
  { re: /\b((?:org\.springframework|org\.hibernate|com\.fasterxml|io\.micronaut|io\.quarkus|org\.apache\.[a-z]+|org\.eclipse|com\.sun|sun\.|reactor\.core)[\w.$]*)\b/, category: 'internal-package', severity: 'medium', label: 'framework package', ev: (m) => m[1] },
  { re: /\b((?:com|net|io|de|fr|uk|us|in|ca|au|nl|se|ch|co|biz|info|edu|gov|mil)\.[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){1,5}\.[A-Z][A-Za-z0-9_$]*)\b/, category: 'internal-package', severity: 'medium', label: 'application package and class', ev: (m) => m[1], skip: (m) => PUBLIC_PACKAGE.test(m[1]) },
  { re: /\b((?:org)\.[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){1,5}\.[A-Z][A-Za-z0-9_$]*)\b/, category: 'internal-package', severity: 'medium', label: 'application package and class', ev: (m) => m[1], skip: (m) => PUBLIC_PACKAGE.test(m[1]) },
  { re: /\b(System\.[A-Z]\w*(?:\.[A-Z]\w*)*Exception|Microsoft\.(?:AspNetCore|EntityFrameworkCore)[\w.]*|[A-Z]\w+(?:\.[A-Z]\w+){2,}Exception)\b/, category: 'internal-package', severity: 'medium', label: '.NET namespace or exception', ev: (m) => m[1] },
  { re: /\b((?:Illuminate|Symfony|App|Doctrine)(?:\\[A-Za-z_]+){2,})/, category: 'internal-package', severity: 'medium', label: 'PHP namespace', ev: (m) => m[1] },
  { re: /\b([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*){1,4}\.(?:[A-Z]\w*)?(?:Error|Exception))\b(?=[:(\s])/, category: 'internal-package', severity: 'low', label: 'qualified exception type', ev: (m) => m[1], skip: (m) => /^(?:java|javax|org|com|net|io|System|Microsoft)\./.test(m[1]) },
  // ---- file paths (medium) ----
  { re: /(?:[A-Za-z]:\\(?:[\w .-]+\\)+[\w .-]+|\/(?:home|usr|var|opt|app|srv|etc|Users|workspace|build|data|mnt|root|tmp)\/[\w.@-]+(?:\/[\w.@-]+)+|file:\/\/\/[^\s"']+)/, category: 'file-path', severity: 'medium', label: 'server file-system path', ev: (m) => clip(m[0]) },
  { re: /\/node_modules\/[\w@.-]+(?:\/[\w@.-]+)*/, category: 'file-path', severity: 'medium', label: 'node_modules path', ev: (m) => clip(m[0]) },
  // ---- internal hosts (medium) ----
  { re: /\b(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3})(?::\d+)?\b/, category: 'internal-host', severity: 'medium', label: 'private IP address', ev: (m) => m[0] },
  { re: /\b([a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)*\.(?:internal|corp|intra|intranet|lan|home|local|svc\.cluster\.local|cluster\.local|consul))(?::\d+)?\b/i, category: 'internal-host', severity: 'medium', label: 'internal host name', ev: (m) => m[0] },
  // ---- cloud resources (medium) ----
  { re: /\barn:aws[\w-]*:[\w-]+:[\w-]*:\d{12}:[^\s"',]+/, category: 'cloud-resource', severity: 'medium', label: 'AWS ARN (includes account id)', ev: (m) => clip(m[0]) },
  { re: /\b(?:s3|gs):\/\/[\w.-]{3,}[^\s"']*|\b[\w-]+\.(?:blob|file|queue)\.core\.windows\.net\b|\b[\w-]+\.s3[.-][\w-]*\.?amazonaws\.com\b/, category: 'cloud-resource', severity: 'medium', label: 'storage bucket or account', ev: (m) => clip(m[0]) },
  // ---- personal data (medium) ----
  { re: /\b\d{3}-\d{2}-\d{4}\b/, category: 'pii', severity: 'high', label: 'SSN-formatted value', ev: () => '***-**-**** (SSN pattern)' },
  { re: /\b[A-Za-z0-9._%+-]{1,64}@(?!example\.(?:com|org|net)\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, category: 'pii', severity: 'low', label: 'email address', ev: (m) => `${m[0].slice(0, 2)}***@${m[0].split('@')[1]}` },
  // ---- debug / framework pages (medium) ----
  { re: /Werkzeug Debugger|You're seeing this error because you have <code>DEBUG = True|Whoops! There was an error|Ignition|Symfony Exception|Rack::ShowExceptions|phpinfo\(\)|Server Error in '\/' Application|X-Debug-Token|Django Version:|Request Method:[\s\S]{0,40}Request URL:/i, category: 'debug-page', severity: 'high', label: 'debug or framework error page', ev: (m) => clip(m[0], 40) },
  // ---- versions (low) ----
  { re: /\b(Apache Tomcat|Jetty|nginx|Werkzeug|gunicorn|Kestrel|Express|Spring Boot|Django|Laravel|Phusion Passenger|WEBrick|Sinatra|Puma|Thin|uvicorn|Tornado|Jersey|Netty)[\/( ]\s?v?\d+\.\d+[\w.]*/i, category: 'version', severity: 'low', label: 'server or framework version', ev: (m) => m[0] },
];

const luhn = (digits: string): boolean => {
  let sum = 0; let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) { let d = digits.charCodeAt(i) - 48; if (dbl) { d *= 2; if (d > 9) d -= 9; } sum += d; dbl = !dbl; }
  return sum % 10 === 0;
};

const HEADER_BANNERS = ['server', 'x-powered-by', 'x-aspnet-version', 'x-aspnetmvc-version', 'x-generator', 'x-runtime', 'x-debug-token', 'x-debug-token-link'];

let KNOWN_HOSTS: string[] = [];
/** Hosts that belong to the run itself (the target, its token issuer, the allowed hosts). Naming them in a response is not a leak. */
export function setKnownHosts(hosts: string[]): void { KNOWN_HOSTS = hosts.filter(Boolean); }

export interface ScanOptions {
  /** Host names that are the target itself (echoing them is not a leak). */
  ignoreHosts?: string[];
  /** Categories to ignore (e.g. when scanning a public endpoint's 2xx body, only secrets and PII matter). */
  only?: LeakCategory[];
}

/** Scan a response and return deduplicated findings. Never throws. */
export function scanLeaks(headers: Record<string, string>, body: string, opts: ScanOptions = {}): LeakHit[] {
  const hits = new Map<string, LeakHit>();
  const add = (h: LeakHit) => {
    if (opts.only && !opts.only.includes(h.category)) return;
    if ([...(opts.ignoreHosts ?? []), ...KNOWN_HOSTS].some((x) => x && h.evidence.includes(x))) return;
    const k = `${h.category}|${h.label}|${h.evidence}`;
    if (!hits.has(k)) hits.set(k, h);
  };
  const text = body ?? '';
  for (const r of RULES) {
    const flags = r.re.flags.includes('g') ? r.re.flags : r.re.flags + 'g';
    const re = new RegExp(r.re.source, flags);
    let n = 0;
    for (const m of text.matchAll(re)) {
      if (++n > 5) break;
      if (r.skip?.(m)) continue;
      add({ category: r.category, severity: r.severity, label: r.label, evidence: clip(r.ev ? r.ev(m) : m[0]) });
    }
  }
  // Card numbers: look only at digit runs that are not part of an identifier. UUIDs, long hex ids, decimals and dotted numbers are blanked first, a run
  // must not touch letters, '-', '.' or '_', must start like a card (3-6) and pass the Luhn check. A single hit is low confidence; two or more distinct ones are high.
  const cleaned = text.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, ' ').replace(/\b[0-9a-f]{16,}\b/gi, ' ').replace(/\d+(?:\.\d+)+/g, ' ');
  const cards = new Set<string>();
  for (const m of cleaned.matchAll(/(?<![\w.-])(?:\d[ -]?){12,18}\d(?![\w.-])/g)) {
    const d = m[0].replace(/\D/g, '');
    if (d.length >= 13 && d.length <= 19 && /^[3-6]/.test(d) && luhn(d) && !/^(\d)\1+$/.test(d)) cards.add(d);
  }
  for (const d of [...cards].slice(0, 5)) add({ category: 'pii', severity: cards.size > 1 ? 'high' : 'low', label: cards.size > 1 ? 'payment-card-like number' : 'possible payment-card number (single match, low confidence)', evidence: `${d.slice(0, 4)}…${d.slice(-2)} (${d.length} digits)` });
  for (const h of HEADER_BANNERS) {
    const v = headers[h];
    if (v && (/\d+\.\d+/.test(v) || h.startsWith('x-debug'))) add({ category: h.startsWith('x-debug') ? 'debug-page' : 'version', severity: h.startsWith('x-debug') ? 'medium' : 'low', label: `${h} response header`, evidence: `${h}: ${clip(v, 60)}` });
  }
  // A short path that is only a piece of a longer reported path adds nothing.
  const all = [...hits.values()];
  const kept = all.filter((h) => !(h.category === 'file-path' && all.some((o) => o !== h && o.category === 'file-path' && o.evidence.length > h.evidence.length && o.evidence.includes(h.evidence.replace(/…$/, '')))));
  return kept.sort((a, b) => RANK[b.severity] - RANK[a.severity]);
}

/** One line for a check() result. */
export function describeLeaks(hits: LeakHit[]): string {
  const by = new Map<string, LeakHit[]>();
  for (const h of hits) { if (!by.has(h.category)) by.set(h.category, []); by.get(h.category)!.push(h); }
  return [...by.entries()].map(([c, hs]) => `${CATEGORY_TITLE[c as LeakCategory].toLowerCase()} (${hs.slice(0, 3).map((h) => h.evidence).join('; ')})`).join('; ');
}
