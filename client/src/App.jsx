import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import CalendarView from './pages/CalendarView';
import TasksView from './pages/TasksView';
import HistoryView from './pages/HistoryView';
import TrashView from './pages/TrashView';
import CoWorkView from './pages/CoWorkView';

export default function App() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar-collapsed') === 'true');
  const [newTaskOpen, setNewTaskOpen] = useState(false);

  const toggle = useCallback(() => {
    setCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('sidebar-collapsed', String(next));
      return next;
    });
  }, []);

  useEffect(() => {
    function onKey(e) {
      const tag = document.activeElement?.tagName;
      if (e.key === 'n' || e.key === 'N') {
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        setNewTaskOpen(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <BrowserRouter>
      <div className="flex h-screen bg-void text-ink overflow-hidden">
        <Sidebar collapsed={collapsed} onToggle={toggle} />
        <main className="flex-1 overflow-auto min-w-0">
          <Routes>
            <Route path="/" element={<Navigate to="/tasks" replace />} />
            <Route
              path="/tasks"
              element={<TasksView globalNewTaskOpen={newTaskOpen} onGlobalNewTaskClose={() => setNewTaskOpen(false)} />}
            />
            <Route path="/calendar" element={<CalendarView />} />
            <Route path="/history" element={<HistoryView />} />
            <Route path="/trash" element={<TrashView />} />
            <Route path="/cowork" element={<CoWorkView />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
