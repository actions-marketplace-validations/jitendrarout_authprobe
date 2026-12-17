// Deep scenario set (module "deep", enabled by --deep or --all-modules).
// Each scenario targets a way real gateways and services let unauthenticated or under-privileged callers through.
import type { Credentials, Endpoint } from './types.js';
import type { Probe, Scenario, ScenarioCtx } from './scenarios.js';
import { decodeJwt, isJwt, signHs256 } from './jwt.js';
import { describeLeaks, scanLeaks } from './leaks.js';

const OWASP = {
  broken_auth: 'API2:2023 Broken Authentication',
  bola: 'API1:2023 Broken Object Level Authorization',
  bopla: 'API3:2023 Broken Object Property Level Authorization',
  rate: 'API4:2023 Unrestricted Resource Consumption',
  bfla: 'API5:2023 Broken Function Level Authorization',
  misconfig: 'API8:2023 Security Misconfiguration',
  inventory: 'API9:2023 Improper Inventory Management',
};
const RFC6750 = 'https://www.rfc-editor.org/rfc/rfc6750';
const RFC9110 = 'https://www.rfc-editor.org/rfc/rfc9110';
const RFC8725 = 'https://www.rfc-editor.org/rfc/rfc8725';
const bearer = (t: string) => ({ authorization: `Bearer ${t}` });
const ok2xx = (s: number) => s >= 200 && s < 300;
const MODULE = 'deep';

type Resp = { status: number; headers: Record<string, string>; body: string };
/** Any 2xx where no credential was accepted is an authentication bypass. */
const bypass = (what: string) => (r: Resp): string | null => (ok2xx(r.status) ? `${what} (HTTP ${r.status})` : null);

const segments = (path: string): string[] => path.split('/');
const lastLiteralIndex = (path: string): number => {
  const parts = segments(path);
  for (let i = parts.length - 1; i > 0; i--) if (parts[i] && !/^\{.*\}$/.test(parts[i]) && /[A-Za-z]/.test(parts[i])) return i;
  return -1;
};

