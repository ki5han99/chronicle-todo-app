import { Router } from 'express';
import db from '../db.js';

const router = Router();

// Ensure settings table exists
db.prepare(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )
`).run();

// Seed defaults
db.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES ('skip_weekends', 'false')`).run();

function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

// GET /api/settings
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const r of rows) {
    try { settings[r.key] = JSON.parse(r.value); } catch { settings[r.key] = r.value; }
  }
  res.json(settings);
});

// PATCH /api/settings
router.patch('/', (req, res) => {
  const update = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  const tx = db.transaction((pairs) => {
    for (const [k, v] of pairs) update.run(k, JSON.stringify(v));
  });
  tx(Object.entries(req.body));
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const r of rows) {
    try { settings[r.key] = JSON.parse(r.value); } catch { settings[r.key] = r.value; }
  }
  res.json(settings);
});

export default router;
