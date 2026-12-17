// Sample API (Express). Deliberate weaknesses: GET /api/shadow has no auth; the client allow-list is not enforced.
const express = require('express');
const crypto = require('node:crypto');
const SECRET = process.env.JWT_SECRET || 'authprobe-demo-secret';
const app = express();
app.use(express.json());

function verify(req, res, scope) {
  const t = (req.headers.authorization || '').replace(/^Bearer /, '');
  const [h, p, s] = t.split('.');
  if (!s) { res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'missing or malformed token' }); return null; }
  const ok = crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url') === s;
  let c; try { c = JSON.parse(Buffer.from(p, 'base64url')); } catch { c = null; }
  if (!ok || !c || (c.exp && c.exp < Date.now() / 1000)) { res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'invalid token' }); return null; }
  // BUG (deliberate): c.client_id is never checked against an allow-list
  if (scope && !String(c.scope || '').split(' ').includes(scope)) { res.status(403).json({ error: 'forbidden' }); return null; }
  return c;
}

app.get('/api/public/health', (req, res) => res.json({ ok: true }));
app.get('/api/items/:id', (req, res) => { if (!verify(req, res)) return; res.json({ id: req.params.id, name: 'widget' }); });
app.post('/api/items', (req, res) => {
  if (!verify(req, res)) return;
  const { name, price } = req.body;
  if (typeof name !== 'string' || typeof price !== 'number') return res.status(400).json({ error: 'name and price are required' });
  res.status(201).json({ id: 1, name, price });
});
app.put('/api/items/:id', (req, res) => {
  if (!verify(req, res)) return;
  if (typeof req.body.name !== 'string' || typeof req.body.price !== 'number') return res.status(400).json({ error: 'name and price are required' });
  res.json({ id: req.params.id, ...req.body });
});
app.delete('/api/items/:id', (req, res) => { if (!verify(req, res, 'admin')) return; res.json({ deleted: req.params.id }); });
app.get('/api/admin/stats', (req, res) => { if (!verify(req, res, 'admin')) return; res.json({ users: 42 }); });
app.get('/api/shadow', (req, res) => res.json({ debug: 'internal data' })); // BUG (deliberate): no authentication

app.listen(process.env.PORT || 18101, '127.0.0.1');
