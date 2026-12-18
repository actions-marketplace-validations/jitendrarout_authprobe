import { cookieMode, withCsrf } from './http.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { tokenFromCommand } from './tokens.js';
import { isSignInRedirect, ruleMatches } from './roles.js';
import type { Endpoint, LifecycleConfig, Result, RunConfig, ScenarioMeta, Severity } from './types.js';

/**
 * Checks that span several requests or need credentials the per-endpoint scenarios do not have:
 *   SESS-001   a token must stop working after logout
 *   SESS-002   a refresh token must not be usable twice
 *   ENUM-001   a route must not reveal which ids exist (403 for a real foreign id, 404 for a made-up one)
 *   ENUM-002   a sign-in must answer alike for an unknown user and a wrong password
 *   OAUTH-001..004  authorization-endpoint and code-exchange hygiene
 * Nothing here is specific to one application: routes, fields and clients come from discovery or from options.
 */

const OWASP_AUTH = 'API2:2023 Broken Authentication';
const meta = (id: string, title: string, description: string, severity: Severity, cwe: string[], owasp: string[], references: string[], remediation: string): ScenarioMeta => ({ id, title, description, severity, cwe, owasp, references, remediation });

export const LIFECYCLE_META: Record<string, ScenarioMeta> = {
  'SESS-001': meta('SESS-001', 'A token stops working after logout', 'A fresh token is used once, the logout route is called with it, and the token is used again. After logout every request with it must be refused. Uses a token minted by --token-cmd, so the token used for the rest of the run is not affected.', 'high', ['CWE-613'], [OWASP_AUTH], ['https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#session-expiration'], 'Make logout revoke the token server-side (deny-list the token id until it expires, or keep sessions in a store and delete the session). Clearing it in the browser is not enough.'),
  'SESS-002': meta('SESS-002', 'A refresh token cannot be used twice', 'A fresh refresh token is exchanged twice at the token endpoint. The second use must be refused (rotation with reuse detection, RFC 9700 section 4.14), otherwise a stolen refresh token gives lasting access that the owner cannot see.', 'medium', ['CWE-613', 'CWE-294'], [OWASP_AUTH], ['https://datatracker.ietf.org/doc/html/rfc9700#section-4.14'], 'Rotate refresh tokens on every use and treat the reuse of an old one as theft: revoke the whole token family.'),
  'ENUM-001': meta('ENUM-001', 'The existence of an id is not revealed', 'With the token of a second user, an id that exists (and belongs to someone else) and an id that cannot exist are requested. If the two answers differ (for example 403 and 404), anyone with an account can find out which ids exist.', 'medium', ['CWE-204', 'CWE-203'], ['API1:2023 Broken Object Level Authorization'], ['https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#authentication-and-error-messages'], 'Answer identically (usually 404, or 403 for both) when the caller may not see the object, whether or not it exists. Check ownership before looking up existence.'),
  'ENUM-002': meta('ENUM-002', 'Sign-in does not reveal which users exist', 'An existing user with a wrong password and a user that does not exist are sent to the sign-in route. The status code and message must be the same. Only two failed attempts are made for the existing user.', 'medium', ['CWE-204', 'CWE-203'], [OWASP_AUTH], ['https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#authentication-and-error-messages'], 'Return one generic message and status for every failed sign-in, and keep the response time alike (hash a dummy password for unknown users).'),
  'OAUTH-001': meta('OAUTH-001', 'The authorization endpoint accepts only registered redirect URIs', 'The authorization endpoint is called with redirect URIs that look like the registered one (another host, a host with the registered one as a prefix). It must not redirect to them: the code or token would go to an attacker.', 'high', ['CWE-601', 'CWE-346'], [OWASP_AUTH], ['https://datatracker.ietf.org/doc/html/rfc9700#section-4.1'], 'Compare redirect URIs by exact string match against the registered list, and never redirect to an unregistered URI, not even with an error.'),
  'OAUTH-002': meta('OAUTH-002', 'PKCE is required', 'An authorization request without a code challenge must be refused. Without PKCE a stolen authorization code can be redeemed by anyone.', 'medium', ['CWE-345'], [OWASP_AUTH], ['https://datatracker.ietf.org/doc/html/rfc9700#section-2.1.1'], 'Require code_challenge (S256) for every authorization code request, for public and confidential clients.'),
  'OAUTH-003': meta('OAUTH-003', 'The state parameter is returned', 'A request with a state value must come back with the same state, so the client can tie the response to its request and reject forged ones.', 'low', ['CWE-352'], [OWASP_AUTH], ['https://datatracker.ietf.org/doc/html/rfc6749#section-10.12'], 'Return the state parameter unchanged in every authorization response, including errors.'),
  'OAUTH-004': meta('OAUTH-004', 'An authorization code works once', 'The same authorization code is exchanged twice at the token endpoint. The second exchange must be refused, and the tokens issued from the first should be revoked (RFC 6749 section 4.1.2).', 'high', ['CWE-294', 'CWE-384'], [OWASP_AUTH], ['https://datatracker.ietf.org/doc/html/rfc6749#section-4.1.2'], 'Make authorization codes single-use and short-lived; on a replay, reject it and revoke the tokens already issued from that code.'),
};

