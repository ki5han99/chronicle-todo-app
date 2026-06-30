async function req(path, opts = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...opts.headers },
    ...opts,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getTasks:       (params = {}) => req('/tasks?' + new URLSearchParams(params)),
  createTask:     (data)        => req('/tasks',              { method: 'POST',   body: data }),
  updateTask:     (id, data)    => req(`/tasks/${id}`,        { method: 'PATCH',  body: data }),
  toggleComplete: (id)          => req(`/tasks/${id}/complete`,{ method: 'PATCH' }),
  deleteTask:     (id)          => req(`/tasks/${id}`,        { method: 'DELETE' }),
  restoreTask:    (id)          => req(`/tasks/${id}/restore`, { method: 'PATCH' }),
  reorderTasks:   (tasks)       => req('/tasks/reorder',       { method: 'PATCH',  body: { tasks } }),
  getTaskHistory: (id)          => req(`/tasks/${id}/history`),
  generatePlan:   (id)          => req(`/tasks/${id}/plan`, { method: 'POST' }),
  getHistory:     (params = {}) => req('/history?' + new URLSearchParams(params)),
  getStats:       ()            => req('/stats'),
  rollover:       (skip_weekends) => req('/tasks/rollover', { method: 'POST', body: { skip_weekends } }),
  skipDate:       (id, date)      => req(`/tasks/${id}/skip-date`, { method: 'POST', body: { date } }),
  getSettings:    ()            => req('/settings'),
  updateSettings: (data)        => req('/settings',          { method: 'PATCH', body: data }),
};
