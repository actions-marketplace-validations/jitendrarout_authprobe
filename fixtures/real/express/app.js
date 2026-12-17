const express = require('express');
const api = express.Router();
api.get('/ping', (q, s) => s.send('ok'));
const root = express.Router().use('/api', api);
const app = express();
app.use(root);
