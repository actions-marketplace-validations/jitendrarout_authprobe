const app = require('express')();
app.post('/js/register', (req, res) => {
  const { email, password } = req.body;
  res.json({});
});
app.patch('/js/profile', updateProfile);
function updateProfile(req, res) { const n = req.body.displayName; res.send(n); }
app.post('/js/nothing', (req, res) => res.sendStatus(204));
