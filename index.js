const express = require('express');
const Database = require('better-sqlite3');
const { nanoid } = require('nanoid');
const db = new Database('urls.db');

const app = express();
app.use(express.json());
app.use(express.static('public'));

db.exec(`
  CREATE TABLE IF NOT EXISTS urls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    short_code TEXT UNIQUE NOT NULL,
    original_url TEXT NOT NULL,
    clicks INTEGER DEFAULT 0
  )
`);

// Add clicks column if upgrading from old schema
try {
  db.exec('ALTER TABLE urls ADD COLUMN clicks INTEGER DEFAULT 0');
} catch (_) { /* column already exists */ }

app.post('/shorten', (req, res) => {
  const { url } = req.body;
  if (!url || !url.startsWith('http')) {
    return res.status(400).json({ error: 'Please provide a valid URL starting with http' });
  }
  const short_code = nanoid(6);
  db.prepare('INSERT INTO urls (short_code, original_url) VALUES (?, ?)').run(short_code, url);
  const base = process.env.BASE_URL || 'http://localhost:3000';
  res.json({
    shortUrl: `${base}/${short_code}`,
    code: short_code
  });
});

app.get('/api/recent', (req, res) => {
  const rows = db.prepare(
    'SELECT short_code, original_url, clicks FROM urls ORDER BY id DESC LIMIT 3'
  ).all();
  res.json(rows);
});

app.get('/:code', (req, res) => {
  const row = db.prepare('SELECT original_url FROM urls WHERE short_code = ?').get(req.params.code);
  if (!row) return res.status(404).send('Short URL not found.');
  db.prepare('UPDATE urls SET clicks = clicks + 1 WHERE short_code = ?').run(req.params.code);
  res.redirect(row.original_url);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
