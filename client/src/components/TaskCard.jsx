import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion } from 'framer-motion';
import { formatDistanceToNow, parseISO, isPast, isToday } from 'date-fns';

const PRIORITY_BORDER = { high: 'border-l-prio-high', medium: 'border-l-prio-mid', low: 'border-l-prio-low' };
const PRIORITY_BADGE  = {
  high:   'border-prio-high/50 text-prio-high bg-prio-high-bg',
  medium: 'border-prio-mid/50 text-prio-mid bg-prio-mid-bg',
  low:    'border-prio-low/50 text-prio-low bg-prio-low-bg',
};

function DueDateBadge({ due_date }) {
  if (!due_date) return null;
  let parsed;
  try { parsed = parseISO(due_date); } catch { return null; }
  const overdue  = isPast(parsed) && !isToday(parsed);
  const dueToday = isToday(parsed);
  const label    = dueToday ? 'Today' : overdue
    ? `${formatDistanceToNow(parsed)} ago`
    : formatDistanceToNow(parsed, { addSuffix: true });

  return (
    <span className={`tag ${overdue ? 'border-prio-high/50 text-prio-high bg-prio-high-bg' : dueToday ? 'border-accent/50 text-accent bg-accent/10' : 'border-rim text-ink-mid bg-transparent'}`}>
      <svg viewBox="0 0 16 16" fill="currentColor" className="w-3 h-3 inline mr-1 -mt-px">
        <path fillRule="evenodd" d="M4 1a1 1 0 011 1v.5h6V2a1 1 0 112 0v.5h.5A1.5 1.5 0 0115 4v9a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 011 13V4a1.5 1.5 0 011.5-1.5H3V2a1 1 0 011-1zm7 4H5v1h6V5z" clipRule="evenodd" />
      </svg>
      {label}
    </span>
  );
}

export default function TaskCard({ task, onComplete, onEdit, onDelete, onViewHistory }) {
  const [hovered, setHovered] = useState(false);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1, zIndex: isDragging ? 50 : 'auto' };

  const isCompleted = task.recurring
    ? task.last_completed_date === new Date().toISOString().split('T')[0]
    : task.status === 'completed';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, transition: { duration: 0.18 } }}
      ref={setNodeRef}
      style={style}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`group relative flex items-start gap-2 card-base border-l-4 px-4 py-3.5 transition-all duration-150
        ${PRIORITY_BORDER[task.priority] || 'border-l-rim'}
        ${isCompleted ? 'opacity-55' : 'hover:bg-lift hover:border-rim'}
      `}
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className={`shrink-0 mt-0.5 text-ink-faint hover:text-ink-mid cursor-grab active:cursor-grabbing transition-opacity duration-150 ${hovered ? 'opacity-100' : 'opacity-0'}`}
        tabIndex={-1}
        aria-label="Drag to reorder"
      >
        <svg viewBox="0 0 16 20" fill="currentColor" className="w-3.5 h-4.5">
          <circle cx="5" cy="4"  r="1.5" />
          <circle cx="11" cy="4"  r="1.5" />
          <circle cx="5" cy="10" r="1.5" />
          <circle cx="11" cy="10" r="1.5" />
          <circle cx="5" cy="16" r="1.5" />
          <circle cx="11" cy="16" r="1.5" />
        </svg>
      </button>

      {/* Checkbox */}
      <button
        onClick={() => onComplete(task)}
        className="shrink-0 mt-0.5 w-4.5 h-4.5"
        aria-label={isCompleted ? 'Mark incomplete' : 'Mark complete'}
      >
        <div className={`w-4 h-4 rounded border transition-all duration-150 flex items-center justify-center
          ${isCompleted
            ? 'bg-prio-low border-prio-low'
            : 'border-rim hover:border-ink-mid'
          }`}
        >
          {isCompleted && (
            <svg viewBox="0 0 12 12" fill="none" className="w-2.5 h-2.5">
              <path d="M2 6l3 3 5-5" stroke="#0f0f11" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {(task.category || task.recurring) && (
          <span className="flex gap-1.5 mb-1.5">
            {Boolean(task.recurring) && (
              <span className="tag border-accent/50 text-accent bg-accent/10">Daily</span>
            )}
            {task.category && (
              <span className="tag border-rim text-ink-faint">{task.category}</span>
            )}
          </span>
        )}
        <p className={`font-mono text-sm leading-snug break-words ${isCompleted ? 'line-through text-ink-faint' : 'text-ink'}`}>
          {task.title}
        </p>
        {task.description && (
          <p className="font-mono text-xs text-ink-faint mt-1 leading-relaxed line-clamp-2">
            {task.description}
          </p>
        )}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span className={`tag ${PRIORITY_BADGE[task.priority] || 'border-rim text-ink-mid'}`}>
            {task.priority}
          </span>
          <DueDateBadge due_date={task.due_date} />
        </div>
      </div>

      {/* Action buttons */}
      <div className={`flex items-center gap-1 shrink-0 transition-opacity duration-150 ${hovered ? 'opacity-100' : 'opacity-0'}`}>
        <ActionBtn onClick={() => onEdit(task)} title="Edit" icon={
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
          </svg>
        } />
        <ActionBtn onClick={() => onViewHistory(task)} title="History" icon={
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
          </svg>
        } />
        <ActionBtn onClick={() => onDelete(task)} title="Delete" danger icon={
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        } />
      </div>
    </motion.div>
  );
}

function ActionBtn({ onClick, title, icon, danger }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded-md transition-colors duration-150
        ${danger
          ? 'text-ink-faint hover:text-prio-high hover:bg-prio-high-bg'
          : 'text-ink-faint hover:text-ink hover:bg-lift'
        }`}
    >
      {icon}
    </button>
  );
}
