// Intentionally vulnerable demo API used to validate authprobe. NEVER deploy this.
import http from 'node:http';
import { createHmac } from 'node:crypto';

export const SECRET = 'fixture-secret';
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = (s) => JSON.parse(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));

export function sign(payload, secret = SECRET) {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify(payload));
  return `${h}.${p}.${b64u(createHmac('sha256', secret).update(`${h}.${p}`).digest())}`;
}

/** mode: 'strict' | 'skip-signature' | 'allow-none' */
function verify(token, mode = 'strict') {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let header, payload;
  try { header = dec(parts[0]); payload = dec(parts[1]); } catch { return null; }
  if (mode === 'allow-none' && String(header.alg).toLowerCase() === 'none') return payload;
  if (mode !== 'skip-signature') {
    if (header.alg !== 'HS256') return null;
    const expect = b64u(createHmac('sha256', SECRET).update(`${parts[0]}.${parts[1]}`).digest());
    if (expect !== parts[2]) return null;
  }
  if (payload.exp && payload.exp < Date.now() / 1000) return null;
  return payload;
}

export function startFixture(port = 0) {
  const server = http.createServer((req, res) => {
    // a reasonably hardened server: security headers everywhere, ambiguous duplicate Authorization headers refused
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('x-frame-options', 'DENY'); res.setHeader('content-security-policy', "default-src 'none'");
    if (req.rawHeaders.filter((h, i) => i % 2 === 0 && h.toLowerCase() === 'authorization').length > 1) { res.writeHead(400); return res.end('{}'); }
    const url = new URL(req.url, 'http://x');
    const path = url.pathname;
    const send = (code, body = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...(code === 401 ? { 'www-authenticate': 'Bearer' } : {}) }); res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body)); };
    const bearer = (req.headers.authorization || '').match(/^Bearer (.+)$/i)?.[1];
    const need = (mode = 'strict', scope, viaQuery = false) => {
      const tok = bearer || (viaQuery ? url.searchParams.get('access_token') : undefined);
      if (!tok) { send(401, { error: 'missing token' }); return false; }
      const claims = verify(tok, mode);
      if (!claims) { send(401, { error: 'invalid token' }); return false; }
      if (scope && !String(claims.scope || '').split(' ').includes(scope)) { send(403, { error: 'insufficient scope' }); return false; }
      return true;
    };

    if (req.method === 'OPTIONS' && path === '/api/cors-open') {
      res.writeHead(204, { 'access-control-allow-origin': req.headers.origin || '*', 'access-control-allow-credentials': 'true' });
      return res.end();
    }
    if (path === '/api/leaky') {
      if (!bearer) { res.writeHead(401, { 'content-type': 'text/plain' }); return res.end('Error: jwt missing\n    at verifyToken (/home/app/node_modules/auth/index.js:42:11)'); }
      return send(200, { data: 'leaky errors' });
    }
    if (path === '/api/cors-open') return need() && send(200, { data: 'cors' });
    if (path === '/api/orders/1') return need() && send(200, { data: 'order 1 (BOLA: any valid token can read it)' });
    if (path === '/api/my-orders/1') {
      if (!need()) return;
      const claims = verify(bearer);
      return claims.sub === 'alice' ? send(200, { data: 'order 1' }) : send(403, { error: 'not your order' });
    }
    if (path === '/health') return send(200, { ok: true });
    if (path === '/api/secure') return need() && send(200, { data: 'secure' });
    if (path === '/api/admin') return need('strict', 'admin') && send(200, { data: 'admin' });
    // --- intentionally broken endpoints ---
    if (path === '/api/open') return send(200, { data: 'no auth check' });
    if (path === '/api/shadow') return send(200, { data: 'undocumented endpoint, no auth check' });
    if (path === '/api/alg-none') return need('allow-none') && send(200, { data: 'accepts alg none' });
    if (path === '/api/no-sig-check') return need('skip-signature') && send(200, { data: 'signature not verified' });
    if (path === '/api/admin-open') return need() && send(200, { data: 'any valid token reaches admin data' });
    if (path === '/api/query-token') return need('strict', undefined, true) && send(200, { data: 'token in query accepted' });
    if (path === '/api/slash-bypass/') return send(200, { data: 'trailing-slash route skips auth' });
    if (path === '/api/slash-bypass') return need() && send(200, { data: 'protected' });
    send(404, { error: 'not found' });
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) {
  const { port } = await startFixture(Number(process.env.PORT || 8080));
  console.log(`vulnerable fixture listening on http://127.0.0.1:${port}`);
}
