const express = require('express');
const api = express.Router();
const users = require('./users');
api.get('/ping', (req, res) => res.send('x'));
api.route('/things').get(h1).post(h2);
api.use('/users', users);
module.exports = api;
