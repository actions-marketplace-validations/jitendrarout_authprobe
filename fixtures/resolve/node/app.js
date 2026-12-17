const express = require('express');
const API = '/api';
const app = express();
const apiRoutes = require('./routes/api');
app.use(API + '/v1', authMiddleware, apiRoutes);
app.get('/health', (q, r) => r.send('ok'));
