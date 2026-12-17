import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { mintHs256 } from './jwt.js';

const run = promisify(execFile);

export interface TokenSpec {
  url: string;
  grant?: 'client_credentials' | 'password';
  clientId?: string;
  clientSecret?: string;
  username?: string;
  password?: string;
  scope?: string;
  audience?: string;
  clientAuth?: 'basic' | 'body' | 'jwt'; // how the client authenticates: HTTP Basic (default), form body, or a client_secret_jwt assertion signed with the secret (RFC 7523)
}
export type OAuthClientCredentials = Omit<TokenSpec, 'url'> & { tokenUrl: string; clientId: string; clientSecret: string };

/** Requests an access token from an OAuth 2.0 token endpoint (RFC 6749 4.4 client credentials, or 4.3 password). Secrets are never logged. */
export async function fetchToken(c: TokenSpec): Promise<string> {
  const u = new URL(c.url);
  const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(u.hostname);
  if (u.protocol !== 'https:' && !loopback) throw new Error('refusing to send credentials over plain HTTP; use an https token URL');
  const grant = c.grant ?? 'client_credentials';
  const body = new URLSearchParams({ grant_type: grant });
  if (grant === 'password') {
    if (!c.username || !c.password) throw new Error('password grant needs a username and password');
    body.set('username', c.username); body.set('password', c.password);
  }
  if (c.scope) body.set('scope', c.scope);
  if (c.audience) body.set('audience', c.audience);
  const headers: Record<string, string> = { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' };
  if (c.clientId && c.clientSecret) {
    if (c.clientAuth === 'jwt') {
      body.set('client_id', c.clientId);
      body.set('client_assertion_type', 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer');
      body.set('client_assertion', mintHs256({ iss: c.clientId, sub: c.clientId, aud: c.url, jti: randomUUID() }, c.clientSecret, 120));
    } else if ((c.clientAuth ?? 'basic') === 'basic') headers.authorization = `Basic ${Buffer.from(`${encodeURIComponent(c.clientId)}:${encodeURIComponent(c.clientSecret)}`).toString('base64')}`;
    else { body.set('client_id', c.clientId); body.set('client_secret', c.clientSecret); }
  } else if (c.clientId) body.set('client_id', c.clientId); // public client
  else if (grant === 'client_credentials') throw new Error('client credentials grant needs a client id and secret');
  const res = await fetch(c.url, { method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    let detail = ''; try { const j: any = await res.json(); detail = j.error ? ` (${String(j.error).slice(0, 60)})` : ''; } catch { /* no json body */ }
    throw new Error(`token endpoint returned HTTP ${res.status}${detail}`);
  }
  const json: any = await res.json();
  if (!json.access_token) throw new Error('token endpoint response has no access_token');
  return String(json.access_token);
}

/** OAuth 2.0 client-credentials grant (kept for library users). */
export function fetchClientCredentialsToken(c: OAuthClientCredentials): Promise<string> {
  return fetchToken({ ...c, url: c.tokenUrl, grant: 'client_credentials' });
}

/** Run a user-supplied command (no shell) that prints a token on stdout. */
export async function tokenFromCommand(argv: string[]): Promise<string> {
  const [cmd, ...args] = argv;
  const { stdout } = await run(cmd, args, { timeout: 30_000 });
  const t = stdout.trim();
  if (!t) throw new Error('token command produced no output');
  return t;
}

export function tokenFromEnv(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

/** Every form a secret can take once it has been put into a URL, a JSON string, a form body or a header. */
export function secretForms(s: string): string[] {
  const forms = new Set<string>([s]);
  const add = (x: string) => { if (x.length > 6) forms.add(x); };
  add(encodeURIComponent(s)); add(encodeURI(s)); add(encodeURIComponent(s).replace(/%20/g, '+'));
  add(JSON.stringify(s).slice(1, -1)); add(JSON.stringify(s).slice(1, -1).replace(/\//g, '\\/'));
  add(Buffer.from(s).toString('base64')); add(Buffer.from(s).toString('base64url'));
  add(encodeURIComponent(encodeURIComponent(s)));
  // JWT-shaped values: each long segment on its own (a payload or signature quoted alone still identifies the token)
  if (/^[\w-]+\.[\w-]+\.\S*$/.test(s)) for (const seg of s.split('.')) if (seg.length >= 16) add(seg);
  // a cookie or header value that carries the secret after "name="
  const eq = s.indexOf('=');
  if (eq > 0 && eq < s.length - 8) add(s.slice(eq + 1));
  return [...forms].sort((a, b) => b.length - a.length);
}

/** Remove any known secrets (in every encoding) and bearer values from text destined for logs/reports. */
export function redact(text: string, secrets: Array<string | undefined>): string {
  return redactSecrets(text.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]'), secrets);
}

/** Only the known secrets, in every encoding (no generic pattern, so descriptive text is left alone). */
export function redactSecrets(text: string, secrets: Array<string | undefined>): string {
  let out = text;
  for (const s of secrets) if (s && s.length > 6) for (const f of secretForms(s)) out = out.split(f).join('[REDACTED]');
  return out;
}

/** Secrets that must never reach a report file: every credential, role token and sensitive header value. */
export function secretsOf(credentials: object, roles?: Array<{ token: string }>, extraHeaders?: Record<string, string>): string[] {
  const out: string[] = [];
  for (const v of Object.values(credentials)) if (typeof v === 'string' && v.length > 6) out.push(v);
  for (const r of roles ?? []) out.push(r.token);
  for (const [k, v] of Object.entries(extraHeaders ?? {})) if (/auth|token|key|secret|cookie|session|csrf|bearer/i.test(k) && v.length > 6) out.push(v);
  return out;
}
