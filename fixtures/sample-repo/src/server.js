// Sample service used by the authprobe demo. Declares every route, including one the spec forgot.
const express = require('express');
const app = express();

app.get('/health', (req, res) => res.json({}));
app.get('/api/secure', (req, res) => res.json({}));
app.get('/api/admin', (req, res) => res.json({}));
app.get('/api/open', (req, res) => res.json({}));
app.get('/api/alg-none', (req, res) => res.json({}));
app.get('/api/no-sig-check', (req, res) => res.json({}));
app.get('/api/admin-open', (req, res) => res.json({}));
app.get('/api/query-token', (req, res) => res.json({}));
app.get('/api/slash-bypass', (req, res) => res.json({}));
app.post('/api/items', (req, res) => res.json({}));
app.get('/api/leaky', (req, res) => res.json({}));
app.get('/api/cors-open', (req, res) => res.json({}));
app.get('/api/orders/1', (req, res) => res.json({}));
app.get('/api/my-orders/1', (req, res) => res.json({}));
app.get('/api/shadow', (req, res) => res.json({ note: 'not in openapi.yaml' }));
