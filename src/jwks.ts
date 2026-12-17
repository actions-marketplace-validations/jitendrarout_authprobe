import { createPublicKey } from 'node:crypto';

interface Jwk { kty?: string; kid?: string; use?: string; alg?: string; [k: string]: unknown }

/** Pick the RSA or EC key from a JWKS document (the one matching `kid` when given) and return it as a PEM public key. */
export function pemFromJwks(doc: string, kid?: string): { pem: string; kid?: string; kty?: string } {
  let j: { keys?: Jwk[] };
  try { j = JSON.parse(doc); } catch { throw new Error('JWKS is not valid JSON'); }
  const keys = (j.keys ?? []).filter((k) => (k.kty === 'RSA' || k.kty === 'EC') && k.use !== 'enc');
  if (!keys.length) throw new Error('JWKS contains no RSA or EC signing keys');
  const key = (kid ? keys.find((k) => k.kid === kid) : undefined) ?? keys[0];
  const pem = createPublicKey({ key: key as never, format: 'jwk' }).export({ type: 'spki', format: 'pem' }).toString();
  return { pem, kid: key.kid, kty: key.kty };
}

export async function fetchJwks(url: string, timeoutMs = 10000): Promise<string> {
  const u = new URL(url);
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1', '::1', '[::1]'].includes(u.hostname)) throw new Error('--jwks-url must use https (plain http only for localhost)');
  const res = await fetch(u, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`JWKS request returned HTTP ${res.status}`);
  return await res.text();
}
