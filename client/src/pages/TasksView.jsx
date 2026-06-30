import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { api } from '../api';
import TaskCard from '../components/TaskCard';
import TaskModal from '../components/TaskModal';
import HistoryPanel from '../components/HistoryPanel';

const FILTERS = ['all', 'active', 'completed', 'daily'];

function EmptyState({ filter }) {
  const copy = {
    all:       { title: 'No tasks yet',      body: 'Press N or hit + New Task to add your first task.' },
    active:    { title: 'Nothing active',    body: 'All caught up — nice work.' },
    completed: { title: 'Nothing completed', body: 'Complete some tasks and they\'ll appear here.' },
    daily:     { title: 'No daily tasks',    body: 'Mark a task as recurring to see it here every day.' },
  };
  const { title, body } = copy[filter] || copy.all;
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-14 h-14 rounded-xl bg-card border border-rim flex items-center justify-center mb-4">
        <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-ink-faint">
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <p className="font-display font-semibold text-ink text-lg">{title}</p>
      <p className="font-mono text-ink-faint text-sm mt-1 max-w-xs">{body}</p>
    </div>
  );
}

export default function TasksView({ globalNewTaskOpen, onGlobalNewTaskClose }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const dateFilter = searchParams.get('date'); // e.g. "2026-06-30"

  const [tasks,         setTasks]        = useState([]);
  const [loading,       setLoading]      = useState(true);
  const [filter,        setFilter]       = useState('active');
  const [modalOpen,     setModalOpen]    = useState(false);
  const [editingTask,   setEditingTask]  = useState(null);
  const [historyTask,   setHistoryTask]  = useState(null);
  const [skipWeekends,  setSkipWeekends] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const loadTasks = useCallback(async () => {
    try {
      const data = await api.getTasks();
      setTasks(data);
    } finally {
      setLoading(false);
    }
  }, []);

  // On mount: load settings, then run rollover with the saved preference
  useEffect(() => {
    async function init() {
      try {
        const settings = await api.getSettings();
        const sw = Boolean(settings.skip_weekends);
        setSkipWeekends(sw);
        const result = await api.rollover(sw);
        setTasks(result.tasks);
      } catch {
        await loadTasks();
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [loadTasks]);

  // Re-run rollover when the user returns to the tab (handles overnight or multi-day gaps)
  useEffect(() => {
    let lastDate = new Date().toISOString().split('T')[0];
    const onVisible = async () => {
      if (document.visibilityState !== 'visible') return;
      const today = new Date().toISOString().split('T')[0];
      if (today !== lastDate) {
        lastDate = today;
        setSkipWeekends(sw => {
          api.rollover(sw).then(r => setTasks(r.tasks)).catch(() => {});
          return sw;
        });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  async function toggleSkipWeekends() {
    const next = !skipWeekends;
    setSkipWeekends(next);
    await api.updateSettings({ skip_weekends: next });
    // Re-run rollover immediately so tasks reschedule
    const result = await api.rollover(next);
    setTasks(result.tasks);
  }

  // Handle keyboard shortcut from App
  useEffect(() => {
    if (globalNewTaskOpen) {
      setModalOpen(true);
      setEditingTask(null);
      onGlobalNewTaskClose?.();
    }
  }, [globalNewTaskOpen, onGlobalNewTaskClose]);

  const openCreate = () => { setEditingTask(null); setModalOpen(true); };
  const openEdit   = (task) => { setEditingTask(task); setModalOpen(true); };

  async function handleSave(form) {
    if (editingTask) {
      await api.updateTask(editingTask.id, form);
    } else {
      await api.createTask(form);
    }
    await loadTasks();
  }

  async function handleComplete(task) {
    await api.toggleComplete(task.id);
    await loadTasks();
  }

  async function handleGeneratePlan(taskId) {
    const updated = await api.generatePlan(taskId);
    setTasks(prev => prev.map(t => t.id === updated.id ? updated : t));
    setEditingTask(updated);
  }

  async function handleDelete(task) {
    if (task.recurring && filter !== 'daily') {
      // Skip just for this date (today or the date being viewed)
      const date = dateFilter || new Date().toISOString().split('T')[0];
      await api.skipDate(task.id, date);
      // Remove from current view without deleting permanently
      setTasks(prev => prev.map(t =>
        t.id === task.id
          ? { ...t, skipped_dates: JSON.stringify([...(JSON.parse(t.skipped_dates || '[]')), date]) }
          : t
      ));
    } else {
      // Permanent delete (non-recurring, or deleting from Daily view)
      await api.deleteTask(task.id);
      setTasks(prev => prev.filter(t => t.id !== task.id));
    }
  }

  async function handleDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const displayed = filteredTasks;
    const oldIdx = displayed.findIndex(t => t.id === active.id);
    const newIdx = displayed.findIndex(t => t.id === over.id);
    if (oldIdx === -1 || newIdx === -1) return;

    const reordered = arrayMove(displayed, oldIdx, newIdx);

    // Optimistic update
    setTasks(prev => {
      const otherTasks = prev.filter(t => !displayed.find(d => d.id === t.id));
      return [...reordered, ...otherTasks];
    });

    const payload = reordered.map((t, i) => ({ id: t.id, position: i }));
    await api.reorderTasks(payload);
  }

  const today = new Date().toISOString().split('T')[0];

  const filteredTasks = tasks.filter(t => {
    if (t.status === 'deleted') return false;

    // Helpers
    const skipped = (() => { try { return JSON.parse(t.skipped_dates || '[]'); } catch { return []; } })();
    const isWeekend = (dateStr) => { const d = new Date(dateStr + 'T00:00:00').getDay(); return d === 0 || d === 6; };

    if (dateFilter) {
      if (t.recurring) {
        if (skipWeekends && isWeekend(dateFilter)) return false;
        return !skipped.includes(dateFilter);
      }
      return t.due_date === dateFilter;
    }

    if (filter === 'daily') return Boolean(t.recurring);

    if (t.recurring) {
      // In active/all views, hide recurring tasks skipped for today and on weekends if setting on
      if (skipWeekends && isWeekend(today)) return false;
      if (skipped.includes(today)) return false;
    }

    if (filter === 'all')       return true;
    if (filter === 'active')    return t.status === 'active';
    if (filter === 'completed') return t.status === 'completed';
    return true;
  });

  return (
    <div className="p-6 lg:p-8 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display font-bold text-3xl text-ink">Tasks</h1>
            {dateFilter && (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent/15 border border-accent/30 text-accent text-xs font-display font-semibold">
                {new Date(dateFilter + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                <button onClick={() => setSearchParams({})} className="hover:text-ink transition-colors">✕</button>
              </span>
            )}
          </div>
          <p className="font-mono text-sm text-ink-mid mt-0.5">
            {tasks.filter(t => t.status === 'active').length} active
            {tasks.filter(t => t.status === 'completed').length > 0 &&
              ` · ${tasks.filter(t => t.status === 'completed').length} completed`
            }
          </p>
        </div>
        <button
          onClick={openCreate}
          className="btn-primary flex items-center gap-2"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          New Task
          <span className="text-void/60 font-mono text-xs border border-void/20 rounded px-1">N</span>
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex gap-1 mb-6 p-1 bg-surface rounded-lg border border-rim w-fit">
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 text-xs font-display font-semibold uppercase tracking-wider rounded-md capitalize transition-all duration-150
              ${filter === f ? 'bg-accent text-void' : 'text-ink-mid hover:text-ink'}`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Task list */}
      {loading ? (
        <div className="space-y-2">
          {[1,2,3].map(i => (
            <div key={i} className="card-base h-20 animate-pulse" style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      ) : filteredTasks.length === 0 ? (
        <EmptyState filter={filter} />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={filteredTasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              <AnimatePresence mode="popLayout" initial={false}>
                {filteredTasks.map((task, i) => (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
                    exit={{ opacity: 0, x: -20, transition: { duration: 0.18 } }}
                    layout
                  >
                    <TaskCard
                      task={task}
                      onComplete={handleComplete}
                      onEdit={openEdit}
                      onDelete={handleDelete}
                      onViewHistory={setHistoryTask}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Floating FAB (mobile) */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={openCreate}
        className="fixed bottom-6 right-6 lg:hidden w-14 h-14 rounded-full bg-accent text-void shadow-lg shadow-accent/30 flex items-center justify-center"
      >
        <svg viewBox="0 0 20 20" fill="currentColor" className="w-6 h-6">
          <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
        </svg>
      </motion.button>

      <TaskModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditingTask(null); }}
        onSave={handleSave}
        task={editingTask}
        onGeneratePlan={handleGeneratePlan}
        skipWeekends={skipWeekends}
        onToggleSkipWeekends={toggleSkipWeekends}
      />

      <HistoryPanel
        task={historyTask}
        onClose={() => setHistoryTask(null)}
      />
    </div>
  );
}