interface Reply { ms?: number; status?: number; headers: Record<string, string>; body: string; location?: string; error?: string }

export async function call(cfg: RunConfig, method: string, url: string, o: { headers?: Record<string, string>; body?: string; ctype?: string } = {}): Promise<Reply> {
  const headers: Record<string, string> = { 'user-agent': 'authprobe', ...(cfg.runId ? { 'x-authprobe-run': cfg.runId } : {}), accept: 'application/json, */*', ...(cfg.extraHeaders ?? {}), ...(o.headers ?? {}) };
  if (o.body !== undefined) headers['content-type'] = o.ctype ?? 'application/json';
  // Same rules as the main pass: a cookie-session API gets the token as its cookie, and writes carry the CSRF cookie and header.
  const sent = withCsrf(cfg, method, cookieMode(cfg, headers));
  try {
    const t0 = Date.now();
    const r = await fetch(url, { method, headers: sent, body: o.body, redirect: 'manual', signal: AbortSignal.timeout(cfg.timeoutMs) });
    const text = (await r.text().catch(() => '')).slice(0, 20_000);
    const hdr: Record<string, string> = {}; r.headers.forEach((v, k) => { hdr[k] = v; });
    return { status: r.status, headers: hdr, body: text, location: hdr['location'], ms: Date.now() - t0 };
  } catch (e) { return { headers: {}, body: '', error: (e as Error).message }; }
}