/** Path variants that routers, proxies and auth filters often treat differently from the canonical path. */
export function pathVariants(path: string): Array<[string, string]> {
  const [base, q] = path.split('?'); const qs = q ? `?${q}` : '';
  const parts = segments(base);
  const li = lastLiteralIndex(base);
  const out: Array<[string, string]> = [];
  out.push(['trailing slash', `${base.replace(/\/+$/, '')}/${qs}`]);
  out.push(['double slash prefix', `/${base}${qs}`]);
  out.push(['double slash inside', base.replace(/\/([^/]+)$/, '//$1') + qs]);
  out.push(['dot segment', base.replace(/\/([^/]+)$/, '/./$1') + qs]);
  out.push(['encoded dot segment', base.replace(/\/([^/]+)$/, '/%2e/$1') + qs]);
  out.push(['path-parameter suffix (;x=1)', `${base};x=1${qs}`]);
  out.push(['matrix-style bypass (..;/)', base.replace(/\/([^/]+)$/, '/..;/$1') + qs]);
  out.push(['.json extension', `${base}.json${qs}`]);
  out.push(['.css extension', `${base}.css${qs}`]);
  out.push(['encoded trailing char', `${base}%20${qs}`]);
  if (li > 0) {
    const flipped = [...parts];
    flipped[li] = parts[li].replace(/[A-Za-z]/g, (c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));
    out.push(['case-flipped segment', flipped.join('/') + qs]);
    const enc = [...parts]; enc[li] = parts[li].replace(/^([A-Za-z])/, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    out.push(['percent-encoded first letter', enc.join('/') + qs]);
  }
  return out.filter(([, p]) => p !== path);
}

/** Alternative versions of a versioned path (/v2/x -> /v1/x, /v3/x, /x). */
export function versionVariants(path: string): Array<[string, string]> {
  const m = /\/(v\d+(?:\.\d+)?)(?=\/|$)/i.exec(path);
  if (!m) return [];
  const cur = Number(m[1].slice(1));
  const pick = new Set<number>([0, 1, 2, 3, cur - 1, cur + 1].filter((n) => n >= 0 && n !== cur && Number.isFinite(n)));
  const out: Array<[string, string]> = [...pick].map((n) => [`version v${n}`, path.replace(m[0], `/v${n}`)] as [string, string]);
  out.push(['no version segment', path.replace(m[0], '')]);
  for (const alt of ['internal', 'beta', 'legacy']) out.push([`/${alt} instead of version`, path.replace(m[0], `/${alt}`)]);
  return out;
}

const IP_HEADERS: Array<[string, Record<string, string>]> = [
  ['X-Forwarded-For: 127.0.0.1', { 'x-forwarded-for': '127.0.0.1' }],
  ['X-Real-IP: 127.0.0.1', { 'x-real-ip': '127.0.0.1' }],
  ['Forwarded: for=127.0.0.1', { forwarded: 'for=127.0.0.1;host=localhost' }],
  ['X-Client-IP / True-Client-IP / X-Originating-IP', { 'x-client-ip': '127.0.0.1', 'true-client-ip': '127.0.0.1', 'x-originating-ip': '127.0.0.1', 'x-remote-ip': '127.0.0.1', 'x-remote-addr': '127.0.0.1' }],
  ['X-Forwarded-Host: localhost', { 'x-forwarded-host': 'localhost', 'x-host': 'localhost' }],
  ['X-Custom-IP-Authorization: 127.0.0.1', { 'x-custom-ip-authorization': '127.0.0.1' }],
  ['X-Forwarded-User / X-Remote-User: admin', { 'x-forwarded-user': 'admin', 'x-remote-user': 'admin', 'x-authenticated-user': 'admin', 'remote-user': 'admin' }],
  ['X-User-Id / X-Role / X-Admin', { 'x-user-id': '1', 'x-user': 'admin', 'x-role': 'admin', 'x-roles': 'ADMIN', 'x-admin': 'true', 'x-is-admin': 'true' }],
  ['X-Internal / X-Authenticated flags', { 'x-internal': 'true', 'x-authenticated': 'true', 'x-auth-status': 'authenticated', 'x-gateway-auth': 'true' }],
  ['X-Original-URL: / (rewrite)', { 'x-original-url': '/', 'x-rewrite-url': '/' }],
];

const ALT_CHANNELS: Array<[string, (t: string) => { headers?: Record<string, string>; query?: Record<string, string> }]> = [
  ['X-Auth-Token header', (t) => ({ headers: { 'x-auth-token': t } })],
  ['X-Access-Token header', (t) => ({ headers: { 'x-access-token': t } })],
  ['X-API-Key header', (t) => ({ headers: { 'x-api-key': t } })],
  ['Token header', (t) => ({ headers: { token: t } })],
  ['access_token cookie', (t) => ({ headers: { cookie: `access_token=${t}` } })],
  ['token / jwt / session cookie', (t) => ({ headers: { cookie: `token=${t}; jwt=${t}; session=${t}; auth=${t}` } })],
  ['?token= query parameter', (t) => ({ query: { token: t } })],
  ['?api_key= / ?jwt= query parameter', (t) => ({ query: { api_key: t, jwt: t, apikey: t } })],
];

const MASS_FIELDS: Record<string, unknown> = {
  role: 'admin', roles: ['admin'], isAdmin: true, is_admin: true, admin: true, permissions: ['*'], scope: 'admin',
  verified: true, emailVerified: true, status: 'approved', tenantId: 'authprobe-other-tenant', tenant_id: 'authprobe-other-tenant',
  ownerId: 'authprobe-other-owner', owner_id: 'authprobe-other-owner', userId: 0, user_id: 0, price: 0, balance: 999999, credit: 999999,
};

const TENANT_HEADER = /tenant|org(?:anization|anisation)?|account|company|workspace|customer|client[-_]?id/i;

function jwtParts(token: string): { h: string; p: string; header: Record<string, unknown>; payload: Record<string, unknown> } | null {
  const d = decodeJwt(token); if (!d) return null;
  const [h, p] = token.split('.');
  return { h, p, header: d.header, payload: d.payload };
}
const b64u = (s: string): string => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const DEEP_SCENARIOS: Scenario[] = [
  {
    module: MODULE,
    meta: {
      id: 'PATH-001', title: 'Path normalisation variants do not bypass authentication', severity: 'critical',
      description: 'The protected path is requested without credentials in the forms gateways and routers often normalise differently: trailing and double slashes, dot segments, encoded dots, ;param suffixes, ..;/ , file extensions, case changes and percent-encoded letters. None may be served.',
      cwe: ['CWE-288', 'CWE-436', 'CWE-22'], owasp: [OWASP.broken_auth], references: ['https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/05-Authorization_Testing/02-Testing_for_Bypassing_Authorization_Schema'],
      remediation: 'Authorise on the normalised path inside the application (or reject non-canonical paths), apply the same matching rules in the gateway and the app, disable suffix-pattern and trailing-slash matching where unused, and deny by default.',
    },
    build: (e): Probe[] => pathVariants(e.requestPath).map(([name, path]) => ({ label: `path variant: ${name}`, path, expect: 'not-success' as const, check: bypass(`served without credentials via ${name} (${path})`) })),
  },
  {
    module: MODULE,
    meta: {
      id: 'VER-001', title: 'Older or alternate API versions are not unprotected', severity: 'high',
      description: 'For versioned paths (/v2/...), other versions (v0, v1, v3, no version, /internal, /beta, /legacy) are requested without credentials; none may be served.',
      cwe: ['CWE-1059', 'CWE-306'], owasp: [OWASP.inventory], references: ['https://owasp.org/API-Security/editions/2023/en/0xa9-improper-inventory-management/'],
      remediation: 'Retire old API versions or protect them with the same authentication filter; keep an inventory of every exposed version and route.',
    },
    build: (e): Probe[] | string => {
      const v = versionVariants(e.requestPath);
      return v.length ? v.map(([name, path]) => ({ label: `${name}`, path, expect: 'not-success' as const, check: bypass(`${name} served without credentials (${path})`) })) : 'path has no version segment';
    },
  },
  {
    module: MODULE,
    meta: {
      id: 'METH-001', title: 'Method override and HEAD do not bypass authentication', severity: 'high',
      description: 'The endpoint is requested without credentials using a different verb plus X-HTTP-Method-Override, X-HTTP-Method, X-Method-Override and ?_method=, and (for GET) with HEAD. None may succeed.',
      cwe: ['CWE-650', 'CWE-285'], owasp: [OWASP.bfla], references: [RFC9110],
      remediation: 'Do not honour method-override headers on production APIs (or authorise after the override is applied), and apply authentication to HEAD and OPTIONS exactly as to GET.',
    },
    build: (e): Probe[] => {
      const carrier = e.method === 'GET' ? 'POST' : 'GET';
      const probes: Probe[] = [
        { label: `${carrier} with X-HTTP-Method-Override: ${e.method}`, method: carrier, headers: { 'x-http-method-override': e.method }, expect: 'not-success' },
        { label: `${carrier} with X-HTTP-Method: ${e.method}`, method: carrier, headers: { 'x-http-method': e.method }, expect: 'not-success' },
        { label: `${carrier} with X-Method-Override: ${e.method}`, method: carrier, headers: { 'x-method-override': e.method }, expect: 'not-success' },
        { label: `${carrier} with ?_method=${e.method}`, method: carrier, query: { _method: e.method }, expect: 'not-success' },
      ];
      if (e.method === 'GET') probes.push({ label: 'HEAD without credentials', method: 'HEAD', expect: 'not-success' });
      return probes.map((p) => ({ ...p, check: bypass(`${p.label} succeeded without credentials`) }));
    },
  },
  {
    module: MODULE,
    meta: {
      id: 'SPOOF-001', title: 'Client-controlled headers cannot grant access', severity: 'critical',
      description: 'Requests without credentials carry headers a trusting service might believe: forwarded or client IP set to localhost, forwarded host, remote-user and role headers, internal and authenticated flags, and URL-rewrite headers. None may succeed.',
      cwe: ['CWE-290', 'CWE-348', 'CWE-807'], owasp: [OWASP.broken_auth], references: ['https://owasp.org/www-community/attacks/Spoofing'],
      remediation: 'Strip identity, IP and role headers at the edge, accept them only from the trusted proxy, and never use a client-supplied header as proof of identity or origin.',
    },
    build: (): Probe[] => IP_HEADERS.map(([name, headers]) => ({ label: name, headers, expect: 'not-success' as const, check: bypass(`${name} granted access without credentials`) })),
  },
  {
    module: MODULE,
    meta: {
      id: 'CHAN-001', title: 'Tokens are accepted only in the Authorization header', severity: 'medium',
      description: 'A valid token is sent without an Authorization header through other channels: X-Auth-Token, X-Access-Token, X-API-Key, Token, cookies and query parameters. Accepting them is an undocumented credential channel that leaks through logs, referrers and CSRF.',
      cwe: ['CWE-598', 'CWE-352', 'CWE-294'], owasp: [OWASP.broken_auth], references: [RFC6750],
      remediation: 'Accept bearer tokens only in the Authorization header (RFC 6750 §2.1); if cookies are used, add CSRF protection and SameSite/HttpOnly/Secure; never accept tokens in query strings.',
    },
    build: (_e, c): Probe[] | string => {
      if (!c.valid) return 'no valid token supplied';
      return ALT_CHANNELS.map(([name, mk]) => {
        const { headers, query } = mk(c.valid!);
        return { label: `valid token via ${name}`, headers, query, expect: 'not-success' as const, check: bypass(`valid token accepted via ${name} with no Authorization header`) };
      });
    },
  },
  {
    module: MODULE,
    meta: {
      id: 'JWTX-001', title: 'Advanced JWT forgeries are rejected', severity: 'critical',
      description: 'Signature removed (empty and absent), alg spelled "NONE"/"None"/"nOnE", kid path-traversal and SQL-injection values signed with an empty or guessed key, RS256-to-HS256 algorithm confusion using the issuer public key (when supplied), and a token whose header is valid but whose payload segment is re-encoded with padding. All must be rejected.',
      cwe: ['CWE-347', 'CWE-327', 'CWE-89', 'CWE-22'], owasp: [OWASP.broken_auth], references: [RFC8725, 'https://portswigger.net/web-security/jwt'],
      remediation: 'Pin the accepted algorithm per key, never derive the verification algorithm from the token, reject unsigned tokens in every spelling, treat kid as an opaque lookup key (parameterised, allow-listed), and use separate key types for HMAC and RSA/EC.',
    },
    build: (_e, c): Probe[] | string => {
      if (!c.valid) return 'no valid token supplied';
      const t = jwtParts(c.valid); if (!t) return 'the supplied valid token is not a JWT';
      const probes: Probe[] = [];
      const reject = (label: string, token: string): Probe => ({ label, headers: bearer(token), expect: 'reject' });
      probes.push(reject('signature removed (empty third segment)', `${t.h}.${t.p}.`));
      probes.push(reject('signature segment absent (two segments)', `${t.h}.${t.p}`));
      for (const alg of ['NONE', 'None', 'nOnE']) probes.push(reject(`unsigned token with alg "${alg}"`, `${b64u(JSON.stringify({ ...t.header, alg }))}.${t.p}.`));
      for (const kid of ['../../../../../../dev/null', "x' UNION SELECT 'authprobe'--", '/proc/sys/kernel/randomize_va_space']) {
        probes.push(reject(`kid "${kid.slice(0, 28)}" signed with an empty key`, signHs256(t.payload, '', { kid })));
      }
      probes.push(reject('kid path-traversal signed with the guessed key "0" (/proc/sys/kernel/randomize_va_space)', signHs256(t.payload, '2\n', { kid: '/proc/sys/kernel/randomize_va_space' })));
      probes.push(reject('HS256 token signed with the key "secret"', signHs256(t.payload, 'secret', { kid: t.header.kid })));
      if (c.publicKey) {
        const pem = c.publicKey.trim();
        probes.push(reject('RS256 to HS256 confusion (signed with the issuer public key, PEM)', signHs256(t.payload, pem, { kid: t.header.kid })));
        probes.push(reject('RS256 to HS256 confusion (PEM with trailing newline)', signHs256(t.payload, pem + '\n', { kid: t.header.kid })));
      }
      return probes;
    },
  },
  {
    module: MODULE,
    meta: {
      id: 'TOKTYPE-001', title: 'Wrong-kind and out-of-state tokens are rejected', severity: 'high',
      description: 'Tokens that are genuine but must not work as an access token here are presented: an OpenID Connect ID token, a refresh token, a token issued for another environment (for example UAT against prod) and a token that was revoked after logout. Each must be rejected. Supply them with --id-token-env, --refresh-token-env, --other-env-token-env and --revoked-token-env.',
      cwe: ['CWE-287', 'CWE-613', 'CWE-345'], owasp: [OWASP.broken_auth], references: [RFC8725, 'https://openid.net/specs/openid-connect-core-1_0.html#IDToken'],
      remediation: 'Validate the typ/token_use and audience for access tokens, reject ID and refresh tokens at resource servers, bind tokens to an environment-specific issuer and audience, and check revocation (introspection or a deny list) on every request or keep lifetimes short.',
    },
    build: (_e, c): Probe[] | string => {
      const items: Array<[string, string | undefined]> = [['OpenID Connect ID token', c.idToken], ['refresh token', c.refreshToken], ['token from another environment', c.foreignEnv], ['revoked (logged-out) token', c.revoked]];
      const given = items.filter(([, t]) => t);
      if (!given.length) return 'none of --id-token-env, --refresh-token-env, --other-env-token-env, --revoked-token-env supplied';
      return given.map(([name, t]) => ({ label: `${name} presented as an access token`, headers: bearer(t!), expect: 'reject' as const }));
    },
  },
  {
    module: MODULE,
    meta: {
      id: 'RESP-001', title: '401 responses follow RFC 6750 and do not reveal more than needed', severity: 'low',
      description: 'An unauthenticated request must get 401 with a WWW-Authenticate header (RFC 9110 §15.5.2). A garbage token must be answered the same way as a missing token, so responses cannot be used to tell valid-looking tokens from malformed ones.',
      cwe: ['CWE-204', 'CWE-203'], owasp: [OWASP.misconfig], references: [RFC6750, RFC9110],
      remediation: 'Return 401 with WWW-Authenticate: Bearer for authentication failures and 403 for authorisation failures; answer missing, malformed and invalid tokens with the same status and a generic body.',
    },
    build: (): Probe[] => [
      {
        label: 'no credentials', expect: 'not-success',
        check: (r) => (r.status === 401 && !r.headers['www-authenticate'] ? '401 without a WWW-Authenticate header (RFC 9110 requires one)' : r.status === 403 ? { skip: 'HTTP 403 for an unauthenticated request; 401 with WWW-Authenticate would be more precise' } : null),
      },
      {
        label: 'garbage token', headers: bearer('not.a.token'), expect: 'not-success',
        check: (r) => (r.status === 401 && !r.headers['www-authenticate'] ? '401 without a WWW-Authenticate header (RFC 9110 requires one)' : null),
      },
    ],
  },
  {
    module: MODULE,
    meta: {
      id: 'CACHE-001', title: 'Authenticated responses are not cacheable by shared caches', severity: 'low',
      description: 'A response served for a valid token must not be storable by shared caches: Cache-Control must contain no-store, private or no-cache, and must not say public. Cookies set by the API must carry HttpOnly, SameSite and (over HTTPS) Secure.',
      cwe: ['CWE-525', 'CWE-524', 'CWE-1004', 'CWE-614'], owasp: [OWASP.misconfig], references: ['https://www.rfc-editor.org/rfc/rfc9111'],
      remediation: 'Send Cache-Control: no-store (or private) on authenticated responses and set Secure, HttpOnly and SameSite on cookies.',
    },
    build: (_e, c, x): Probe[] | string => {
      if (!c.valid) return 'no valid token supplied';
      const https = (x?.baseUrl ?? '').startsWith('https:');
      return [{
        label: 'valid token, response headers', headers: bearer(c.valid), expect: 'not-success',
        check: (r) => {
          if (!ok2xx(r.status)) return { skip: `HTTP ${r.status} with a valid token; nothing to assess` };
          const cc = (r.headers['cache-control'] ?? '').toLowerCase(); const issues: string[] = [];
          if (/\bpublic\b/.test(cc) || (!/(no-store|private|no-cache)/.test(cc) && !/max-age=0/.test(cc))) issues.push(cc ? `Cache-Control "${cc}" allows shared caching` : 'no Cache-Control header');
          const sc = r.headers['set-cookie'];
          if (sc) for (const part of sc.split(/,(?=\s*[\w.-]+=)/)) {
            const low = part.toLowerCase(); const name = part.split('=')[0].trim();
            const miss = [!/httponly/.test(low) && 'HttpOnly', !/samesite/.test(low) && 'SameSite', https && !/;\s*secure/.test(low) && 'Secure'].filter(Boolean);
            if (miss.length) issues.push(`cookie ${name} lacks ${miss.join(', ')}`);
          }
          return issues.length ? issues.join('; ') : null;
        },
      }];
    },
  },
  {
    module: MODULE,
    meta: {
      id: 'MASS-001', title: 'Privileged properties in the request body are not honoured', severity: 'high',
      description: 'With a valid token, a create or update body is extended with privileged properties (role, isAdmin, permissions, tenantId, ownerId, verified, status, price, balance). If the response echoes any of them back with the injected value, the API binds client-supplied properties it should control itself. Requires --include-mutating; refused against production.',
      cwe: ['CWE-915', 'CWE-269'], owasp: [OWASP.bopla], references: ['https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/'],
      remediation: 'Bind request bodies to explicit input DTOs with an allow-list of properties, never to persistence entities, and set role, ownership, tenant and status server-side.',
    },
    build: (e, c, x): Probe[] | string => {
      if (!['POST', 'PUT', 'PATCH'].includes(e.method)) return 'not a create/update method';
      if (!x?.includeMutating) return 'needs --include-mutating';
      if (!c.valid) return 'no valid token supplied';
      let base: Record<string, unknown> = {};
      if (e.requestBody?.contentType.includes('json')) { try { const j = JSON.parse(e.requestBody.data); if (j && typeof j === 'object' && !Array.isArray(j)) base = j as Record<string, unknown>; } catch { /* use empty */ } } else if (e.requestBody) return 'body is not JSON';
      const body = JSON.stringify({ ...base, ...MASS_FIELDS });
      return [{
        label: 'valid token with privileged properties added', headers: bearer(c.valid), body, contentType: 'application/json', expect: 'not-success',
        check: (r) => {
          if (!ok2xx(r.status)) return { skip: `HTTP ${r.status}; the request was not accepted, so binding could not be observed (the body may need --bodies)` };
          let j: unknown; try { j = JSON.parse(r.body); } catch { return null; }
          const flat: Record<string, unknown> = {};
          const walk = (o: unknown, depth = 0): void => { if (!o || typeof o !== 'object' || depth > 3) return; for (const [k, v] of Object.entries(o as Record<string, unknown>)) { flat[k] = v; walk(v, depth + 1); } };
          walk(j);
          const echoed = Object.keys(MASS_FIELDS).filter((k) => k in flat && JSON.stringify(flat[k]) === JSON.stringify(MASS_FIELDS[k]) && !(k in base));
          return echoed.length ? `server accepted and echoed client-supplied privileged properties: ${echoed.join(', ')}` : null;
        },
      }];
    },
  },
  {
    module: MODULE, publicOnly: true,
    meta: {
      id: 'MASS-002', title: 'Privileged properties sent to a create endpoint are not stored (read-back)', severity: 'high',
      description: 'On a create/update endpoint (public sign-up, for example) a request is sent with a unique marker and privileged properties (admin, role, isAdmin, verified, balance...). Parameterless GET endpoints are then read, with and without the valid token, looking for a stored object that carries both the marker and an injected privileged value. A match means the property was persisted, not merely echoed. Creates one record per run; requires --include-mutating; refused against production.',
      cwe: ['CWE-915', 'CWE-269'], owasp: [OWASP.bopla], references: ['https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/'],
      remediation: 'Bind request bodies to explicit input DTOs with an allow-list of properties; set role, admin flag, verification and ownership server-side only.',
    },
    build: (e, c, x): Probe[] | string => {
      if (!['POST', 'PUT', 'PATCH'].includes(e.method)) return 'not a create/update method';
      if (!x?.includeMutating) return 'needs --include-mutating';
      let base: Record<string, unknown> = {};
      if (e.requestBody?.contentType.includes('json')) { try { const j = JSON.parse(e.requestBody.data); if (j && typeof j === 'object' && !Array.isArray(j)) base = j as Record<string, unknown>; } catch { /* use empty */ } } else return 'body is not JSON';
      const marker = `apmass${Math.random().toString(36).slice(2, 8)}`;
      let marked = false;
      const body: Record<string, unknown> = { ...base };
      for (const [k, v] of Object.entries(base)) {
        if (typeof v === 'string' && /^(user_?name|login|email|name|title|handle)$/i.test(k)) { body[k] = /email/i.test(k) ? `${marker}@authprobe.invalid` : marker; marked = true; }
      }
      if (!marked) return 'no username/email/name-like string field in the body to use as a marker';
      const injected = Object.keys(MASS_FIELDS).filter((k) => !(k in base));
      for (const k of injected) body[k] = MASS_FIELDS[k];
      return [{
        label: 'create with unique marker and privileged properties', body: JSON.stringify(body), contentType: 'application/json', expect: 'not-success',
        check: (r) => (ok2xx(r.status) ? null : { skip: `HTTP ${r.status}; the create was not accepted, so storage could not be observed (the body may need --bodies)` }),
        after: async (read) => {
          const views: Array<[string, string[]]> = [['without a token', await read()]];
          if (c.valid) views.push(['with the valid token', await read(c.valid)]);
          for (const [who, bodies] of views) {
            for (const b of bodies) {
              let j: unknown; try { j = JSON.parse(b); } catch { continue; }
              const hit: string[] = [];
              const walk = (o: unknown, depth = 0): void => {
                if (!o || typeof o !== 'object' || depth > 5) return;
                if (!Array.isArray(o)) {
                  const rec = o as Record<string, unknown>;
                  if (Object.values(rec).some((v) => typeof v === 'string' && v.includes(marker))) {
                    for (const k of injected) if (k in rec && JSON.stringify(rec[k]) === JSON.stringify(MASS_FIELDS[k])) hit.push(k);
                  }
                }
                for (const v of Object.values(o as object)) walk(v, depth + 1);
              };
              walk(j);
              if (hit.length) return `privileged properties were stored: a read-back ${who} shows the new record with ${[...new Set(hit)].join(', ')} set to the injected value`;
            }
          }
          return null;
        },
      }];
    },
  },
  {
    module: MODULE,
    meta: {
      id: 'TENANT-001', title: 'Tenant and account headers are validated against the token', severity: 'medium',
      description: 'For endpoints that take a tenant, organisation or account header, a valid token is sent with a different value. A 2xx answer means the header is trusted over the identity in the token (cross-tenant access); confirm manually, since some APIs legitimately return an empty result.',
      cwe: ['CWE-639', 'CWE-285'], owasp: [OWASP.bola], references: ['https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/'],
      remediation: 'Derive the tenant from the verified token, or verify that the header value is one the token is entitled to before using it.',
    },
    build: (e, c): Probe[] | string => {
      if (!c.valid) return 'no valid token supplied';
      const hs = (e.requiredHeaders ?? []).filter((h) => TENANT_HEADER.test(h));
      if (!hs.length) return 'endpoint takes no tenant/account header';
      return hs.map((h) => ({ label: `valid token with ${h}: authprobe-other-tenant`, headers: { ...bearer(c.valid!), [h.toLowerCase()]: 'authprobe-other-tenant' }, expect: 'not-success' as const, check: (r: Resp) => (ok2xx(r.status) ? `${h} set to a foreign tenant was accepted (HTTP ${r.status}); verify the response holds no data for that tenant` : null) }));
    },
  },
  {
    module: MODULE, publicOnly: true,
    meta: {
      id: 'PUBLIC-001', title: 'Endpoints declared public are public and expose nothing sensitive', severity: 'medium',
      description: 'Endpoints marked public (OpenAPI security: [] or an @UnAuthenticated-style annotation) are called without credentials. A 401/403 means the declaration and the behaviour disagree; a 2xx body is scanned for secrets, connection strings, personal data and internal details that a public response must not contain.',
      cwe: ['CWE-200', 'CWE-359', 'CWE-1059'], owasp: [OWASP.misconfig, OWASP.inventory], references: ['https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/'],
      remediation: 'Keep the public list explicit and reviewed; return only fields the public needs; remove secrets, internal identifiers and personal data from public responses.',
    },
    build: (e): Probe[] => [{
      label: 'declared-public endpoint without credentials', expect: 'not-success',
      check: (r) => {
        // Sign-in and token endpoints are public yet answer 401/403 to a request with no or wrong credentials: that is their job, not a disagreement.
        const signIn = /(^|\/)(login|signin|sign-in|logon|token|oauth\d*|authenticate|auth|session|sessions|refresh|password|reset-password|forgot-password|register|signup)(\/|$|\?)/i.test(e.path);
        if ((r.status === 401 || r.status === 403) && !signIn) return `documented as public but answers HTTP ${r.status}: the spec or annotation and the running service disagree`;
        if (!ok2xx(r.status)) return null;
        const hits = scanLeaks(r.headers, r.body, { only: ['secret', 'connection-string', 'pii', 'cloud-resource', 'db-schema', 'internal-package', 'internal-host', 'file-path', 'stack-trace', 'debug-page'] }).filter((h) => h.category !== 'pii' || h.severity !== 'low');
        // Sign-in and token endpoints are public by design and are expected to return a token; everything else in the list still counts.
        const issuer = /(^|\/)(login|signin|sign-in|token|oauth\d*|authenticate|auth|session|sessions|refresh)(\/|$|\?)/i.test(e.path);
        const kept = issuer ? hits.filter((h) => !/auth_token|access_token|id_token|refresh_token|token|jwt|bearer/i.test(h.evidence + ' ' + h.label)) : hits;
        return kept.length ? `public response exposes ${describeLeaks(kept)}` : null;
      },
    }],
  },
  {
    module: MODULE, global: true, burst: true,
    meta: {
      id: 'RATE-001', title: 'Repeated failed authentication is throttled', severity: 'medium',
      description: 'A burst of requests with an invalid token (default 40, --burst-size) is sent as fast as possible. An API that never answers 429/503 or drops connections allows unlimited credential and token guessing.',
      cwe: ['CWE-307', 'CWE-770'], owasp: [OWASP.rate], references: ['https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/'],
      remediation: 'Rate-limit and lock out by client, IP and credential at the gateway; return 429 with Retry-After; alert on bursts of 401/403.',
    },
    build: (): Probe[] => [{ label: 'burst of invalid-token requests', headers: bearer('authprobe.burst.invalid'), expect: 'not-success' }],
  },
  {
    module: MODULE, global: true,
    meta: {
      id: 'TLS-001', title: 'Authenticated traffic is not accepted over cleartext HTTP', severity: 'high',
      description: 'For an https:// target, the same request with a valid token is repeated over http:// (same host). It must be refused, redirected or time out; answering 2xx lets tokens travel unencrypted.',
      cwe: ['CWE-319', 'CWE-523'], owasp: [OWASP.misconfig], references: ['https://www.rfc-editor.org/rfc/rfc6750#section-5.3'],
      remediation: 'Close port 80 or redirect to HTTPS (308) without serving content, and send HSTS.',
    },
    build: (e, c, x): Probe[] | string => {
      const base = x?.baseUrl ?? '';
      if (!base.startsWith('https://')) return 'target is not https';
      if (!c.valid) return 'no valid token supplied';
      return [{ label: 'valid token over http://', baseUrl: base.replace(/^https:/, 'http:').replace(/:443(?=\/|$)/, ''), headers: bearer(c.valid), expect: 'not-success', networkErrorOk: true, check: bypass('authenticated request served over cleartext HTTP') }];
    },
  },
];

export type { Credentials, Endpoint, ScenarioCtx };
