import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, format, isSameMonth, isSameDay, isToday,
  addMonths, subMonths, parseISO,
} from 'date-fns';
import { api } from '../api';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarView() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [skipWeekends, setSkipWeekends] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState(() => new Date());

  useEffect(() => {
    Promise.all([api.getTasks(), api.getSettings()])
      .then(([t, s]) => { setTasks(t); setSkipWeekends(Boolean(s.skip_weekends)); })
      .finally(() => setLoading(false));
  }, []);

  const days = useMemo(() => {
    const monthStart = startOfMonth(cursor);
    const monthEnd = endOfMonth(cursor);
    const gridStart = startOfWeek(monthStart);
    const gridEnd = endOfWeek(monthEnd);
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [cursor]);

  const tasksByDay = useMemo(() => {
    const map = new Map();
    const recurring = tasks.filter(t => t.recurring && t.status !== 'deleted');
    const dated = tasks.filter(t => !t.recurring && t.due_date && t.status !== 'deleted');

    for (const day of days) {
      const key = format(day, 'yyyy-MM-dd');
      const dayOfWeek = day.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      const dueToday = dated.filter(t => {
        try { return isSameDay(parseISO(t.due_date), day); } catch { return false; }
      });

      // Respect skip weekends for recurring tasks
      const recurringForDay = (skipWeekends && isWeekend) ? [] : recurring.filter(t => {
        try { const skipped = JSON.parse(t.skipped_dates || '[]'); return !skipped.includes(key); } catch { return true; }
      });

      map.set(key, [...recurringForDay, ...dueToday]);
    }
    return map;
  }, [tasks, days, skipWeekends]);

  return (
    <div className="p-6 lg:p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display font-bold text-3xl text-ink">Calendar</h1>
          <p className="font-mono text-sm text-ink-mid mt-0.5">
            What's due, and your daily tasks, day by day.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setCursor(d => subMonths(d, 1))} className="btn-ghost px-2.5">‹</button>
          <span className="font-display font-semibold text-sm text-ink w-32 text-center">
            {format(cursor, 'MMMM yyyy')}
          </span>
          <button onClick={() => setCursor(d => addMonths(d, 1))} className="btn-ghost px-2.5">›</button>
          <button onClick={() => setCursor(new Date())} className="btn-ghost text-xs">Today</button>
        </div>
      </div>

      {loading ? (
        <div className="h-96 card-base animate-pulse" />
      ) : (
        <div className="card-base p-2 lg:p-3">
          <div className="grid grid-cols-7 mb-1">
            {WEEKDAYS.map(d => (
              <div key={d} className="text-center text-xs font-display font-semibold text-ink-faint uppercase tracking-wider py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day, i) => {
              const key = format(day, 'yyyy-MM-dd');
              const dayTasks = tasksByDay.get(key) || [];
              const inMonth = isSameMonth(day, cursor);
              return (
                <motion.div
                  key={key}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { delay: i * 0.005 } }}
                  onClick={() => navigate(`/tasks?date=${key}`)}
                  className={`min-h-[6.5rem] rounded-md border p-1.5 flex flex-col gap-1 cursor-pointer transition-colors duration-100
                    ${isToday(day) ? 'border-accent/60 bg-accent/5 hover:bg-accent/10' : 'border-rim hover:border-accent/40 hover:bg-lift'}
                    ${inMonth ? '' : 'opacity-35'}
                  `}
                >
                  <span className={`text-xs font-mono shrink-0 ${isToday(day) ? 'text-accent font-bold' : 'text-ink-faint'}`}>
                    {format(day, 'd')}
                  </span>
                  <div className="flex-1 overflow-hidden space-y-0.5">
                    {dayTasks.slice(0, 3).map(t => (
                      <div
                        key={t.id}
                        title={t.title}
                        className={`text-[10px] font-mono truncate px-1 py-0.5 rounded
                          ${t.recurring
                            ? 'bg-accent/10 text-accent'
                            : t.status === 'completed'
                              ? 'bg-prio-low-bg text-prio-low line-through'
                              : t.priority === 'high'
                                ? 'bg-red-500/15 text-red-400'
                                : 'bg-lift text-ink-mid'
                          }`}
                      >
                        {t.title}
                      </div>
                    ))}
                    {dayTasks.length > 3 && (
                      <div className="text-[10px] font-mono text-ink-faint px-1">+{dayTasks.length - 3} more</div>
                    )}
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