export const abs = (cfg: RunConfig, u: string): string => (/^https?:\/\//i.test(u) ? u : cfg.baseUrl.replace(/\/$/, '') + (u.startsWith('/') ? u : '/' + u));
export const ok2 = (s?: number): boolean => s !== undefined && s >= 200 && s < 300;
export const bearer = (t: string): Record<string, string> => ({ authorization: `Bearer ${t}` });
// Values that differ on every render and say nothing about the sign-in result: hidden form fields (Django csrfmiddlewaretoken,
// Rails authenticity_token, Laravel _token, ASP.NET __RequestVerificationToken), CSRF meta tags, and long random strings (request ids, nonces).
const blankAttr = (tag: string, attr: string): string => tag.replace(new RegExp(`\\b${attr}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]*)`, 'i'), `${attr}=""`);
export const maskVolatile = (s: string): string => s
  .replace(/<input\b[^>]*>/gi, (tag) => (/\btype\s*=\s*["']?hidden\b/i.test(tag) ? blankAttr(tag, 'value') : tag))
  .replace(/<meta\b[^>]*>/gi, (tag) => (/\bname\s*=\s*["']?[\w-]*(csrf|xsrf|token)/i.test(tag) ? blankAttr(tag, 'content') : tag))
  .replace(/[A-Za-z0-9_+/=-]{20,}/g, (m) => (/\d/.test(m) && /[A-Za-z]/.test(m) ? '~' : m));
export const shape = (s: string, hide: string[]): string => maskVolatile(hide.reduce((x, h) => (h ? x.split(h).join('') : x), s)).toLowerCase().replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/g, '#').replace(/\s+/g, ' ').trim();

export interface LifecycleInput { cfg: RunConfig; endpoints: Endpoint[]; wanted: (id: string) => boolean }
export interface LifecycleOutput { results: Result[]; metas: ScenarioMeta[] }

export async function runLifecycle({ cfg, endpoints, wanted }: LifecycleInput): Promise<LifecycleOutput> {
  const results: Result[] = []; const ran = new Set<string>();
  const lc: LifecycleConfig = cfg.lifecycle ?? { secrets: [] };
  const push = (id: string, endpoint: string, status: Result['status'], expected: string, actual: string, ev?: Result['evidence']): void => {
    ran.add(id);
    results.push({ scenarioId: id, endpoint, status, ...(status === 'FAIL' ? { severity: LIFECYCLE_META[id].severity } : {}), expected, actual, ...(ev ? { evidence: ev } : {}) });
  };
  const skip = (id: string, endpoint: string, why: string): void => push(id, endpoint, 'SKIP', '-', why);
  const cr = cfg.credentials;

  // ---------- SESS-001 ----------
  if (wanted('SESS-001') && (cfg.lifecycle?.logout || cfg.refreshToken)) {
    const id = 'SESS-001';
    const logoutEp = lc.logout
      ? endpoints.find((e) => ruleMatches(lc.logout!, e.method, e.path)) ?? (() => { const m = /^([A-Z]+)\s+(\S+)$/.exec(lc.logout!.trim()); return m ? ({ method: m[1], path: m[2], requestPath: m[2] } as Endpoint) : undefined; })()
      : endpoints.find((e) => /(^|[/_-])(log_?out|sign_?out|log_?off|sign_?off)([/_?-]|$)/i.test(e.path) && !e.relativeTo);
    if (!logoutEp) { if (lc.logout) skip(id, '(session)', `the logout route "${lc.logout}" was not understood; use "METHOD /path"`); }
    else if (!cfg.refreshToken) skip(id, `${logoutEp.method} ${logoutEp.path}`, 'a disposable token is needed (--token-cmd prints a fresh one), otherwise logging out would end the token used for the rest of the run');
    else if (!['GET', 'HEAD', 'OPTIONS'].includes(logoutEp.method) && !cfg.includeMutating) skip(id, `${logoutEp.method} ${logoutEp.path}`, 'logout is a state-changing request; add --include-mutating (on by default for localhost)');
    else {
      const label = `${logoutEp.method} ${logoutEp.path}`;
      const token = await cfg.refreshToken('valid').catch(() => undefined);
      if (!token) skip(id, label, 'a disposable token is needed (--token-cmd prints a fresh one each time it runs), otherwise logging out would end the token used for the rest of the run');
      else {
        lc.secrets.push(token);
        const candidates = endpoints.filter((e) => e.method === 'GET' && !e.public && !e.relativeTo && !/\{[^}]+\}/.test(e.path) && e !== logoutEp).slice(0, 8);
        let using: Endpoint | undefined;
        // Same Accept header as the main probes: browser-style apps answer "*/*" with a sign-in redirect where an API client gets 401.
        const asApi = { ...bearer(token), accept: Object.entries(cfg.extraHeaders ?? {}).find(([k]) => k.toLowerCase() === 'accept')?.[1] ?? 'application/json' };
        for (const c of candidates) { const r = await call(cfg, 'GET', abs(cfg, c.requestPath), { headers: asApi }); if (ok2(r.status)) { using = c; break; } }
        if (!using) skip(id, label, 'no GET endpoint accepted the fresh token, so there is nothing to compare before and after logout');
        else {
          const out = await call(cfg, logoutEp.method, abs(cfg, logoutEp.requestPath ?? logoutEp.path), { headers: asApi, ...(logoutEp.method === 'GET' ? {} : { body: '{}' }) });
          const again = await call(cfg, 'GET', abs(cfg, using.requestPath), { headers: asApi });
          const ev = { method: 'GET', url: abs(cfg, using.requestPath), status: again.status, note: `logout answered ${out.status ?? out.error}` };
          if (out.status === undefined || out.status >= 500) push(id, label, 'ERROR', 'logout accepted', `logout request failed (${out.error ?? 'HTTP ' + out.status}); cannot judge`, ev);
          else if (out.status === 400 || out.status === 422) push(id, label, 'ERROR', 'logout accepted', `logout answered HTTP ${out.status}: it probably needs a body such as the refresh token; the token was not logged out`, ev);
          else if (out.status === 401 || out.status === 403 || out.status === 404) push(id, label, 'SKIP', '-', `logout answered HTTP ${out.status} with the fresh token, so it was not logged out`, ev);
          else if (again.status === 401 || again.status === 403) push(id, label, 'PASS', 'the token is refused after logout', `HTTP ${again.status} on ${using.method} ${using.path} after logout (it answered 2xx before)`, ev);
          else if (isSignInRedirect(again.status, again.location)) push(id, label, 'PASS', 'the token is refused after logout', `HTTP ${again.status} redirect to the sign-in page (${again.location}) on ${using.method} ${using.path} after logout (it answered 2xx before)`, ev);
          else if (ok2(again.status)) push(id, label, 'FAIL', 'the token is refused after logout', `${using.method} ${using.path} still answers HTTP ${again.status} with the token after logout answered HTTP ${out.status}: the token was not revoked`, ev);
          else push(id, label, 'ERROR', 'the token is refused after logout', `HTTP ${again.status ?? again.error} on ${using.method} ${using.path} after logout; not conclusive`, ev);
        }
      }
    }
  }

  // ---------- SESS-002 ----------
  if (wanted('SESS-002') && lc.refreshTokenCmd?.length) {
    const id = 'SESS-002'; const url = lc.refreshUrl;
    if (!url) skip(id, '(token endpoint)', 'the token endpoint is unknown; give --refresh-url or --token-url');
    else {
      let r1: string | undefined;
      try { r1 = await tokenFromCommand(lc.refreshTokenCmd); lc.secrets.push(r1); } catch (e) { skip(id, `POST ${url}`, `the refresh token command failed: ${(e as Error).message}`); }
      if (r1) {
        const form = (rt: string): string => new URLSearchParams({ grant_type: 'refresh_token', refresh_token: rt, ...(lc.clientId ? { client_id: lc.clientId } : {}) }).toString();
        const a = await call(cfg, 'POST', abs(cfg, url), { body: form(r1), ctype: 'application/x-www-form-urlencoded' });
        const fresh = (() => { try { const j = JSON.parse(a.body) as { access_token?: string; refresh_token?: string }; if (j.access_token) lc.secrets.push(j.access_token); if (j.refresh_token) lc.secrets.push(j.refresh_token); return j; } catch { return undefined; } })();
        const b = await call(cfg, 'POST', abs(cfg, url), { body: form(r1), ctype: 'application/x-www-form-urlencoded' });
        const ev = { method: 'POST', url: abs(cfg, url), status: b.status, note: `first use answered ${a.status ?? a.error}` };
        if (!ok2(a.status)) push(id, `POST ${url}`, 'ERROR', 'the first use succeeds', `the first use of the refresh token was refused (HTTP ${a.status ?? a.error}); check --refresh-token-cmd and --client-id`, ev);
        else if (ok2(b.status)) push(id, `POST ${url}`, 'FAIL', 'the second use is refused', `the same refresh token was accepted a second time (HTTP ${b.status})${fresh?.refresh_token ? ' although a new refresh token had been issued' : ''}: no rotation or reuse detection`, ev);
        else push(id, `POST ${url}`, 'PASS', 'the second use is refused', `HTTP ${b.status} on the second use`, ev);
      }
    }
  }

  // ---------- ENUM-001 ----------
  if (wanted('ENUM-001') && cr.valid && cr.otherUser) {
    const id = 'ENUM-001';
    const fake = (sample: string): string => (/^\d+$/.test(sample) ? '987654321' : /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(sample) ? randomUUID() : /^[0-9a-f]{24}$/i.test(sample) ? randomBytes(12).toString('hex') : `authprobe-none-${randomBytes(4).toString('hex')}`);
    // Routes with one id parameter (using the sample id), plus the concrete paths listed in --owned-resources: their last id-like segment is the real object.
    const idLike = (s: string): boolean => /^\d+$/.test(s) || /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(s) || /^[0-9a-f]{16,}$/i.test(s) || (/[0-9]/.test(s) && s.length >= 6);
    const concrete = endpoints.filter((e) => e.method === 'GET' && e.owned && !e.public).map((e) => {
      const segs = e.requestPath.split('?')[0].split('/'); let i = -1; for (let k = segs.length - 1; k > 0; k--) if (idLike(segs[k])) { i = k; break; }
      return i < 0 ? undefined : { e, i };
    }).filter((x): x is { e: Endpoint; i: number } => !!x);
    const templated = endpoints.filter((e) => e.method === 'GET' && !e.public && !e.relativeTo && !e.owned && (e.path.match(/\{\w+\}|\/:\w+/g) ?? []).length === 1).map((e) => ({ e, i: e.path.split('/').findIndex((s) => /^\{\w+\}$|^:\w+$/.test(s)) }));
    const cands = [...concrete, ...templated].slice(0, 16);
    for (const { e, i } of cands) {
      const label = `${e.method} ${e.owned ? e.requestPath : e.path}`;
      const sample = e.requestPath.split('/')[i] ?? '1';
      const mine = await call(cfg, 'GET', abs(cfg, e.requestPath), { headers: bearer(cr.valid) });
      if (!ok2(mine.status)) continue;   // the sample id is not a real object of the main user: nothing to compare
      const other = await call(cfg, 'GET', abs(cfg, e.requestPath), { headers: bearer(cr.otherUser) });
      const missingPath = e.requestPath.split('/').map((s, k) => (k === i ? encodeURIComponent(fake(sample)) : s)).join('/');
      const none = await call(cfg, 'GET', abs(cfg, missingPath), { headers: bearer(cr.otherUser) });
      const ev = { method: 'GET', url: abs(cfg, e.requestPath), status: other.status, note: `made-up id answered ${none.status ?? none.error}` };
      if (other.status === undefined || none.status === undefined) continue;
      if (ok2(other.status)) { push(id, label, 'SKIP', '-', 'the second user can read the sample object (see the BOLA checks); an existence oracle cannot be judged here', ev); continue; }
      if ([401, 403, 404].includes(other.status) && [401, 403, 404].includes(none.status) && other.status !== none.status) push(id, label, 'FAIL', 'the same answer for an existing foreign id and a made-up id', `an existing id owned by someone else answers HTTP ${other.status}, a made-up id answers HTTP ${none.status}: the status reveals which ids exist`, ev);
      else if (other.status === none.status || shape(other.body, [sample]) === shape(none.body, [sample])) push(id, label, 'PASS', 'the same answer for an existing foreign id and a made-up id', `both answer HTTP ${other.status}${other.status !== none.status ? ` / ${none.status} with the same message` : ''}`, ev);
      else push(id, label, 'SKIP', '-', `answers differ (${other.status} and ${none.status}) in a way that does not look like an existence oracle`, ev);
    }
  }

  if (wanted('ENUM-001') && cr.valid && cr.otherUser && !results.some((x) => x.scenarioId === 'ENUM-001')) skip('ENUM-001', '(routes with an id)', 'no GET route with one id parameter answered 2xx for the main token with its sample id, so there was no real object to compare; list real ids with --owned-resources ("GET /records/<real id>" lines; they are used directly)');

  // ---------- ENUM-002 ----------
  if (wanted('ENUM-002') && lc.login) {
    const id = 'ENUM-002'; const L = lc.login; const url = abs(cfg, L.url); const label = `POST ${L.url}`;
    const send = (user: string): Promise<Reply> => {
      const fields = { [L.userField]: user, [L.passwordField]: `authprobe-wrong-${randomBytes(4).toString('hex')}` };
      return L.form ? call(cfg, 'POST', url, { body: new URLSearchParams(fields).toString(), ctype: 'application/x-www-form-urlencoded' }) : call(cfg, 'POST', url, { body: JSON.stringify(fields) });
    };
    // The made-up user has the same shape as the real one (same domain for an e-mail, same digit count for a number), so input validation treats both alike.
    const rnd = randomBytes(4).toString('hex');
    const unknown = L.user.includes('@') ? `authprobe-nouser-${rnd}@${L.user.split('@').pop()}` : /^\d+$/.test(L.user) ? String(10 ** (L.user.length - 1) + parseInt(rnd, 16) % (9 * 10 ** (L.user.length - 1))) : `authprobe-nouser-${rnd}`;
    const known = await send(L.user); const none = await send(unknown);
    const ev = { method: 'POST', url, status: known.status, note: `unknown user answered ${none.status ?? none.error}` };
    const blocked = (r: Reply): boolean => r.status === 419 || r.status === 415 || r.status === 400 || r.status === 422 || (r.status === 403 && /csrf|xsrf|forgery|token mismatch|origin|referer/i.test(r.body + JSON.stringify(r.headers)));
    if (known.status === undefined || none.status === undefined) push(id, label, 'ERROR', 'the same answer', `request failed (${known.error ?? none.error})`, ev);
    else if (ok2(known.status) && /"(auth_token|access_token|id_token|token|jwt|session)"\s*:\s*"/i.test(known.body)) push(id, label, 'SKIP', '-', 'the wrong password was accepted for the existing user; this is not an enumeration question (see the other checks)', ev);
    else if (known.status === 429 || none.status === 429) push(id, label, 'SKIP', '-', 'the sign-in is rate limited; run it again later', ev);
    else if (blocked(known) && blocked(none)) push(id, label, 'SKIP', '-', `inconclusive: both attempts were stopped before the password was checked (HTTP ${known.status} and ${none.status}: CSRF or input validation). Pass --csrf-cookie / --login-fields so the request reaches the credential check`, ev);
    else if (known.status !== none.status) push(id, label, 'FAIL', 'the same status for an unknown user and a wrong password', `an existing user answers HTTP ${known.status}, an unknown user HTTP ${none.status}`, ev);
    else if (shape(known.body, [L.user, 'authprobe-wrong']) !== shape(none.body, [unknown, 'authprobe-wrong'])) push(id, label, 'FAIL', 'the same message for an unknown user and a wrong password', `both answer HTTP ${known.status} but the message differs`, ev);
    else {
      // Same status and message: compare how long each takes (an unknown user that skips the password hash answers much faster).
      const tries = lc.timingTries ?? 3;
      const kt: number[] = known.ms !== undefined ? [known.ms] : []; const nt: number[] = none.ms !== undefined ? [none.ms] : [];
      for (let k = 1; k < tries; k++) { const a = await send(L.user); const b = await send(unknown); if (a.ms !== undefined && a.status === known.status) kt.push(a.ms); if (b.ms !== undefined && b.status === none.status) nt.push(b.ms); }
      const med = (x: number[]): number => { const s = [...x].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
      if (kt.length >= 2 && nt.length >= 2) {
        const mk = med(kt); const mn = med(nt); const hi = Math.max(mk, mn); const lo = Math.max(1, Math.min(mk, mn));
        if (hi / lo >= 3 && hi - lo >= 20) { push(id, label, 'FAIL', 'the same response time for an unknown user and a wrong password', `same status and message, but the median time differs: ${mk} ms for an existing user, ${mn} ms for an unknown user (${kt.length} attempts each)`, ev); }
        else push(id, label, 'PASS', 'the same answer for an unknown user and a wrong password', `both answer HTTP ${known.status} with the same message; median time ${mk} ms and ${mn} ms`, ev);
      } else push(id, label, 'PASS', 'the same answer for an unknown user and a wrong password', `both answer HTTP ${known.status} with the same message (timing not compared)`, ev);
    }
  }

  // ---------- OAUTH ----------
  const oa = lc.oauth;
  if (oa && ['OAUTH-001', 'OAUTH-002', 'OAUTH-003'].some(wanted)) {
    const auth = (o: { redirect?: string; challenge?: boolean; state?: string }): Promise<Reply> => {
      const q = new URLSearchParams({ response_type: 'code', client_id: oa.clientId, redirect_uri: o.redirect ?? oa.redirectUri, scope: 'openid', ...(o.state ? { state: o.state } : {}), ...(o.challenge === false ? {} : { code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', code_challenge_method: 'S256' }) });
      const u = abs(cfg, oa.authorizeUrl); return call(cfg, 'GET', u + (u.includes('?') ? '&' : '?') + q.toString(), { headers: { ...(cr.valid && oa.useToken ? bearer(cr.valid) : {}), ...(cfg.sessionCookie ? { cookie: cfg.sessionCookie } : {}) } });
    };
    const label = `GET ${oa.authorizeUrl}`;
    const goesTo = (r: Reply, prefix: string): boolean => !!r.location && r.location.startsWith(prefix);
    const base = await auth({ state: 'authprobe-s0' });
    const baseEv = { method: 'GET', url: abs(cfg, oa.authorizeUrl), status: base.status };
    const baseOk = base.status !== undefined && base.status >= 200 && base.status < 400;
    if (!baseOk) { for (const id of ['OAUTH-001', 'OAUTH-002', 'OAUTH-003']) if (wanted(id)) push(id, label, 'ERROR', 'a valid authorization request is accepted', `the baseline request with the registered client and redirect URI answered HTTP ${base.status ?? base.error}; check --oauth-client-id, --oauth-redirect-uri and --oauth-authorize-url`, baseEv); }
    else {
      const loggedIn = goesTo(base, oa.redirectUri);   // the server went straight back to the client: a session exists, so codes are issued
      if (wanted('OAUTH-001')) {
        const u = new URL(oa.redirectUri);
        const variants = [`https://evil.example/${u.pathname.replace(/^\//, '')}`, `${u.protocol}//${u.host}.evil.example${u.pathname}`, `${u.protocol}//evil.example@${u.host}${u.pathname}`];
        let bad: { v: string; r: Reply } | undefined; let inconclusive = 0;
        for (const v of variants) { const r = await auth({ redirect: v }); if (r.location && (r.location.startsWith(v.split('?')[0]) || /^https?:\/\/evil\.example/i.test(r.location) || new URL(r.location, abs(cfg, oa.authorizeUrl)).hostname.endsWith('.evil.example'))) { bad = { v, r }; break; } if (!r.status || r.status < 300 || r.status >= 400) { if (r.status && r.status < 300 && /error|invalid|mismatch/i.test(r.body)) continue; if (r.status && r.status < 300) inconclusive++; } }
        if (bad) push('OAUTH-001', label, 'FAIL', 'an unregistered redirect URI is never redirected to', `the authorization endpoint redirected to a look-alike redirect URI (${new URL(bad.v).host}) with HTTP ${bad.r.status}${/[?&]code=/.test(bad.r.location ?? '') ? ', including an authorization code' : ''}`, { method: 'GET', url: abs(cfg, oa.authorizeUrl), status: bad.r.status, note: `redirect_uri=${bad.v}` });
        else if (inconclusive === variants.length && !loggedIn) push('OAUTH-001', label, 'SKIP', '-', 'the endpoint answers 200 for look-alike redirect URIs without refusing them, probably a sign-in page that checks later; run with a signed-in session (--session-cookie) to settle it', baseEv);
        else push('OAUTH-001', label, 'PASS', 'an unregistered redirect URI is never redirected to', `${variants.length} look-alike redirect URIs were refused or not redirected to`, baseEv);
      }
      if (wanted('OAUTH-002')) {
        const r = await auth({ challenge: false });
        if (goesTo(r, oa.redirectUri) && /[?&]code=/.test(r.location!)) push('OAUTH-002', label, 'FAIL', 'a request without a code challenge is refused', 'the endpoint issued an authorization code to a request without code_challenge: PKCE is not required', { method: 'GET', url: abs(cfg, oa.authorizeUrl), status: r.status });
        else if (/[?&]error=/.test(r.location ?? '') || (r.status !== undefined && r.status >= 400 && r.status < 500)) push('OAUTH-002', label, 'PASS', 'a request without a code challenge is refused', `HTTP ${r.status}${r.location ? ' with an error redirect' : ''}`, { method: 'GET', url: abs(cfg, oa.authorizeUrl), status: r.status });
        else push('OAUTH-002', label, 'SKIP', '-', 'no code was issued and no error was returned (a sign-in is probably needed first); run with a signed-in session (--session-cookie or --oauth-use-token)', { method: 'GET', url: abs(cfg, oa.authorizeUrl), status: r.status });
      }
      if (wanted('OAUTH-003')) {
        const s = `authprobe-${randomBytes(3).toString('hex')}`; const r = await auth({ state: s });
        if (goesTo(r, oa.redirectUri)) { if (r.location!.includes(`state=${s}`)) push('OAUTH-003', label, 'PASS', 'the state value is returned unchanged', 'the redirect carries the same state', { method: 'GET', url: abs(cfg, oa.authorizeUrl), status: r.status }); else push('OAUTH-003', label, 'FAIL', 'the state value is returned unchanged', 'the redirect to the client does not carry the state that was sent', { method: 'GET', url: abs(cfg, oa.authorizeUrl), status: r.status }); }
        else push('OAUTH-003', label, 'SKIP', '-', 'the endpoint did not redirect back to the client (a sign-in is probably needed first); run with a signed-in session', { method: 'GET', url: abs(cfg, oa.authorizeUrl), status: r.status });
      }
    }
  }
  if (oa && wanted('OAUTH-004') && oa.codeCmd?.length) {
    const id = 'OAUTH-004'; const tokenUrl = oa.tokenUrl; const label = `POST ${tokenUrl ?? '(token endpoint)'}`;
    if (!tokenUrl) skip(id, label, 'the token endpoint is unknown; give --oauth-token-url');
    else {
      let code: string | undefined;
      try { code = await tokenFromCommand(oa.codeCmd); lc.secrets.push(code); } catch (e) { skip(id, label, `the code command failed: ${(e as Error).message}`); }
      if (code) {
        const form = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: oa.redirectUri, client_id: oa.clientId, ...(oa.verifier ? { code_verifier: oa.verifier } : {}) }).toString();
        const a = await call(cfg, 'POST', abs(cfg, tokenUrl), { body: form, ctype: 'application/x-www-form-urlencoded' });
        try { const j = JSON.parse(a.body) as Record<string, string>; for (const k of ['access_token', 'refresh_token', 'id_token']) if (j[k]) lc.secrets.push(j[k]); } catch { /* not JSON */ }
        const b = await call(cfg, 'POST', abs(cfg, tokenUrl), { body: form, ctype: 'application/x-www-form-urlencoded' });
        const ev = { method: 'POST', url: abs(cfg, tokenUrl), status: b.status, note: `first exchange answered ${a.status ?? a.error}` };
        if (!ok2(a.status)) push(id, label, 'ERROR', 'the first exchange succeeds', `the first exchange was refused (HTTP ${a.status ?? a.error}); check the code command, --oauth-redirect-uri and --oauth-code-verifier`, ev);
        else if (ok2(b.status)) push(id, label, 'FAIL', 'the second exchange is refused', `the same authorization code was exchanged a second time (HTTP ${b.status})`, ev);
        else push(id, label, 'PASS', 'the second exchange is refused', `HTTP ${b.status} on the second exchange`, ev);
      }
    }
  }

  return { results, metas: [...ran].sort().map((i) => LIFECYCLE_META[i]) };
}
