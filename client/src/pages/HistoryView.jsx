import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { formatDistanceToNow, parseISO, format } from 'date-fns';
import { api } from '../api';

const ACTIONS = ['all', 'created', 'updated', 'completed', 'uncompleted', 'deleted', 'restored'];

const ACTION_META = {
  created:    { color: 'text-prio-low',  dot: 'bg-prio-low',  bg: 'bg-prio-low-bg'  },
  updated:    { color: 'text-accent',    dot: 'bg-accent',    bg: 'bg-accent/10'    },
  completed:  { color: 'text-prio-low',  dot: 'bg-prio-low',  bg: 'bg-prio-low-bg'  },
  uncompleted:{ color: 'text-ink-mid',   dot: 'bg-ink-mid',   bg: 'bg-lift'         },
  deleted:    { color: 'text-prio-high', dot: 'bg-prio-high', bg: 'bg-prio-high-bg' },
  restored:   { color: 'text-prio-low',  dot: 'bg-prio-low',  bg: 'bg-prio-low-bg'  },
  reordered:  { color: 'text-ink-faint', dot: 'bg-ink-faint', bg: 'bg-lift'         },
};

function timeAgo(ts) {
  try { return formatDistanceToNow(parseISO(ts + 'Z'), { addSuffix: true }); } catch { return ts; }
}

function formatDate(ts) {
  try { return format(parseISO(ts + 'Z'), 'MMM d, h:mm a'); } catch { return ts; }
}

function ChangeDiff({ ev }) {
  let oldV = {}, newV = {}, fields = [];
  try { oldV = JSON.parse(ev.old_values || '{}'); } catch {}
  try { newV = JSON.parse(ev.new_values || '{}'); } catch {}
  try { fields = JSON.parse(ev.changed_fields || '[]'); } catch {}
  if (ev.action !== 'updated' || fields.length === 0) return null;

  return (
    <div className="mt-2 space-y-1">
      {fields.map((f) => (
        <div key={f} className="text-xs font-mono flex flex-wrap gap-1 items-center">
          <span className="text-ink-faint">{f.replace(/_/g, ' ')}:</span>
          <span className="line-through text-prio-high/70">{String(oldV[f] ?? '—')}</span>
          <span className="text-ink-faint">→</span>
          <span className="text-prio-low">{String(newV[f] ?? '—')}</span>
        </div>
      ))}
    </div>
  );
}

export default function HistoryView() {
  const [events,  setEvents]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState('all');
  const [search,  setSearch]  = useState('');

  useEffect(() => {
    setLoading(true);
    const params = {};
    if (filter !== 'all') params.action = filter;
    api.getHistory(params)
      .then(setEvents)
      .finally(() => setLoading(false));
  }, [filter]);

  const visible = events.filter(ev => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      ev.description?.toLowerCase().includes(s) ||
      ev.task_title?.toLowerCase().includes(s) ||
      ev.action.includes(s)
    );
  });

  return (
    <div className="p-6 lg:p-8 max-w-3xl">
      <div className="mb-6">
        <h1 className="font-display font-bold text-3xl text-ink">History</h1>
        <p className="font-mono text-sm text-ink-mid mt-0.5">Complete audit trail of every action.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex gap-1 flex-wrap p-1 bg-surface rounded-lg border border-rim">
          {ACTIONS.map(a => (
            <button
              key={a}
              onClick={() => setFilter(a)}
              className={`px-2.5 py-1 text-xs font-display font-semibold uppercase tracking-wider rounded capitalize transition-all duration-150
                ${filter === a ? 'bg-accent text-void' : 'text-ink-mid hover:text-ink'}`}
            >
              {a}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search history…"
          className="input-base flex-1 min-w-0"
        />
      </div>

      {/* Timeline */}
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1,2,3,4,5].map(i => <div key={i} className="h-16 bg-card rounded-lg" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="font-display font-semibold text-ink text-lg">Nothing to see here</p>
          <p className="font-mono text-ink-faint text-sm mt-1">
            {search ? 'No events match your search.' : 'History will appear as you interact with tasks.'}
          </p>
        </div>
      ) : (
        <div className="relative">
          <div className="absolute left-3 top-0 bottom-0 w-px bg-rim" />
          <div className="space-y-1">
            {visible.map((ev, i) => {
              const meta = ACTION_META[ev.action] || { color: 'text-ink-mid', dot: 'bg-ink-mid', bg: 'bg-lift' };
              return (
                <motion.div
                  key={ev.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(i * 0.03, 0.3) }}
                  className="relative flex gap-4 pl-8 pb-4"
                >
                  <span className={`absolute left-2 top-1.5 w-2.5 h-2.5 rounded-full ${meta.dot} ring-2 ring-void -translate-x-1/2`} />

                  <div className={`flex-1 rounded-lg border border-rim/50 p-3.5 ${meta.bg}`}>
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-display font-bold uppercase tracking-wider ${meta.color}`}>
                          {ev.action}
                        </span>
                        {ev.task_title && (
                          <span className="text-xs font-mono text-ink-mid truncate max-w-48">"{ev.task_title}"</span>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-mono text-ink-faint">{timeAgo(ev.timestamp)}</p>
                        <p className="text-xs font-mono text-ink-faint/60">{formatDate(ev.timestamp)}</p>
                      </div>
                    </div>
                    {ev.description && (
                      <p className="text-xs font-mono text-ink-mid mt-1.5 leading-relaxed">{ev.description}</p>
                    )}
                    <ChangeDiff ev={ev} />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
