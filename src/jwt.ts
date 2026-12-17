import { createHmac } from 'node:crypto';

const b64u = (b: Buffer | string): string =>
  Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s: string): Buffer => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
}

export function isJwt(token: string): boolean {
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(token);
}

export function decodeJwt(token: string): DecodedJwt | null {
  if (!isJwt(token)) return null;
  const [h, p, s] = token.split('.');
  try {
    return {
      header: JSON.parse(fromB64u(h).toString('utf8')),
      payload: JSON.parse(fromB64u(p).toString('utf8')),
      signature: s,
    };
  } catch {
    return null;
  }
}

function encode(header: object, payload: object, signature: string): string {
  return `${b64u(JSON.stringify(header))}.${b64u(JSON.stringify(payload))}.${signature}`;
}

/** Unsigned token with alg "none" (RFC 8725 §3.2). */
export function algNone(token: string): string | null {
  const d = decodeJwt(token);
  return d ? encode({ ...d.header, alg: 'none' }, d.payload, '') : null;
}

/** Original header and payload with the signature bytes altered. */
export function badSignature(token: string): string | null {
  const d = decodeJwt(token);
  if (!d) return null;
  const sig = d.signature || 'AAAA';
  const flipped = (sig[0] === 'A' ? 'B' : 'A') + sig.slice(1);
  return `${token.split('.').slice(0, 2).join('.')}.${flipped}`;
}

/** Payload modified (privilege escalation attempt) while the old signature is kept. */
export function tamperedClaims(token: string): string | null {
  const d = decodeJwt(token);
  if (!d) return null;
  const payload = { ...d.payload, scope: 'admin *', roles: ['admin'], sub: 'tampered-subject' };
  const [h, , s] = token.split('.');
  return `${h}.${b64u(JSON.stringify(payload))}.${s}`;
}

/** Re-signed with HMAC-SHA256 and a well-known weak key; tests key/alg confusion (RFC 8725 §3.1). */
export function weakHmac(token: string, secret = ''): string | null {
  const d = decodeJwt(token);
  if (!d) return null;
  const head = b64u(JSON.stringify({ ...d.header, alg: 'HS256' }));
  const body = b64u(JSON.stringify(d.payload));
  const sig = b64u(createHmac('sha256', secret).update(`${head}.${body}`).digest());
  return `${head}.${body}.${sig}`;
}

/** HS256 token signed with an empty key whose header points at an untrusted key source (kid traversal + jku, RFC 8725 section 3.10). */
export function untrustedKeyRef(token: string): string | null {
  const d = decodeJwt(token);
  if (!d) return null;
  const head = b64u(JSON.stringify({ ...d.header, alg: 'HS256', kid: '../../../../../../dev/null', jku: 'https://untrusted.invalid/jwks.json' }));
  const body = b64u(JSON.stringify(d.payload));
  const sig = b64u(createHmac('sha256', '').update(`${head}.${body}`).digest());
  return `${head}.${body}.${sig}`;
}

/** Mint an HS256 JWT with a secret the caller owns (local/dev/test environments where the signing key is known). */
export function mintHs256(payload: Record<string, unknown>, secret: string, ttlSeconds = 600): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const body = { iat: now, exp: now + ttlSeconds, ...payload };
  const input = `${b64u(JSON.stringify(header))}.${b64u(JSON.stringify(body))}`;
  return `${input}.${b64u(createHmac('sha256', secret).update(input).digest())}`;
}

const CLIENT_CLAIMS = ['azp', 'client_id', 'cid', 'appid', 'app_id'];
/** A correctly signed token for an application that is NOT registered/allow-listed: same user claims, different client identity. */
export function unregisteredAppJwt(base: Record<string, unknown>, secret: string, clientId = 'authprobe-unlisted-app'): string {
  const payload: Record<string, unknown> = { ...base };
  delete payload.exp; delete payload.iat; delete payload.nbf; delete payload.jti;
  const present = CLIENT_CLAIMS.filter((c) => c in payload);
  for (const c of present.length ? present : ['client_id', 'azp']) payload[c] = clientId;
  return mintHs256(payload, secret);
}

/** Sign exactly the claims given (no automatic iat/exp), HS256. Used to build tokens that are valid except for one deliberate defect. */
export function signHs256(payload: Record<string, unknown>, secret: string, header: Record<string, unknown> = {}): string {
  const input = `${b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT', ...header }))}.${b64u(JSON.stringify(payload))}`;
  return `${input}.${b64u(createHmac('sha256', secret).update(input).digest())}`;
}

const nowS = (): number => Math.floor(Date.now() / 1000);
const CLAIM_HOLDERS = ['scope', 'scp', 'roles', 'role', 'permissions', 'groups', 'authorities', 'is_admin'];

export type ClaimMutation = 'control' | 'no-exp' | 'future-nbf' | 'expired' | 'wrong-aud' | 'no-aud-azp' | 'wrong-iss' | 'wrong-scope';

/**
 * Re-sign the supplied token's claims with a known HS256 secret after changing ONE thing. Because the signature is valid,
 * the request gets past signature verification and exercises the claim check itself (a tampered token with the original
 * signature would only ever test signature verification).
 */
export function resignWith(token: string, secret: string, mutation: ClaimMutation): string | null {
  const d = decodeJwt(token);
  if (!d) return null;
  const p: Record<string, unknown> = { ...d.payload };
  const t = nowS();
  switch (mutation) {
    case 'control': p.iat = t; p.exp = t + 600; delete p.nbf; break;
    case 'no-exp': p.iat = t; delete p.exp; delete p.nbf; break;
    case 'future-nbf': p.iat = t; p.nbf = t + 3600; p.exp = t + 7200; break;
    case 'expired': p.exp = 1; p.nbf = 1; delete p.iat; break;
    case 'wrong-aud': p.iat = t; p.exp = t + 600; delete p.nbf; p.aud = 'https://authprobe.invalid/other-api'; break;
    case 'no-aud-azp': p.iat = t; p.exp = t + 600; delete p.nbf; delete p.aud; delete p.azp; break;
    case 'wrong-iss': p.iat = t; p.exp = t + 600; delete p.nbf; p.iss = 'https://authprobe.invalid/issuer'; break;
    case 'wrong-scope':
      p.iat = t; p.exp = t + 600; delete p.nbf;
      for (const k of CLAIM_HOLDERS) if (k in p) delete p[k];
      p.scope = 'authprobe.no-such-scope';
      break;
  }
  return signHs256(p, secret, { alg: 'HS256', ...(typeof d.header.kid === 'string' ? { kid: d.header.kid } : {}) });
}

/** A self-signed JWT (random key) with plausible claims: what an attacker can build without any credential. */
export function selfSignedJwt(base: Record<string, unknown> | null): string {
  const t = nowS();
  return signHs256({ sub: 'authprobe', iss: 'https://authprobe.invalid', iat: t, exp: t + 600, ...(base ?? {}) }, 'authprobe-random-' + t);
}

export const opaqueToken = (): string => Array.from({ length: 32 }, (_, i) => ((i * 7 + 3) % 16).toString(16)).join('');
