import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, 'tasks.db'), { readonly: true });

const server = new Server(
  { name: 'chronicle-tasks', version: '1.0.0' },
  { capabilities: { resources: {}, tools: {} } }
);

function formatTasks(tasks) {
  if (!tasks.length) return 'No tasks found.';
  return tasks.map(t => {
    const lines = [`[${t.status.toUpperCase()}] ${t.title}`];
    if (t.description) lines.push(`  Description: ${t.description}`);
    if (t.priority)    lines.push(`  Priority: ${t.priority}`);
    if (t.due_date)    lines.push(`  Due: ${t.due_date}`);
    if (t.category)    lines.push(`  Category: ${t.category}`);
    if (t.recurring)   lines.push(`  Recurring: yes`);
    return lines.join('\n');
  }).join('\n\n');
}

// Resources
server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    {
      uri: 'chronicle://tasks/active',
      name: 'Active Tasks',
      description: 'All active (not completed or deleted) tasks',
      mimeType: 'text/plain',
    },
    {
      uri: 'chronicle://tasks/all',
      name: 'All Tasks',
      description: 'Every task including completed ones (excludes deleted)',
      mimeType: 'text/plain',
    },
  ],
}));

server.setRequestHandler(ReadResourceRequestSchema, async (req) => {
  const { uri } = req.params;
  let tasks;
  if (uri === 'chronicle://tasks/active') {
    tasks = db.prepare("SELECT * FROM tasks WHERE status = 'active' ORDER BY position ASC, id ASC").all();
  } else if (uri === 'chronicle://tasks/all') {
    tasks = db.prepare("SELECT * FROM tasks WHERE status != 'deleted' ORDER BY position ASC, id ASC").all();
  } else {
    throw new Error(`Unknown resource: ${uri}`);
  }
  return {
    contents: [{ uri, mimeType: 'text/plain', text: formatTasks(tasks) }],
  };
});

// Tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'get_tasks',
      description: 'Fetch tasks from the Chronicle todo app. Filter by status: active, completed, or all (excludes deleted).',
      inputSchema: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['active', 'completed', 'all'],
            default: 'active',
          },
        },
      },
    },
    {
      name: 'search_tasks',
      description: 'Search tasks by keyword in title or description.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search keyword' },
        },
        required: ['query'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;

  if (name === 'get_tasks') {
    const status = args?.status || 'active';
    let tasks;
    if (status === 'all') {
      tasks = db.prepare("SELECT * FROM tasks WHERE status != 'deleted' ORDER BY position ASC").all();
    } else {
      tasks = db.prepare("SELECT * FROM tasks WHERE status = ? ORDER BY position ASC").all(status);
    }
    return { content: [{ type: 'text', text: formatTasks(tasks) }] };
  }

  if (name === 'search_tasks') {
    const q = `%${args.query}%`;
    const tasks = db.prepare(
      "SELECT * FROM tasks WHERE status != 'deleted' AND (title LIKE ? OR description LIKE ?) ORDER BY position ASC"
    ).all(q, q);
    return { content: [{ type: 'text', text: formatTasks(tasks) }] };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
