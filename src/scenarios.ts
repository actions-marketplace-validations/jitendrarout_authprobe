import type { Credentials, Endpoint, ScenarioMeta } from './types.js';
import { describeLeaks, scanLeaks } from './leaks.js';
import { DEEP_SCENARIOS } from './deep.js';
import { GRAPHQL_SCENARIOS } from './graphql.js';
import { algNone, badSignature, decodeJwt, isJwt, opaqueToken, resignWith, selfSignedJwt, tamperedClaims, untrustedKeyRef, weakHmac, type ClaimMutation } from './jwt.js';

export type Expect = 'reject' | 'forbidden' | 'not-success';

/** Signing secrets that show up in tutorials, sample projects and default configs. */
export const WEAK_SECRETS = ['secret', 'random', 'changeme', 'password', '123456', '12345678', 'jwt', 'jwtsecret', 'jwt_secret', 'jwt-secret', 'key', 'secretkey', 'secret_key', 'SECRET_KEY', 'supersecret', 'super-secret', 'topsecret', 'mysecret', 'my_secret', 'your-256-bit-secret', 'your_secret_key', 'default', 'admin', 'test', 'dev', 'development', 'local', 'letmein', 'qwerty', 'flask', 'django', 'express', 'shhhhh', 'keyboard cat', 's3cr3t', 'HS256', 'authprobe-demo-secret'];

export interface Probe {
  label: string;
  method?: string;                 // defaults to the endpoint method
  path?: string;                   // defaults to endpoint.requestPath
  baseUrl?: string;                // override the target base URL (e.g. http:// downgrade test)
  headers?: Record<string, string>;
  query?: Record<string, string>;
  /** Send over a raw HTTP connection with these header lines in order (duplicates and odd values allowed). Replaces `headers`. */
  rawHeaders?: Array<[string, string]>;
  /** Override the request body (a string); contentType defaults to the endpoint's. */
  body?: string;
  contentType?: string;
  /** A dropped connection or oversized-request rejection is an acceptable outcome. */
  networkErrorOk?: boolean;
  /** Report a FAIL of this probe at this severity instead of the generic "a succeeded auth probe is critical". */
  fixedSeverity?: 'low' | 'medium' | 'high';
  expect: Expect;
  /** A validation error (400/422) says nothing about authorization for this probe, so it is an ERROR, not a pass. */
  needsValid?: boolean;
  /** Optional content check; overrides the status-code verdict. null = pass, string = fail reason, {skip} = not applicable. */
  check?: (r: { status: number; headers: Record<string, string>; body: string }) => string | null | { skip: string } | { error: string };
  /** Runs after a passing check. `read` GETs every parameterless endpoint of the target (optionally with a token) and returns their bodies; a returned string is a FAIL reason. */
  after?: (read: (token?: string) => Promise<string[]>) => Promise<string | null>;
}

export interface Scenario {
  meta: ScenarioMeta;
  /** Returns probes to send, or a string explaining why the scenario is skipped. */
  build(e: Endpoint, c: Credentials, x?: ScenarioCtx): Probe[] | string;
  /** Opt-in module name (verb-fuzz, cors, payload, injection) or 'always'. Defaults to 'always'. */
  module?: string;
  /** Run once per run (host-wide property) instead of once per endpoint. */
  global?: boolean;
  /** Not probed directly: the runner computes the verdict from other probes' responses (LEAK-002). */
  synthetic?: boolean;
  /** Runs only against endpoints declared public (every other scenario skips them). */
  publicOnly?: boolean;
  /** Only endpoints for which this returns true are tested; others are left out silently. */
  appliesTo?: (e: Endpoint) => boolean;
  /** Send the first probe this many times back to back and judge the set (rate-limit check). */
  burst?: boolean;
}

/** Per-endpoint facts the runner establishes before building probes. */
export interface ScenarioCtx {
  /** A token re-signed with the supplied HS256 secret (claims unchanged) was accepted, so claim-level tests are meaningful. */
  resignOk: boolean;
  resignNote: string;
  includeMutating: boolean;
  payloadSizeBytes: number;
  baseUrl: string;
  /** Name of the session cookie when the credential travels as a cookie instead of an Authorization header. */
  sessionCookie?: string;
}

const OWASP = {
  broken_auth: 'API2:2023 Broken Authentication',
  bola_bfla: 'API5:2023 Broken Function Level Authorization',
  misconfig: 'API8:2023 Security Misconfiguration',
};
const RFC6750 = 'https://www.rfc-editor.org/rfc/rfc6750';
const RFC8725 = 'https://www.rfc-editor.org/rfc/rfc8725';

const bearer = (t: string) => ({ authorization: `Bearer ${t}` });
const needsToken = (c: Credentials): string | null => (c.valid ? null : 'no valid token supplied');


