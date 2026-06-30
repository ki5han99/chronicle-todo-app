# Chronicle — Task Manager

A full-stack to-do app with complete history tracking, drag-and-drop reordering, and a refined dark-mode editorial aesthetic.

## Prerequisites

- Node.js 18+
- npm

## Setup & Run

### Option A — Concurrent dev (recommended)

From the root:
```bash
npm install          # installs root dev dependency (concurrently)
npm run dev          # starts both server (port 3001) and client (port 5173)
```

### Option B — Separate terminals

**Terminal 1 — Server**
```bash
cd server
npm install
npm run dev
```

**Terminal 2 — Client**
```bash
cd client
npm install
npm run dev
```

Then open `http://localhost:5173`.

## Stack

| Layer    | Tech                                |
|----------|-------------------------------------|
| Frontend | React 18, Vite, Tailwind CSS        |
| Animations | Framer Motion                     |
| Drag & Drop | @dnd-kit                         |
| Chart    | Recharts                            |
| Backend  | Node.js, Express                    |
| Database | SQLite via better-sqlite3           |
| Dates    | date-fns                            |

## Features

- Create, edit, complete, and delete tasks
- Priority levels (High / Medium / Low) with color-coded borders
- Due dates with overdue detection
- Categories / tags
- Drag-and-drop reordering
- Full audit trail — every action logged
- Per-task history panel (lifecycle view)
- Global history timeline with filtering
- Soft delete + Trash with restore
- Dashboard with stats and 14-day activity chart
- Keyboard shortcut: press **N** to open new task modal
- Sidebar persists collapsed state
- Fully responsive
