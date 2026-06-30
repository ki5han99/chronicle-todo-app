import { Router } from 'express';
import db from '../db.js';

const router = Router();

// GET /api/history?task_id=&action=
router.get('/', (req, res) => {
  const { task_id, action } = req.query;
  let query = `
    SELECT h.*, t.title as task_title
    FROM history h
    LEFT JOIN tasks t ON h.task_id = t.id
    WHERE 1=1
  `;
  const params = [];

  if (task_id) { query += ' AND h.task_id = ?'; params.push(task_id); }
  if (action)  { query += ' AND h.action = ?';  params.push(action); }

  query += ' ORDER BY h.timestamp DESC LIMIT 300';
  const rows = db.prepare(query).all(...params);
  res.json(rows);
});

export default router;