const SQL_ERR = /SQL syntax|SQLSTATE|ORA-\d{4,5}|PG::|psycopg|sqlite3?\.|MySQL|syntax error at or near|unterminated quoted string|ODBC|JDBC|Hibernate|Traceback \(most recent|\bat\s+[\w.$<>]+\s*\(|Exception in thread/i;
export function injectionCheck(r: { status: number; headers: Record<string, string>; body: string }): string | null | { skip: string } | { error: string } {
  if (r.status >= 200 && r.status < 300) return `accepted the injected credential (HTTP ${r.status})`;
  if (r.status >= 500) return `server error (HTTP ${r.status}) on an injected credential`;
  if (SQL_ERR.test(r.body)) return 'error body exposes database or stack details';
  if (/<script>alert\(1\)<\/script>/i.test(r.body)) return 'markup from the credential is reflected unescaped';
  if (r.status === 404 || r.status === 405 || r.status === 410) return { skip: `HTTP ${r.status}: route or resource not found, so authentication was not evaluated` };
  if (r.status === 400 || r.status === 422) return { error: `HTTP ${r.status}: rejected by request validation before the auth layer` };
  return null;
}

/** Builds one scenario that sends tokens re-signed with one defect each, plus optional IdP-issued tokens, and skips when neither is possible. */
function claimScenario(id: string, title: string, severity: ScenarioMeta['severity'], description: string, cwe: string[], remediation: string,
  m1: ClaimMutation, l1: string, supplied?: 'wrongAudience' | 'wrongIssuer', suppliedLabel?: string, m2?: ClaimMutation, l2?: string): Scenario[] {
  return [{
    meta: { id, title, severity, description, cwe, owasp: [OWASP.broken_auth], references: [RFC8725], remediation },
    build: (_e, c, x) => {
      const probes: Probe[] = [];
      if (supplied && c[supplied]) probes.push({ label: suppliedLabel!, headers: bearer(c[supplied]!), expect: 'reject' });
      if (c.signingSecret && c.valid) {
        if (!x?.resignOk) { if (!probes.length) return x?.resignNote || 'signing secret not accepted by the server for re-signed tokens (probably asymmetric keys); supply IdP-issued tokens instead'; }
        else for (const [m, l] of [[m1, l1], ...(m2 ? [[m2, l2!]] : [])] as Array<[ClaimMutation, string]>) {
          const t = resignWith(c.valid, c.signingSecret, m); if (t) probes.push({ label: `signed ${l}`, headers: bearer(t), expect: 'reject' });
        }
      }
      return probes.length ? probes : `needs --jwt-secret (HS256, local/dev/test)${supplied ? ' or an IdP-issued token for this case' : ''}; a token with the original signature would only test signature verification`;
    },
  }];
}

const INJECTIONS: Array<[string, string, string]> = [
  ['SQL: boolean tautology', "' OR '1'='1", 'sql'],
  ['SQL: stacked select', "'; SELECT 1--", 'sql'],
  ['SQL: UNION', "' UNION SELECT NULL--", 'sql'],
  ['XSS: script tag', '<script>alert(1)</script>', 'xss'],
  ['XSS: attribute breakout', '"><img src=x onerror=alert(1)>', 'xss'],
  ['Path traversal', '../../../../etc/passwd', 'traversal'],
  ['Null byte', 'authprobe\u0000.txt', 'nullbyte'],
  ['Template expression', '{{7*191}}${7*191}', 'template'],
];
function replaceStrings(v: unknown, payload: string): unknown {
  if (typeof v === 'string') return payload;
  if (Array.isArray(v)) return v.map((x) => replaceStrings(x, payload));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, replaceStrings(x, payload)]));
  return v;
}
function injectionVerdict(kind: string, payload: string, r: { status: number; body: string; headers?: Record<string, string> }): string | null {
  if (r.status >= 500) return `server error (HTTP ${r.status}) on injected input`;
  if (SQL_ERR.test(r.body)) return 'response exposes database or stack details';
  if (kind === 'xss' && r.body.includes(payload) && /html|xml/i.test(r.headers?.['content-type'] ?? 'text/html')) return 'payload reflected unescaped in an HTML response';
  if (kind === 'traversal' && /root:[^:\n]*:0:0:/.test(r.body)) return 'file content disclosed (/etc/passwd)';
  if (kind === 'template' && r.body.includes('1337') && !r.body.includes('7*191')) return 'template expression was evaluated (1337 in response)';
  return null;
}
const bigCache = new Map<number, string>();
function bigBody(size: number): string {
  let b = bigCache.get(size);
  if (!b) { b = '{"authprobe_payload":"' + 'A'.repeat(Math.max(0, size - 25)) + '"}'; bigCache.set(size, b); }
  return b;
}
function leakCheck({ headers, body }: { status: number; headers: Record<string, string>; body: string }): string | null {
  const hits = scanLeaks(headers, body);
  return hits.length ? `exposes ${describeLeaks(hits)}` : null;
}

