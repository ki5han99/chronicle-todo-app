import express from 'express';
import cors from 'cors';
import tasksRouter from './routes/tasks.js';
import historyRouter from './routes/history.js';
import statsRouter from './routes/stats.js';
import aiRouter from './routes/ai.js';
import settingsRouter from './routes/settings.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/tasks', tasksRouter);
app.use('/api/history', historyRouter);
app.use('/api/stats', statsRouter);
app.use('/api/ai', aiRouter);
app.use('/api/settings', settingsRouter);

app.listen(PORT, () => {
  console.log(`Chronicle API running on http://localhost:${PORT}`);
});
