import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { api } from '../api';

const PRIORITY_BORDER = { high: 'border-l-prio-high', medium: 'border-l-prio-mid', low: 'border-l-prio-low' };

function timeAgo(ts) {
  try { return formatDistanceToNow(parseISO(ts + 'Z'), { addSuffix: true }); } catch { return ts; }
}

export default function TrashView() {
  const [tasks,   setTasks]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(null);

  useEffect(() => {
    api.getTasks({ status: 'deleted' })
      .then(setTasks)
      .finally(() => setLoading(false));
  }, []);

  async function handleRestore(task) {
    setRestoring(task.id);
    try {
      await api.restoreTask(task.id);
      setTasks(prev => prev.filter(t => t.id !== task.id));
    } finally {
      setRestoring(null);
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-3xl">
      <div className="mb-6">
        <h1 className="font-display font-bold text-3xl text-ink">Trash</h1>
        <p className="font-mono text-sm text-ink-mid mt-0.5">
          {tasks.length} deleted task{tasks.length !== 1 ? 's' : ''} — restore to bring them back.
        </p>
      </div>

      {loading ? (
        <div className="space-y-2 animate-pulse">
          {[1,2,3].map(i => <div key={i} className="h-20 bg-card rounded-lg" />)}
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-14 h-14 rounded-xl bg-card border border-rim flex items-center justify-center mb-4">
            <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-ink-faint">
              <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="font-display font-semibold text-ink text-lg">Trash is empty</p>
          <p className="font-mono text-ink-faint text-sm mt-1">Deleted tasks will appear here.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {tasks.map((task, i) => (
              <motion.div
                key={task.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
                exit={{ opacity: 0, x: 20, transition: { duration: 0.2 } }}
                layout
                className={`card-base border-l-4 ${PRIORITY_BORDER[task.priority] || 'border-l-rim'} px-4 py-3.5 flex items-start gap-4 opacity-60 hover:opacity-80 transition-opacity`}
              >
                <div className="flex-1 min-w-0">
                  {task.category && (
                    <span className="text-xs font-mono border border-rim text-ink-faint px-2 py-0.5 rounded-full mb-1.5 inline-block">
                      {task.category}
                    </span>
                  )}
                  <p className="font-mono text-sm text-ink line-through">{task.title}</p>
                  {task.description && (
                    <p className="font-mono text-xs text-ink-faint mt-1 line-clamp-1">{task.description}</p>
                  )}
                  <p className="text-xs font-mono text-ink-faint mt-1.5">
                    Deleted {timeAgo(task.updated_at)}
                  </p>
                </div>
                <button
                  onClick={() => handleRestore(task)}
                  disabled={restoring === task.id}
                  className="shrink-0 flex items-center gap-1.5 text-xs font-display font-semibold text-prio-low border border-prio-low/30 bg-prio-low-bg px-3 py-1.5 rounded-md hover:bg-prio-low/20 transition-colors disabled:opacity-50"
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                    <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                  </svg>
                  {restoring === task.id ? 'Restoring…' : 'Restore'}
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