const BASE_SCENARIOS: Scenario[] = [
  {
    meta: {
      id: 'AUTH-001', title: 'Missing credentials rejected', severity: 'critical',
      description: 'A protected endpoint must return 401 (or 403) when no Authorization header is sent.',
      cwe: ['CWE-306'], owasp: [OWASP.broken_auth], references: [RFC6750],
      remediation: 'Enforce authentication in a central gateway or middleware that denies by default; require an explicit allow-list for public routes.',
    },
    build: () => [{ label: 'no Authorization header', expect: 'reject' }],
  },
  {
    meta: {
      id: 'AUTH-002', title: 'Malformed credentials rejected', severity: 'high',
      description: 'Empty bearer value, non-JWT garbage and the wrong auth scheme must all be rejected.',
      cwe: ['CWE-287'], owasp: [OWASP.broken_auth], references: [RFC6750],
      remediation: 'Validate the Authorization header strictly (scheme, non-empty, well-formed token) and return 401 with a WWW-Authenticate header on any parse failure.',
    },
    build: (_e, c): Probe[] => [
      { label: 'empty bearer value', headers: { authorization: 'Bearer ' }, expect: 'reject' },
      { label: 'garbage token', headers: bearer('not.a.token'), expect: 'reject' },
      { label: 'wrong scheme (Basic)', headers: { authorization: 'Basic dGVzdDp0ZXN0' }, expect: 'reject' },
      // A valid token presented under the wrong scheme word catches servers that ignore the scheme.
      ...(c.valid ? [{ label: 'valid token under wrong scheme (Token)', headers: { authorization: `Token ${c.valid}` }, expect: 'reject' as const }] : []),
    ],
  },
  {
    meta: {
      id: 'AUTH-003', title: 'Unsigned token (alg:none) rejected', severity: 'critical',
      description: 'A JWT with alg "none" and no signature must never be accepted.',
      cwe: ['CWE-347'], owasp: [OWASP.broken_auth], references: [RFC8725],
      remediation: 'Pin the accepted algorithms server-side and reject the none algorithm and anything not on the allow-list; never let the token header choose the algorithm.',
    },
    build: (_e, c) => {
      const skip = needsToken(c); if (skip) return skip;
      const t = algNone(c.valid!); if (!t) return 'supplied token is not a JWT';
      return [{ label: 'alg:none token', headers: bearer(t), expect: 'reject' }];
    },
  },
  {
    meta: {
      id: 'AUTH-004', title: 'Invalid signature rejected', severity: 'critical',
      description: 'A token whose signature has been altered must be rejected.',
      cwe: ['CWE-347'], owasp: [OWASP.broken_auth], references: [RFC8725],
      remediation: 'Always verify the signature with a vetted JWT library before reading any claim; fail closed on verification errors.',
    },
    build: (_e, c) => {
      const skip = needsToken(c); if (skip) return skip;
      const t = badSignature(c.valid!); if (!t) return 'supplied token is not a JWT';
      return [{ label: 'altered signature', headers: bearer(t), expect: 'reject' }];
    },
  },
  {
    meta: {
      id: 'AUTH-005', title: 'Modified claims rejected', severity: 'critical',
      description: 'A token whose payload was edited (e.g. elevated scope/role) while keeping the old signature must be rejected.',
      cwe: ['CWE-347', 'CWE-345'], owasp: [OWASP.broken_auth], references: [RFC8725],
      remediation: 'Verify the signature over the exact header and payload received and never act on unverified claims.',
    },
    build: (_e, c) => {
      const skip = needsToken(c); if (skip) return skip;
      const t = tamperedClaims(c.valid!); if (!t) return 'supplied token is not a JWT';
      return [{ label: 'tampered payload, original signature', headers: bearer(t), expect: 'reject' }];
    },
  },
  {
    meta: {
      id: 'AUTH-006', title: 'Weak-key HMAC forgery rejected', severity: 'high',
      description: 'A token re-signed with HS256 and an empty key must be rejected (guards against algorithm/key confusion).',
      cwe: ['CWE-327', 'CWE-347'], owasp: [OWASP.broken_auth], references: [RFC8725],
      remediation: 'Bind each key to one algorithm; do not accept HMAC algorithms where asymmetric keys are configured, and reject empty or short secrets.',
    },
    build: (_e, c) => {
      const skip = needsToken(c); if (skip) return skip;
      const t = weakHmac(c.valid!); if (!t) return 'supplied token is not a JWT';
      const probes: Probe[] = [{ label: 'HS256 with empty secret', headers: bearer(t), expect: 'reject' }];
      // Guessable signing secrets: a hit means anyone can mint tokens for any user, which is critical.
      for (const sec of WEAK_SECRETS) { const w = weakHmac(c.valid!, sec); if (w) probes.push({ label: `HS256 signed with the common secret "${sec}"`, headers: bearer(w), expect: 'reject' }); }
      return probes;
    },
  },
  {
    meta: {
      id: 'AUTH-007', title: 'Expired token rejected', severity: 'high',
      description: 'A genuinely expired token issued by the real authority must be rejected.',
      cwe: ['CWE-613'], owasp: [OWASP.broken_auth], references: [RFC6750],
      remediation: 'Validate exp (and nbf) on every request with a small clock-skew allowance; keep access-token lifetimes short.',
    },
    build: (_e, c) => (c.expired ? [{ label: 'expired token', headers: bearer(c.expired), expect: 'reject' }] : 'no expired token supplied'),
  },
  {
    meta: {
      id: 'AUTHZ-001', title: 'Insufficient privilege returns 403', severity: 'high',
      description: 'A valid token that lacks the required role/scope must be refused (403), not served.',
      cwe: ['CWE-862', 'CWE-863'], owasp: [OWASP.bola_bfla], references: ['https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/'],
      remediation: 'Enforce authorization on the server for every function, check required scopes or roles per endpoint, and return 403 when they are missing.',
    },
    build: (e, c, x) => {
      if (!e.restricted && e.scopes.length === 0) return 'endpoint not declared as privileged (spec scopes, @RolesAllowed-style annotation, or --restricted)';
      const probes: Probe[] = [];
      if (c.lowPrivilege) probes.push({ label: 'low-privilege token', headers: bearer(c.lowPrivilege), expect: 'forbidden' });
      if (c.signingSecret && c.valid && x?.resignOk) {
        const t = resignWith(c.valid, c.signingSecret, 'wrong-scope');
        if (t) probes.push({ label: 'signed token with its scope/roles replaced', headers: bearer(t), expect: 'forbidden' });
      }
      return probes.length ? probes : 'no low-privilege token supplied (--low-priv-*) and no --jwt-secret to re-sign one';
    },
  },
  {
    meta: {
      id: 'AUTHZ-002', title: 'Object-level access control (BOLA/IDOR)', severity: 'critical',
      description: "A valid token belonging to a different user or tenant must not be able to read or act on another user's resource.",
      cwe: ['CWE-639', 'CWE-284'], owasp: ['API1:2023 Broken Object Level Authorization'],
      references: ['https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/'],
      remediation: 'Check on the server that the authenticated subject owns or may access the requested object for every request; never trust identifiers supplied by the client.',
    },
    build: (e, c) => {
      if (!e.owned) return 'not a declared owned resource (--owned-resources)';
      if (!c.otherUser) return 'no second-user token supplied (--other-user-token-env)';
      return [{ label: "other user's token on owned resource", headers: bearer(c.otherUser), expect: 'not-success' as const, needsValid: true }];
    },
  },
  {
    meta: {
      id: 'AUTHZ-007', title: 'Object-level access control, reverse direction (BOLA/IDOR)', severity: 'critical',
      description: "The primary user's valid token must not be able to read or act on a resource that belongs to the other test user. Together with AUTHZ-002 this proves isolation in both directions, which catches checks that only protect one of the two accounts.",
      cwe: ['CWE-639', 'CWE-284'], owasp: ['API1:2023 Broken Object Level Authorization'],
      references: ['https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/'],
      remediation: 'Check on the server that the authenticated subject owns or may access the requested object for every request; never trust identifiers supplied by the client.',
    },
    build: (e, c) => {
      if (!e.ownedByOther) return 'not a declared resource of the other user (--other-owned-resources)';
      if (!c.valid) return 'no valid token supplied';
      const probes: Probe[] = [];
      // Precondition: the resource really exists and is readable by its owner; otherwise a 403/404 proves nothing.
      if (c.otherUser) probes.push({ label: "precondition: the owner's own token can use the resource", headers: bearer(c.otherUser), expect: 'reject' as const, check: (r) => (r.status >= 200 && r.status < 300 ? null : { skip: `the owner's token got HTTP ${r.status}; the resource may not exist or may need a different id, so isolation cannot be judged` }) });
      probes.push({ label: "primary user's token on the other user's resource", headers: bearer(c.valid), expect: 'not-success' as const, needsValid: true });
      return probes;
    },
  },
  {
    meta: {
      id: 'AUTHZ-003', title: 'Non-allow-listed application rejected', severity: 'critical',
      description: 'A genuinely issued, valid token for an application that is not on the API\'s allowed-client list must be refused (401/403).',
      cwe: ['CWE-862', 'CWE-285'], owasp: [OWASP.bola_bfla], references: ['https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/'],
      remediation: 'Validate the calling client (azp/client_id/aud) against an allow-list on the server for every request, not only at token issuance.',
    },
    build: (_e, c) => c.unlistedApp ? [{ label: 'valid token issued to a non-allow-listed client', headers: bearer(c.unlistedApp), expect: 'forbidden' as const }] : 'no non-allow-listed client token supplied (--unlisted-token-env or --unlisted-client-*-env)',
  },
  {
    meta: {
      id: 'AUTHZ-004', title: 'JWT for an unregistered application rejected', severity: 'critical',
      description: 'A correctly signed JWT whose client identity (azp/client_id) is not a registered application must be refused. Requires the signing secret, so use it on local/dev/test environments.',
      cwe: ['CWE-862', 'CWE-345'], owasp: [OWASP.broken_auth], references: ['https://www.rfc-editor.org/rfc/rfc8725'],
      remediation: 'Check the client identity claim against the registered-application allow-list in addition to verifying the signature.',
    },
    build: (_e, c) => c.unregisteredJwt ? [{ label: 'signed JWT with unregistered client id', headers: bearer(c.unregisteredJwt), expect: 'forbidden' as const }] : 'no unregistered-client JWT (needs --jwt-secret-env; see --help)',
  },
  {
    meta: {
      id: 'AUTH-008', title: 'Token in URL query not accepted', severity: 'medium',
      description: 'Bearer tokens in the URL leak via logs and referrers; the API should not accept them as the only credential.',
      cwe: ['CWE-598'], owasp: [OWASP.broken_auth], references: [RFC6750 + '#section-2.3'],
      remediation: 'Accept bearer tokens only in the Authorization header (RFC 6750 section 2.1); disable query-parameter tokens and scrub them from logs.',
    },
    build: (_e, c) => {
      const skip = needsToken(c); if (skip) return skip;
      return [{ label: 'access_token query parameter', query: { access_token: c.valid! }, expect: 'reject' }];
    },
  },
  {
    meta: {
      id: 'AUTH-009', title: 'Alternate HTTP methods do not bypass auth', severity: 'high',
      description: 'An unauthenticated HEAD (or GET, when the documented method differs) must not return the protected resource.',
      cwe: ['CWE-285', 'CWE-650'], owasp: [OWASP.misconfig], references: ['https://owasp.org/www-project-web-security-testing-guide/'],
      remediation: 'Apply authentication to all HTTP methods, including HEAD, and register routes per method; do not let method fallbacks skip the auth filter.',
    },
    build: (e) => [
      ...(e.method !== 'HEAD' ? [{ label: 'HEAD without credentials', method: 'HEAD', expect: 'not-success' as const }] : []),
      ...(e.method !== 'GET' ? [{ label: 'GET without credentials', method: 'GET', expect: 'not-success' as const }] : []),
    ],
  },
  {
    meta: {
      id: 'AUTH-010', title: 'Path variants do not bypass auth', severity: 'high',
      description: 'Trailing slash, double slash, semicolon and case variants of a protected path must stay protected.',
      cwe: ['CWE-288', 'CWE-436'], owasp: [OWASP.misconfig], references: ['https://owasp.org/www-project-web-security-testing-guide/'],
      remediation: 'Normalise the request path before routing and authorisation, and apply auth rules to the canonical path, not the raw string.',
    },
    build: (e) => {
      const p = e.requestPath;
      const variants = [
        ['trailing slash', p.endsWith('/') ? p : p + '/'],
        ['double slash', '/' + p],
        ['path parameter ;', p + ';x=1'],
        ['upper-case path', p.toUpperCase()],
      ];
      return variants.filter(([, v]) => v !== p).map(([label, v]) => ({ label, path: v, expect: 'not-success' as const }));
    },
  },
  {
    meta: {
      id: 'AUTH-011', title: 'Spoofable proxy headers do not bypass auth', severity: 'high',
      description: 'Client-controlled headers such as X-Forwarded-For or X-Original-URL must not grant access.',
      cwe: ['CWE-290', 'CWE-348'], owasp: [OWASP.misconfig], references: ['https://owasp.org/www-project-web-security-testing-guide/'],
      remediation: 'Ignore client-supplied forwarding headers unless they come from a trusted proxy; never use them for access decisions.',
    },
    build: (): Probe[] => [
      { label: 'X-Forwarded-For: 127.0.0.1', headers: { 'x-forwarded-for': '127.0.0.1' }, expect: 'reject' },
      { label: 'X-Original-URL: /health', headers: { 'x-original-url': '/health' }, expect: 'reject' },
      { label: 'X-Forwarded-Host: localhost', headers: { 'x-forwarded-host': 'localhost' }, expect: 'reject' },
    ],
  },

  {
    meta: {
      id: 'AUTH-012', title: 'Untrusted key references (kid/jku) rejected', severity: 'high',
      description: 'A token whose header points at an attacker-controlled key source (path-traversing kid, external jku) and is signed with a known key must be rejected.',
      cwe: ['CWE-345', 'CWE-22'], owasp: [OWASP.broken_auth], references: [RFC8725],
      remediation: 'Resolve keys only from a server-side trusted key store; ignore kid, jku and x5u from the token, and sanitise kid before any lookup.',
    },
    build: (_e, c) => {
      const skip = needsToken(c); if (skip) return skip;
      const t = untrustedKeyRef(c.valid!); if (!t) return 'supplied token is not a JWT';
      return [{ label: 'kid traversal + external jku, empty-key HS256', headers: bearer(t), expect: 'reject' }];
    },
  },
  {
    meta: {
      id: 'AUTH-013', title: 'Authentication failures are well-formed and non-leaky', severity: 'low',
      description: 'A 401 should carry a WWW-Authenticate challenge (RFC 9110) and error bodies must not expose stack traces or internal paths.',
      cwe: ['CWE-209', 'CWE-200'], owasp: [OWASP.misconfig], references: [RFC6750 + '#section-3'],
      remediation: 'Return 401 with a WWW-Authenticate challenge and a generic error body; remove stack traces, framework names and internal paths from auth failures.',
    },
    build: (): Probe[] => [{
      label: 'unauthenticated request, inspect error response', expect: 'reject',
      check: ({ status, headers, body }) => {
        if (status !== 401 && status !== 403) return { skip: `endpoint returned ${status}; see AUTH-001` };
        const problems: string[] = [];
        if (status === 401 && !headers['www-authenticate']) problems.push('401 without WWW-Authenticate header');
        if (/\bat\s+[\w.$<>]+\s*\(|Traceback \(most recent|Exception in thread|\bat [\w.]+\.java:\d+|node_modules\/|\/(home|usr|var|opt)\/[\w./-]+|SQLSTATE|stack trace/i.test(body)) problems.push('error body exposes internal details');
        return problems.length ? problems.join('; ') : null;
      },
    }],
  },
  {
    meta: {
      id: 'AUTH-014', title: 'CORS does not trust arbitrary origins with credentials', severity: 'medium',
      description: 'A preflight from an untrusted origin must not be answered with that origin (or *) together with Access-Control-Allow-Credentials: true.',
      cwe: ['CWE-942'], owasp: [OWASP.misconfig], references: ['https://developer.mozilla.org/docs/Web/HTTP/CORS'],
      remediation: 'Use an explicit origin allow-list for CORS; never reflect arbitrary origins, and never combine wildcard or reflected origins with credentials.',
    },
    build: (): Probe[] => [{
      label: 'CORS preflight from https://untrusted.invalid', method: 'OPTIONS', expect: 'not-success',
      headers: { origin: 'https://untrusted.invalid', 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization' },
      check: ({ headers }) => {
        const acao = headers['access-control-allow-origin'];
        const creds = (headers['access-control-allow-credentials'] || '').toLowerCase() === 'true';
        if (!acao) return null;
        if (acao === 'https://untrusted.invalid' && creds) return 'reflects untrusted origin with credentials allowed';
        if (acao === '*' && creds) return 'wildcard origin with credentials allowed';
        return null;
      },
    }],
  },

  // ---------------- token claim checks (re-signed, so the claim check is what is exercised) ----------------
  ...claimScenario('AUTH-015', 'Token without exp rejected', 'medium', 'A correctly signed token with no exp claim must not be accepted as valid forever.', ['CWE-613'], 'Require exp on every access token and reject tokens without it.', 'no-exp', 'token without exp'),
  ...claimScenario('AUTH-016', 'Not-yet-valid token (nbf in the future) rejected', 'medium', 'A correctly signed token whose nbf is in the future must be rejected.', ['CWE-613'], 'Validate nbf on every request with a small clock-skew allowance.', 'future-nbf', 'nbf one hour in the future'),
  ...claimScenario('AUTH-017', 'Expired signed token rejected', 'high', 'A correctly signed token with exp and nbf set to 1 (iat removed) must be rejected: this reaches the expiry check, which an altered-signature token never does.', ['CWE-613'], 'Validate exp on every request; keep access-token lifetimes short.', 'expired', 'signed token with exp=1'),
  ...claimScenario('AUTH-018', 'Wrong audience rejected', 'high', 'A correctly signed token for a different audience (aud swapped; also aud and azp removed) must be rejected.', ['CWE-345', 'CWE-863'], 'Validate aud against this API\'s identifier on every request.', 'wrong-aud', 'aud swapped', 'wrongAudience', 'IdP-issued token for another audience', 'no-aud-azp', 'aud and azp removed'),
  ...claimScenario('AUTH-019', 'Wrong issuer rejected', 'high', 'A correctly signed token from a different issuer must be rejected.', ['CWE-345'], 'Pin the expected issuer (iss) and key set; never accept tokens from an issuer you did not configure.', 'wrong-iss', 'iss swapped', 'wrongIssuer', 'token from another issuer'),
  {
    meta: {
      id: 'AUTH-020', title: 'Malformed bearer values rejected', severity: 'high',
      description: 'Values produced by common client bugs ("null", "undefined", "[object Object]", a bare scheme, whitespace only) must be rejected, never treated as an anonymous-but-allowed caller.',
      cwe: ['CWE-287', 'CWE-20'], owasp: [OWASP.broken_auth], references: [RFC6750],
      remediation: 'Treat any Authorization value that is not a well-formed token as an authentication failure (401).',
    },
    build: (): Probe[] => [
      { label: 'Bearer null', headers: bearer('null'), expect: 'reject' },
      { label: 'Bearer undefined', headers: bearer('undefined'), expect: 'reject' },
      { label: 'Bearer [object Object]', headers: bearer('[object Object]'), expect: 'reject' },
      { label: 'scheme with no value', rawHeaders: [['authorization', 'Bearer']], expect: 'reject' },
      { label: 'whitespace-only token', rawHeaders: [['authorization', 'Bearer    ']], expect: 'reject' },
    ],
  },
  {
    meta: {
      id: 'AUTH-021', title: 'Authentication scheme is case-insensitive and strict', severity: 'low',
      description: 'RFC 9110 makes the scheme case-insensitive: a valid token under "bearer" should work, while a bad token under any casing must not.',
      cwe: ['CWE-287'], owasp: [OWASP.broken_auth], references: [RFC6750, 'https://www.rfc-editor.org/rfc/rfc9110#name-authentication-scheme'],
      remediation: 'Compare the scheme case-insensitively and still validate the token for every casing.',
    },
    build: (_e, c): Probe[] => [
      { label: 'BEARER with a garbage token', headers: { authorization: 'BEARER not.a.token' }, expect: 'reject' },
      { label: 'bearer (lower case) with a garbage token', headers: { authorization: 'bearer not.a.token' }, expect: 'reject' },
      ...(c.valid ? [{
        label: 'valid token under lower-case "bearer"', headers: { authorization: `bearer ${c.valid}` }, expect: 'not-success' as const,
        check: ({ status }: { status: number }) => (status >= 200 && status < 300 ? null : status === 400 || status === 422 ? { error: `HTTP ${status}: rejected by request validation before the auth layer, so the scheme casing could not be judged (see --bodies)` } : status === 404 || status === 410 ? { error: `HTTP ${status}: the sample resource no longer exists (an earlier probe, such as a DELETE baseline, probably consumed it), so the scheme casing could not be judged` } : `valid token rejected under lower-case "bearer" (HTTP ${status}); RFC 9110 says the scheme is case-insensitive`),
      }] : []),
    ],
  },
  {
    meta: {
      id: 'AUTH-022', title: 'Oversized token rejected', severity: 'medium',
      description: 'An 8 KB token must be rejected without truncation, overflow or acceptance.',
      cwe: ['CWE-120', 'CWE-770'], owasp: [OWASP.misconfig], references: [RFC8725],
      remediation: 'Bound the Authorization header size and reject over-long tokens before parsing.',
    },
    build: (): Probe[] => [{ label: '8 KB token', headers: bearer('eyJhbGciOiJIUzI1NiJ9.' + 'A'.repeat(8192) + '.sig'), expect: 'not-success', networkErrorOk: true }],
  },
  {
    meta: {
      id: 'AUTH-023', title: 'Injection payloads in the token are handled safely', severity: 'high',
      description: 'SQL and script payloads in the bearer value must be rejected cleanly: no 2xx, no server error, no database error text, no reflected markup.',
      cwe: ['CWE-89', 'CWE-79', 'CWE-209'], owasp: [OWASP.broken_auth], references: ['https://owasp.org/www-community/attacks/SQL_Injection'],
      remediation: 'Never concatenate token values into queries or markup; validate the token format first and return a generic 401.',
    },
    build: (): Probe[] => [
      { label: "SQL injection in token", headers: bearer("' OR '1'='1' --"), expect: 'reject', check: injectionCheck },
      { label: 'SQL UNION in token', headers: bearer("x' UNION SELECT NULL--"), expect: 'reject', check: injectionCheck },
      { label: 'XSS probe in token', headers: bearer('<script>alert(1)</script>'), expect: 'reject', check: injectionCheck },
    ],
  },
  {
    meta: {
      id: 'AUTH-024', title: 'Duplicate Authorization headers not accepted', severity: 'low',
      description: 'Two Authorization headers (or, in cookie mode, two cookies of the session cookie name; one valid, one garbage, in both orders) are ambiguous; a layer that honours the valid one while another layer saw the bad one is a bypass.',
      cwe: ['CWE-444', 'CWE-287'], owasp: [OWASP.misconfig], references: ['https://www.rfc-editor.org/rfc/rfc9110#name-authorization'],
      remediation: 'Reject requests with more than one Authorization header (400/401) at the edge and in the application.',
    },
    build: (_e, c, x) => {
      const skip = needsToken(c); if (skip) return skip;
      // In session-cookie mode the same ambiguity exists as a duplicated cookie name (cookie tossing from a sibling subdomain): which value wins is up to the cookie
      // parser, so a request that carries two values for the session cookie should be refused, or at least must not let the bad one in front of the good one decide.
      if (x?.sessionCookie) {
        const n = x.sessionCookie;
        return [
          { label: `duplicate "${n}" cookie: valid then garbage`, rawHeaders: [['cookie', `${n}=${c.valid}; ${n}=not.a.token`]], expect: 'not-success', fixedSeverity: 'low' },
          { label: `duplicate "${n}" cookie: garbage then valid`, rawHeaders: [['cookie', `${n}=not.a.token; ${n}=${c.valid}`]], expect: 'not-success', fixedSeverity: 'low' },
        ];
      }
      return [
        { label: 'valid then garbage Authorization header', rawHeaders: [['authorization', `Bearer ${c.valid}`], ['authorization', 'Bearer not.a.token']], expect: 'not-success', fixedSeverity: 'low' },
        { label: 'garbage then valid Authorization header', rawHeaders: [['authorization', 'Bearer not.a.token'], ['authorization', `Bearer ${c.valid}`]], expect: 'not-success', fixedSeverity: 'low' },
      ];
    },
  },
  {
    meta: {
      id: 'AUTHZ-005', title: 'Opaque (OAuth) token where a JWT is expected rejected', severity: 'high',
      description: 'When the API takes JWT access tokens, an opaque token (random, or a real one from a non-allow-listed client) must be refused.',
      cwe: ['CWE-287', 'CWE-345'], owasp: [OWASP.broken_auth], references: [RFC8725],
      remediation: 'Accept exactly the token types you issue; do not fall back to another validation path for unrecognised formats.',
    },
    build: (_e, c) => {
      const skip = needsToken(c); if (skip) return skip;
      if (!isJwt(c.valid!)) return 'the supplied valid token is not a JWT, so the API appears to use opaque tokens (see AUTHZ-006)';
      return [
        { label: 'random opaque token', headers: bearer(opaqueToken()), expect: 'reject' as const },
        ...(c.unlistedApp && !isJwt(c.unlistedApp) ? [{ label: 'real opaque OAuth token from a non-allow-listed client', headers: bearer(c.unlistedApp), expect: 'forbidden' as const }] : []),
      ];
    },
  },
  {
    meta: {
      id: 'AUTHZ-006', title: 'JWT where an opaque (OAuth) token is expected rejected', severity: 'high',
      description: 'When the API takes opaque access tokens, a JWT (self-signed, or a real one for a non-allow-listed client) must be refused.',
      cwe: ['CWE-287', 'CWE-345'], owasp: [OWASP.broken_auth], references: [RFC8725],
      remediation: 'Validate opaque tokens only through introspection or your token store; never accept a self-asserted JWT instead.',
    },
    build: (_e, c) => {
      const skip = needsToken(c); if (skip) return skip;
      if (isJwt(c.valid!)) return 'the supplied valid token is a JWT, so the API appears to use JWT access tokens (see AUTHZ-005)';
      return [
        { label: 'self-signed JWT with plausible claims', headers: bearer(selfSignedJwt(null)), expect: 'reject' as const },
        ...(c.unregisteredJwt ? [{ label: 'JWT for a non-allow-listed client', headers: bearer(c.unregisteredJwt), expect: 'forbidden' as const }] : []),
      ];
    },
  },

  // ---------------- always-on hygiene checks ----------------
  {
    global: true,
    meta: {
      id: 'HDR-001', title: 'Security headers present', severity: 'low',
      description: 'Responses should carry X-Content-Type-Options: nosniff, a clickjacking control (X-Frame-Options or CSP frame-ancestors), a Content-Security-Policy, and (over HTTPS) Strict-Transport-Security. Checked once per run.',
      cwe: ['CWE-693', 'CWE-1021'], owasp: [OWASP.misconfig], references: ['https://owasp.org/www-project-secure-headers/'],
      remediation: 'Set the headers once at the gateway or in a global middleware (for example Helmet, Spring Security headers, or ASP.NET middleware).',
    },
    build: (_e, _c, x): Probe[] => [{
      label: 'response headers', expect: 'not-success',
      check: ({ headers }) => {
        const miss: string[] = [];
        if ((headers['x-content-type-options'] ?? '').toLowerCase() !== 'nosniff') miss.push('X-Content-Type-Options: nosniff');
        if (!headers['x-frame-options'] && !/frame-ancestors/i.test(headers['content-security-policy'] ?? '')) miss.push('X-Frame-Options or CSP frame-ancestors');
        if (!headers['content-security-policy']) miss.push('Content-Security-Policy');
        if (/^https:/i.test(x?.baseUrl ?? '')) {
          const h = headers['strict-transport-security'];
          const age = h ? Number(/max-age=(\d+)/i.exec(h)?.[1] ?? 0) : 0;
          if (!h) miss.push('Strict-Transport-Security'); else if (age < 15768000) miss.push(`Strict-Transport-Security max-age >= 15768000 (found ${age})`);
        }
        return miss.length ? `missing or weak: ${miss.join('; ')}` : null;
      },
    }],
  },
  {
    meta: {
      id: 'LEAK-001', title: 'Error responses do not leak internals', severity: 'medium',
      description: 'Error responses must not expose stack traces, SQL fragments, file-system paths, server or framework versions, or personal data such as SSN-formatted values.',
      cwe: ['CWE-209', 'CWE-200', 'CWE-497'], owasp: [OWASP.misconfig], references: ['https://owasp.org/www-community/Improper_Error_Handling'],
      remediation: 'Return generic error bodies, log details server-side, and remove version banners (Server, X-Powered-By).',
    },
    build: (e, _c, x): Probe[] => [
      { label: 'unauthenticated request', expect: 'not-success', check: leakCheck },
      { label: 'garbage bearer token', headers: bearer('not.a.token'), expect: 'not-success', check: leakCheck },
      ...(['POST', 'PUT', 'PATCH'].includes(e.method) && x?.includeMutating ? [{ label: 'malformed JSON body with a garbage token', headers: bearer('not.a.token'), body: '{"authprobe":', contentType: 'application/json', expect: 'not-success' as const, check: leakCheck }] : []),
    ],
  },

  {
    synthetic: true,
    meta: {
      id: 'LEAK-002', title: 'No sensitive details in any error response', severity: 'high',
      description: 'Every error response received during the run (all scenarios, not only dedicated probes) is scanned for internal package and class names, database tables, columns, constraints and SQL, stack traces, file paths, internal hosts, cloud resource ids, connection strings, secrets and personal data. Secrets are masked in the report.',
      cwe: ['CWE-209', 'CWE-200', 'CWE-497'], owasp: [OWASP.misconfig], references: ['https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html'],
      remediation: 'Return generic error bodies (a status, a stable error code and a correlation id). Log details server-side only, disable debug mode, install a global exception handler, and never echo driver, ORM or framework messages to the client.',
    },
    build: () => [],
  },

  // ---------------- opt-in modules ----------------
  {
    module: 'verb-fuzz',
    meta: {
      id: 'VERB-001', title: 'Unusual HTTP verbs do not bypass authentication', severity: 'high',
      description: 'The eight standard verbs plus two arbitrary ones are sent without credentials to every endpoint; none may succeed (OPTIONS is allowed to answer, TRACE must be off). Mutating verbs are sent only with --include-mutating.',
      cwe: ['CWE-650', 'CWE-285'], owasp: [OWASP.misconfig], references: ['https://owasp.org/www-project-web-security-testing-guide/'],
      remediation: 'Restrict each route to its intended methods, apply the auth filter to every method, disable TRACE, and answer unknown methods with 405.',
    },
    build: (e, _c, x): Probe[] => {
      const all = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'TRACE', 'AUTHPROBE', 'JEFF'];
      const safe = new Set(['GET', 'HEAD', 'OPTIONS', 'TRACE']);
      return all.filter((v) => v !== e.method && (safe.has(v) || x?.includeMutating)).map((v) => ({
        label: `${v} without credentials`, method: v, expect: 'not-success' as const, ...(v === 'TRACE' ? { rawHeaders: [] as Array<[string, string]> } : {}),
        check: ({ status }: { status: number }) => {
          if (status < 200 || status >= 300) return null;
          if (v === 'OPTIONS') return null;
          if (v === 'TRACE') return `TRACE is enabled (HTTP ${status}); cross-site tracing risk`;
          return `${v} accepted without credentials (HTTP ${status})`;
        },
      }));
    },
  },
  {
    module: 'cors', global: true,
    meta: {
      id: 'CORS-001', title: 'CORS does not reflect arbitrary or null origins', severity: 'medium',
      description: 'Requests carrying an arbitrary origin and the null origin must not be echoed back in Access-Control-Allow-Origin, and never together with credentials. Checked once per run.',
      cwe: ['CWE-942'], owasp: [OWASP.misconfig], references: ['https://developer.mozilla.org/docs/Web/HTTP/CORS'],
      remediation: 'Use an explicit origin allow-list; never reflect the request Origin, never allow "null", and never combine a wildcard or reflected origin with credentials.',
    },
    build: (): Probe[] => {
      const cors = (origin: string) => ({ headers: { origin }, expect: 'not-success' as const,
        check: ({ headers }: { headers: Record<string, string> }) => {
          const acao = headers['access-control-allow-origin']; if (!acao) return null;
          const creds = (headers['access-control-allow-credentials'] ?? '').toLowerCase() === 'true';
          if (acao === origin) return `reflects origin "${origin}"${creds ? ' with credentials allowed' : ''}`;
          if (acao === '*' && creds) return 'wildcard origin with credentials allowed';
          return null;
        } });
      return [
        { label: 'arbitrary origin', ...cors('https://authprobe.invalid') },
        { label: 'null origin', ...cors('null') },
        { label: 'null origin preflight', method: 'OPTIONS', ...cors('null'), headers: { origin: 'null', 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization' } },
      ];
    },
  },
  {
    module: 'payload',
    meta: {
      id: 'PAYLOAD-001', title: 'Very large request bodies are refused', severity: 'medium',
      description: 'A request body of --payload-size bytes (default 10 MB) is sent to every body-carrying endpoint; the API should answer 413 or 400, not accept it or fail with a 5xx. Needs --include-mutating.',
      cwe: ['CWE-770', 'CWE-400'], owasp: ['API4:2023 Unrestricted Resource Consumption'], references: ['https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/'],
      remediation: 'Cap request body size at the gateway and in the framework (for example client_max_body_size, server.tomcat.max-http-form-post-size, express.json({limit})).',
    },
    build: (e, c, x) => {
      if (!['POST', 'PUT', 'PATCH'].includes(e.method)) return 'endpoint does not take a request body';
      if (!x?.includeMutating) return 'sends a body to a mutating method; use --include-mutating';
      const size = x.payloadSizeBytes;
      return [{
        label: `${(size / 1048576).toFixed(size >= 1048576 ? 0 : 2)} MB body`, headers: c.valid ? bearer(c.valid) : {}, expect: 'not-success', networkErrorOk: true,
        body: bigBody(size), contentType: 'application/json',
        check: ({ status }) => (status >= 200 && status < 300 ? `accepted a ${size}-byte body (HTTP ${status}); expected 413 or 400` : status >= 500 ? `server error (HTTP ${status}) on a ${size}-byte body` : null),
      }];
    },
  },
  {
    module: 'injection',
    meta: {
      id: 'INJ-001', title: 'Injection payloads are handled safely', severity: 'high',
      description: 'Eight non-destructive payloads (SQL x3, XSS x2, path traversal, null byte, template expression) go into the request body, path parameter or query string of every endpoint; the API must not error out, expose database or file content, reflect markup, or evaluate the template.',
      cwe: ['CWE-89', 'CWE-79', 'CWE-22', 'CWE-158', 'CWE-1336'], owasp: ['API10:2023 Unsafe Consumption of APIs', OWASP.misconfig], references: ['https://owasp.org/www-project-web-security-testing-guide/'],
      remediation: 'Use parameterised queries, validate and encode input and output, canonicalise paths before use, and never evaluate user input as a template.',
    },
    build: (e, c, x): Probe[] => {
      const bodyOk = !!e.requestBody && /json/i.test(e.requestBody.contentType) && ['POST', 'PUT', 'PATCH'].includes(e.method) && !!x?.includeMutating;
      const pathOk = /\{[^}]+\}/.test(e.path);
      const auth = c.valid ? bearer(c.valid) : {};
      return INJECTIONS.map(([label, payload, kind]) => {
        const probe: Probe = { label: `${label}`, headers: auth, expect: 'not-success', check: (r) => injectionVerdict(kind, payload, r) };
        if (bodyOk) {
          try { const o = JSON.parse(e.requestBody!.data); probe.body = JSON.stringify(replaceStrings(o, payload)); probe.contentType = e.requestBody!.contentType; probe.label += ' (body)'; return probe; } catch { /* fall through */ }
        }
        if (pathOk && (e.method === 'GET' || x?.includeMutating)) { probe.path = e.path.replace(/\{[^}]+\}/g, encodeURIComponent(payload)); probe.label += ' (path)'; return probe; }
        probe.query = { authprobe: payload }; probe.label += ' (query)';
        return probe;
      });
    },
  },
];

export const scenarioMeta = (): ScenarioMeta[] => SCENARIOS.map((s) => s.meta);

export const SCENARIOS: Scenario[] = [...BASE_SCENARIOS, ...DEEP_SCENARIOS, ...GRAPHQL_SCENARIOS];
