import { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import db from '../db.js';

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// POST /api/ai/plan — analyze all active tasks and return a prioritized plan
router.post('/plan', async (req, res) => {
  try {
    const tasks = db.prepare(
      "SELECT * FROM tasks WHERE status != 'deleted' ORDER BY position ASC, id ASC"
    ).all();

    if (tasks.length === 0) {
      return res.json({ plan: 'No tasks found. Add some tasks and try again!' });
    }

    const taskList = tasks.map(t => {
      const parts = [`[${t.status.toUpperCase()}] ${t.title}`];
      if (t.description) parts.push(`  Description: ${t.description}`);
      if (t.priority) parts.push(`  Priority: ${t.priority}`);
      if (t.due_date) parts.push(`  Due: ${t.due_date}`);
      if (t.category) parts.push(`  Category: ${t.category}`);
      return parts.join('\n');
    }).join('\n\n');

    const stream = anthropic.messages.stream({
      model: 'claude-opus-4-8',
      max_tokens: 4096,
      thinking: { type: 'adaptive' },
      messages: [{
        role: 'user',
        content: `Here are my current tasks:\n\n${taskList}\n\nPlease analyze these tasks and give me a detailed, prioritized plan of action. Include:\n1. Suggested order to tackle them (with reasoning)\n2. Time estimates for each task\n3. Any dependencies or blockers between tasks\n4. Quick wins I can accomplish first\n5. Any recommendations or warnings about the workload`
      }]
    });

    const message = await stream.finalMessage();
    const plan = message.content.find(b => b.type === 'text')?.text || '';

    // Persist the plan to the db for reference
    const now = new Date().toISOString();
    db.prepare("UPDATE tasks SET plan = ?, plan_generated_at = ? WHERE status != 'deleted'").run(plan, now);

    res.json({ plan, generated_at: now, task_count: tasks.length });
  } catch (err) {
    console.error('AI plan error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/ai/plan — return the last cached plan
router.get('/plan', (req, res) => {
  const row = db.prepare(
    "SELECT plan, plan_generated_at FROM tasks WHERE plan IS NOT NULL ORDER BY plan_generated_at DESC LIMIT 1"
  ).get();
  if (!row) return res.json({ plan: null });
  res.json({ plan: row.plan, generated_at: row.plan_generated_at });
});

export default router;
