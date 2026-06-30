import { Router } from 'express';
import { execFile } from 'child_process';
import db from '../db.js';

const router = Router();
const today = () => new Date().toISOString().split('T')[0];

function logHistory(task_id, action, description, changed_fields = [], old_values = {}, new_values = {}) {
  db.prepare(`
    INSERT INTO history (task_id, action, changed_fields, old_values, new_values, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(task_id, action, JSON.stringify(changed_fields), JSON.stringify(old_values), JSON.stringify(new_values), description);
}

// GET /api/tasks?status=active|completed|deleted
router.get('/', (req, res) => {
  const { status } = req.query;
  if (status) {
    const tasks = db.prepare('SELECT * FROM tasks WHERE status = ? ORDER BY position ASC, id ASC').all(status);
    return res.json(tasks);
  }
  const tasks = db.prepare("SELECT * FROM tasks WHERE status != 'deleted' ORDER BY position ASC, id ASC").all();
  res.json(tasks);
});

// POST /api/tasks
router.post('/', (req, res) => {
  const { title, description, priority, due_date, category, recurring } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'Title is required' });
  if (due_date && due_date < today()) return res.status(400).json({ error: 'Due date cannot be in the past' });

  const maxPos = db.prepare("SELECT COALESCE(MAX(position), -1) as m FROM tasks WHERE status != 'deleted'").get();
  const position = (maxPos?.m ?? -1) + 1;

  const result = db.prepare(`
    INSERT INTO tasks (title, description, priority, due_date, category, position, recurring)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(title.trim(), description?.trim() || null, priority || 'medium', due_date || null, category?.trim() || '', position, recurring ? 1 : 0);

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid);
  logHistory(task.id, 'created', `Task "${task.title}" was created`, [], {}, task);
  res.status(201).json(task);
});

// PATCH /api/tasks/reorder — must come before /:id
router.patch('/reorder', (req, res) => {
  const { tasks } = req.body;
  if (!Array.isArray(tasks)) return res.status(400).json({ error: 'tasks must be an array' });

  const update = db.prepare('UPDATE tasks SET position = ?, updated_at = datetime(\'now\') WHERE id = ?');
  const tx = db.transaction((items) => {
    for (const item of items) {
      update.run(item.position, item.id);
    }
  });
  tx(tasks);
  res.json({ ok: true });
});

// PATCH /api/tasks/:id — update fields
router.patch('/:id', (req, res) => {
  const { id } = req.params;
  const old = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!old) return res.status(404).json({ error: 'Not found' });

  const allowed = ['title', 'description', 'priority', 'due_date', 'category', 'recurring'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = key === 'recurring' ? (req.body[key] ? 1 : 0) : (req.body[key] === '' ? null : req.body[key]);
    }
  }
  if (Object.keys(updates).length === 0) return res.json(old);

  const changedFields = Object.keys(updates).filter(k => old[k] !== updates[k]);
  const oldValues = {};
  const newValues = {};
  changedFields.forEach(k => { oldValues[k] = old[k]; newValues[k] = updates[k]; });

  const setClauses = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  db.prepare(`UPDATE tasks SET ${setClauses}, updated_at = datetime('now') WHERE id = ?`)
    .run(...Object.values(updates), id);

  if (changedFields.length > 0) {
    const desc = changedFields.map(f => {
      const label = f.replace(/_/g, ' ');
      return `${label} changed from "${oldValues[f] ?? '—'}" to "${newValues[f] ?? '—'}"`;
    }).join('; ');
    logHistory(id, 'updated', `Updated: ${desc}`, changedFields, oldValues, newValues);
  }

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json(task);
});

// PATCH /api/tasks/:id/complete — toggle
router.patch('/:id/complete', (req, res) => {
  const { id } = req.params;
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!task) return res.status(404).json({ error: 'Not found' });

  if (task.recurring) {
    const doneToday = task.last_completed_date === today();
    const action = doneToday ? 'uncompleted' : 'completed';
    db.prepare("UPDATE tasks SET last_completed_date = ?, updated_at = datetime('now') WHERE id = ?")
      .run(doneToday ? null : today(), id);
    logHistory(id, action, `Daily task "${task.title}" was ${action} for today`);
  } else {
    const newStatus = task.status === 'completed' ? 'active' : 'completed';
    const action = newStatus === 'completed' ? 'completed' : 'uncompleted';
    db.prepare("UPDATE tasks SET status = ?, updated_at = datetime('now') WHERE id = ?").run(newStatus, id);
    logHistory(id, action, `Task "${task.title}" was ${action}`);
  }

  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json(updated);
});

