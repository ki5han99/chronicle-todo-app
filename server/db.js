import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, 'tasks.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    priority TEXT DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high')),
    due_date TEXT,
    category TEXT DEFAULT '',
    status TEXT DEFAULT 'active' CHECK(status IN ('active', 'completed', 'deleted')),
    position INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    action TEXT NOT NULL CHECK(action IN ('created','updated','completed','uncompleted','deleted','restored','reordered')),
    changed_fields TEXT DEFAULT '[]',
    old_values TEXT DEFAULT '{}',
    new_values TEXT DEFAULT '{}',
    description TEXT,
    timestamp TEXT DEFAULT (datetime('now'))
  );
`);

const existingCols = db.prepare("PRAGMA table_info(tasks)").all().map(c => c.name);
const migrations = {
  recurring: "ALTER TABLE tasks ADD COLUMN recurring INTEGER DEFAULT 0",
  last_completed_date: "ALTER TABLE tasks ADD COLUMN last_completed_date TEXT",
  plan: "ALTER TABLE tasks ADD COLUMN plan TEXT",
  plan_generated_at: "ALTER TABLE tasks ADD COLUMN plan_generated_at TEXT",
};
for (const [col, sql] of Object.entries(migrations)) {
  if (!existingCols.includes(col)) db.exec(sql);
}

export default db;
