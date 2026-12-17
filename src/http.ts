import type { RunConfig } from './types.js';

/** Cookie-session mode: turn "Authorization: Bearer X" into "Cookie: name=X" (probes without credentials stay without). */
export function cookieMode(cfg: RunConfig, h: Record<string, string>): Record<string, string> {
  if (!cfg.sessionCookie) return h;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(h)) {
    const m = k.toLowerCase() === 'authorization' ? /^Bearer\s+(.*)$/i.exec(v) : null;
    if (m) out['cookie'] = `${cfg.sessionCookie}=${m[1]}`; else out[k] = v;
  }
  return out;
}

/**
 * Apps with CSRF protection answer a state-changing request that lacks the CSRF cookie/header with 403 before authentication is even looked at,
 * which would make every credential-less write probe "pass" for the wrong reason. With a CSRF token the request gets past that layer.
 */
export function withCsrf(cfg: Pick<RunConfig, 'csrf'>, method: string, h: Record<string, string>): Record<string, string> {
  const c = cfg.csrf;
  if (!c || ['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) return h;
  const out = { ...h };
  const have = Object.keys(out).find((k) => k.toLowerCase() === 'cookie');
  const pair = `${c.cookie}=${c.value}`;
  if (have) { if (!out[have].includes(`${c.cookie}=`)) out[have] = `${out[have]}; ${pair}`; } else out['cookie'] = pair;
  if (!Object.keys(out).some((k) => k.toLowerCase() === c.header.toLowerCase())) out[c.header] = c.value;
  return out;
}

