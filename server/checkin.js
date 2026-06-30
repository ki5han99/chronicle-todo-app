import db from './db.js';
import { execFileSync } from 'child_process';

const today = new Date().toISOString().split('T')[0];

const overdue = db.prepare(`
  SELECT title, due_date FROM tasks
  WHERE status = 'active' AND due_date IS NOT NULL AND due_date < ?
  ORDER BY due_date ASC
`).all(today);

const dueToday = db.prepare(`
  SELECT title FROM tasks
  WHERE status = 'active' AND due_date = ?
`).all(today);

const activeCount = db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'active'").get().c;

if (overdue.length === 0 && dueToday.length === 0) {
  notify('Chronicle check-in', `No overdue or due-today tasks. ${activeCount} active.`);
  process.exit(0);
}

const lines = [];
if (overdue.length) lines.push(`${overdue.length} overdue: ${overdue.slice(0, 3).map(t => t.title).join(', ')}${overdue.length > 3 ? '…' : ''}`);
if (dueToday.length) lines.push(`${dueToday.length} due today: ${dueToday.slice(0, 3).map(t => t.title).join(', ')}${dueToday.length > 3 ? '…' : ''}`);

notify('Chronicle check-in', lines.join('\n'));

function notify(title, message) {
  const script = `display notification ${JSON.stringify(message)} with title ${JSON.stringify(title)} sound name "Glass"`;
  execFileSync('osascript', ['-e', script]);
}
