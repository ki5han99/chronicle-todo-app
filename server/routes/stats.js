import { Router } from 'express';
import db from '../db.js';

const router = Router();

// GET /api/stats
router.get('/', (req, res) => {
  const total    = db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status != 'deleted'").get().c;
  const completed = db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'completed'").get().c;
  const active   = db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'active'").get().c;
  const deleted  = db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'deleted'").get().c;

  const today = new Date().toISOString().split('T')[0];

  const completedToday = db.prepare(`
    SELECT COUNT(*) as c FROM history
    WHERE action = 'completed' AND date(timestamp) = ?
  `).get(today).c;

  const overdue = db.prepare(`
    SELECT COUNT(*) as c FROM tasks
    WHERE status = 'active' AND due_date IS NOT NULL AND due_date < ?
  `).get(today).c;

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  // 14-day chart data
  const chartData = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const count = db.prepare(`
      SELECT COUNT(*) as c FROM history
      WHERE action = 'completed' AND date(timestamp) = ?
    `).get(dateStr).c;
    chartData.push({ date: dateStr, completed: count });
  }

  res.json({ total, completed, active, deleted, completedToday, overdue, completionRate, chartData });
});

export default router;