// POST /api/tasks/:id/plan — generate an action plan via the local Claude Code CLI
router.post('/:id/plan', (req, res) => {
  const { id } = req.params;
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!task) return res.status(404).json({ error: 'Not found' });
  if (!task.description?.trim()) {
    return res.status(400).json({ error: 'Add a description first — the plan is generated from it.' });
  }

  const prompt = `Task: "${task.title}"\nDetails: ${task.description}\n\nBreak this into a short, concrete action plan (3-6 steps) to get it done. Reply with ONLY a JSON array of strings, no markdown, no commentary. Example: ["Step one", "Step two"]`;

  execFile('claude', ['--print', prompt], { timeout: 60000, maxBuffer: 1024 * 1024 }, (err, stdout) => {
    if (err) return res.status(502).json({ error: 'Plan generation failed: ' + err.message });

    let steps;
    try {
      const match = stdout.match(/\[[\s\S]*\]/);
      steps = JSON.parse(match ? match[0] : stdout);
      if (!Array.isArray(steps)) throw new Error('not an array');
    } catch {
      return res.status(502).json({ error: 'Could not parse plan from Claude output' });
    }

    const planJson = JSON.stringify(steps);
    db.prepare("UPDATE tasks SET plan = ?, plan_generated_at = datetime('now') WHERE id = ?").run(planJson, id);
    logHistory(id, 'updated', `Generated a ${steps.length}-step plan for "${task.title}"`, ['plan'], {}, { plan: steps });

    const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    res.json(updated);
  });
});

// DELETE /api/tasks/:id — soft delete
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!task) return res.status(404).json({ error: 'Not found' });

  db.prepare("UPDATE tasks SET status = 'deleted', updated_at = datetime('now') WHERE id = ?").run(id);
  logHistory(id, 'deleted', `Task "${task.title}" was moved to trash`);
  res.json({ ok: true });
});

// PATCH /api/tasks/:id/restore
router.patch('/:id/restore', (req, res) => {
  const { id } = req.params;
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!task) return res.status(404).json({ error: 'Not found' });

  db.prepare("UPDATE tasks SET status = 'active', updated_at = datetime('now') WHERE id = ?").run(id);
  logHistory(id, 'restored', `Task "${task.title}" was restored from trash`);

  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json(updated);
});

// POST /api/tasks/:id/skip-date — hide a recurring task on a specific date only
router.post('/:id/skip-date', (req, res) => {
  const { id } = req.params;
  const { date } = req.body; // e.g. "2026-06-30"
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!task) return res.status(404).json({ error: 'Not found' });

  let skipped = [];
  try { skipped = JSON.parse(task.skipped_dates || '[]'); } catch { skipped = []; }
  if (!skipped.includes(date)) skipped.push(date);

  db.prepare("UPDATE tasks SET skipped_dates = ?, updated_at = datetime('now') WHERE id = ?")
    .run(JSON.stringify(skipped), id);
  logHistory(id, 'updated', `Recurring task skipped for ${date}`, ['skipped_dates'], {}, { date });
  res.json({ ok: true });
});

// POST /api/tasks/rollover — roll overdue active tasks to today, clean up old completed tasks
router.post('/rollover', (req, res) => {
  const { skip_weekends } = req.body;
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  // Determine effective "today" — if skip_weekends and today is Sat/Sun, push to Monday
  let targetDate = todayStr;
  if (skip_weekends) {
    const day = now.getDay(); // 0=Sun, 6=Sat
    if (day === 6) {
      const mon = new Date(now); mon.setDate(now.getDate() + 2);
      targetDate = mon.toISOString().split('T')[0];
    } else if (day === 0) {
      const mon = new Date(now); mon.setDate(now.getDate() + 1);
      targetDate = mon.toISOString().split('T')[0];
    }
  }

  // Roll over: active tasks with past due date OR no due date → set to targetDate
  const toRollover = db.prepare(`
    SELECT * FROM tasks
    WHERE status = 'active'
      AND (due_date IS NULL OR due_date < ?)
  `).all(todayStr);

  const rolloverUpdate = db.prepare(
    "UPDATE tasks SET due_date = ?, updated_at = datetime('now') WHERE id = ?"
  );

  const tx = db.transaction(() => {
    for (const task of toRollover) {
      rolloverUpdate.run(targetDate, task.id);
      logHistory(task.id, 'updated', `Task rolled over to ${targetDate}`,
        ['due_date'], { due_date: task.due_date }, { due_date: targetDate });
    }

    // Clean up: delete completed/active tasks with due_date strictly before today
    db.prepare(`
      UPDATE tasks SET status = 'deleted', updated_at = datetime('now')
      WHERE status IN ('completed')
        AND due_date IS NOT NULL
        AND due_date < ?
    `).run(todayStr);
  });

  tx();

  const tasks = db.prepare("SELECT * FROM tasks WHERE status != 'deleted' ORDER BY position ASC, id ASC").all();
  res.json({ ok: true, rolled_over: toRollover.length, target_date: targetDate, tasks });
});

// GET /api/tasks/:id/history
router.get('/:id/history', (req, res) => {
  const { id } = req.params;
  const history = db.prepare('SELECT * FROM history WHERE task_id = ? ORDER BY timestamp DESC').all(id);
  res.json(history);
});

export default router;
