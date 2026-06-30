import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';

const PRIORITIES = ['low', 'medium', 'high'];

const priorityStyles = {
  low:    'border-prio-low text-prio-low bg-prio-low-bg',
  medium: 'border-prio-mid text-prio-mid bg-prio-mid-bg',
  high:   'border-prio-high text-prio-high bg-prio-high-bg',
};

const defaultForm = { title: '', description: '', priority: 'medium', due_date: '', category: '', recurring: false };

export default function TaskModal({ isOpen, onClose, onSave, task, onGeneratePlan, skipWeekends, onToggleSkipWeekends }) {
  const [form, setForm] = useState(defaultForm);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');
  const titleRef = useRef(null);

  const isEdit = Boolean(task);
  let plan = null;
  try { plan = task?.plan ? JSON.parse(task.plan) : null; } catch { plan = null; }

  useEffect(() => {
    if (isOpen) {
      setForm(
        task
          ? {
              title:       task.title || '',
              description: task.description || '',
              priority:    task.priority || 'medium',
              due_date:    task.due_date || '',
              category:    task.category || '',
              recurring:   Boolean(task.recurring),
            }
          : defaultForm
      );
      setError('');
      setPlanError('');
      setTimeout(() => titleRef.current?.focus(), 80);
    }
  }, [isOpen, task]);

  async function handleGeneratePlan() {
    setPlanLoading(true);
    setPlanError('');
    try {
      await onGeneratePlan(task.id);
    } catch (err) {
      setPlanError(err.message || 'Plan generation failed.');
    } finally {
      setPlanLoading(false);
    }
  }

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim()) { setError('Title is required.'); return; }
    setLoading(true);
    try {
      await onSave(form);
      onClose();
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 16 }}
            animate={{ scale: 1,    opacity: 1, y: 0  }}
            exit={{   scale: 0.94, opacity: 0, y: 16  }}
            transition={{ duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
            className="relative w-full max-w-lg bg-card border border-rim rounded-xl shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-rim">
              <h2 className="font-display font-bold text-lg text-ink">
                {isEdit ? 'Edit Task' : 'New Task'}
              </h2>
              <button
                onClick={onClose}
                className="text-ink-mid hover:text-ink hover:bg-lift p-1.5 rounded-md transition-colors"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-display font-semibold text-ink-mid uppercase tracking-wider mb-1.5">
                  Title <span className="text-accent">*</span>
                </label>
                <input
                  ref={titleRef}
                  value={form.title}
                  onChange={set('title')}
                  placeholder="What needs to be done?"
                  className="input-base text-base"
                  autoComplete="off"
                />
                {error && <p className="text-red-400 text-xs mt-1 font-mono">{error}</p>}
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-display font-semibold text-ink-mid uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <textarea
                  value={form.description}
                  onChange={set('description')}
                  placeholder="Add some context…"
                  rows={3}
                  className="input-base resize-none"
                />
              </div>

              {/* Priority */}
              <div>
                <label className="block text-xs font-display font-semibold text-ink-mid uppercase tracking-wider mb-1.5">
                  Priority
                </label>
                <div className="flex gap-2">
                  {PRIORITIES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, priority: p }))}
                      className={`flex-1 py-2 text-xs font-display font-semibold uppercase tracking-wider border rounded-md transition-all duration-150 capitalize
                        ${form.priority === p ? priorityStyles[p] : 'border-rim text-ink-faint hover:border-ink-faint hover:text-ink-mid'}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Due Date + Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-display font-semibold text-ink-mid uppercase tracking-wider mb-1.5">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={form.due_date}
                    onChange={set('due_date')}
                    min={new Date().toISOString().split('T')[0]}
                    className="input-base [color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-display font-semibold text-ink-mid uppercase tracking-wider mb-1.5">
                    Category
                  </label>
                  <input
                    value={form.category}
                    onChange={set('category')}
                    placeholder="e.g. Design, Dev"
                    className="input-base"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.recurring}
                    onChange={(e) => setForm((f) => ({ ...f, recurring: e.target.checked }))}
                    className="w-4 h-4 accent-accent"
                  />
                  <span className="text-xs font-display font-semibold text-ink-mid uppercase tracking-wider">
                    Repeat daily
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(skipWeekends)}
                    onChange={onToggleSkipWeekends}
                    className="w-4 h-4 accent-accent"
                  />
                  <span className="text-xs font-display font-semibold text-ink-mid uppercase tracking-wider">
                    Skip weekends
                  </span>
                </label>
              </div>

              {/* Plan of action */}
              {isEdit && (
                <div className="border-t border-rim pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="block text-xs font-display font-semibold text-ink-mid uppercase tracking-wider">
                      Plan of Action
                    </span>
                    <button
                      type="button"
                      onClick={handleGeneratePlan}
                      disabled={planLoading || !form.description.trim()}
                      className="btn-ghost text-xs disabled:opacity-40"
                      title={!form.description.trim() ? 'Add a description first' : ''}
                    >
                      {planLoading ? 'Thinking…' : plan ? 'Regenerate Plan' : 'Generate Plan'}
                    </button>
                  </div>
                  {planError && <p className="text-red-400 text-xs font-mono mb-2">{planError}</p>}
                  {plan && (
                    <ol className="space-y-1.5 list-decimal list-inside">
                      {plan.map((step, i) => (
                        <li key={i} className="font-mono text-xs text-ink-mid leading-relaxed">{step}</li>
                      ))}
                    </ol>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="btn-ghost">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="btn-primary disabled:opacity-50">
                  {loading ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
