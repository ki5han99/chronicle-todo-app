import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { api } from '../api';

const ACTION_META = {
  created:    { label: 'Created',    color: 'text-prio-low',  dot: 'bg-prio-low'  },
  updated:    { label: 'Updated',    color: 'text-accent',    dot: 'bg-accent'    },
  completed:  { label: 'Completed',  color: 'text-prio-low',  dot: 'bg-prio-low'  },
  uncompleted:{ label: 'Reopened',   color: 'text-ink-mid',   dot: 'bg-ink-mid'   },
  deleted:    { label: 'Deleted',    color: 'text-prio-high', dot: 'bg-prio-high' },
  restored:   { label: 'Restored',   color: 'text-prio-low',  dot: 'bg-prio-low'  },
  reordered:  { label: 'Reordered',  color: 'text-ink-faint', dot: 'bg-ink-faint' },
};

function timeAgo(ts) {
  try {
    return formatDistanceToNow(parseISO(ts + 'Z'), { addSuffix: true });
  } catch {
    return ts;
  }
}

function ChangeDiff({ event }) {
  let oldV = {}, newV = {}, fields = [];
  try { oldV = JSON.parse(event.old_values || '{}'); } catch {}
  try { newV = JSON.parse(event.new_values || '{}'); } catch {}
  try { fields = JSON.parse(event.changed_fields || '[]'); } catch {}

  if (event.action !== 'updated' || fields.length === 0) return null;

  return (
    <div className="mt-2 space-y-1.5">
      {fields.map((f) => (
        <div key={f} className="text-xs font-mono">
          <span className="text-ink-faint uppercase tracking-wider">{f.replace(/_/g, ' ')}: </span>
          <span className="line-through text-prio-high/80">{String(oldV[f] ?? '—')}</span>
          <span className="text-ink-mid mx-1.5">→</span>
          <span className="text-prio-low">{String(newV[f] ?? '—')}</span>
        </div>
      ))}
    </div>
  );
}

export default function HistoryPanel({ task, onClose }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!task) return;
    setLoading(true);
    api.getTaskHistory(task.id)
      .then(setEvents)
      .finally(() => setLoading(false));
  }, [task]);

  return (
    <AnimatePresence>
      {task && (
        <>
          {/* Backdrop (mobile only) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }}
            className="fixed right-0 top-0 bottom-0 z-40 w-80 bg-surface border-l border-rim flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between px-5 pt-5 pb-4 border-b border-rim">
              <div className="min-w-0">
                <p className="text-xs font-display font-semibold text-ink-mid uppercase tracking-wider mb-1">Task History</p>
                <h3 className="font-mono font-medium text-ink text-sm leading-snug truncate" title={task.title}>
                  {task.title}
                </h3>
              </div>
              <button
                onClick={onClose}
                className="ml-3 shrink-0 text-ink-mid hover:text-ink hover:bg-lift p-1.5 rounded-md transition-colors"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>

            {/* Timeline */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {loading ? (
                <div className="space-y-4">
                  {[1,2,3].map(i => (
                    <div key={i} className="flex gap-3 animate-pulse">
                      <div className="w-2 h-2 rounded-full bg-rim mt-1.5 shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 bg-rim rounded w-24" />
                        <div className="h-3 bg-rim rounded w-40" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : events.length === 0 ? (
                <p className="text-ink-faint text-sm font-mono text-center py-8">No history yet.</p>
              ) : (
                <div className="relative">
                  <div className="absolute left-1 top-0 bottom-0 w-px bg-rim" />
                  <div className="space-y-5">
                    {events.map((ev, i) => {
                      const meta = ACTION_META[ev.action] || { label: ev.action, color: 'text-ink-mid', dot: 'bg-ink-mid' };
                      return (
                        <motion.div
                          key={ev.id}
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.04 }}
                          className="relative pl-5"
                        >
                          <span className={`absolute left-0 top-1.5 w-2 h-2 rounded-full ${meta.dot} ring-2 ring-surface`} />
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className={`text-xs font-display font-semibold uppercase tracking-wider ${meta.color}`}>
                              {meta.label}
                            </span>
                            <span className="text-xs text-ink-faint font-mono">{timeAgo(ev.timestamp)}</span>
                          </div>
                          {ev.description && (
                            <p className="text-xs font-mono text-ink-mid leading-relaxed">{ev.description}</p>
                          )}
                          <ChangeDiff event={ev} />
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
