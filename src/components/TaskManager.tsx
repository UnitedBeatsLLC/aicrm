'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { Plus, Check, Trash2, Clock, Phone, Mail, Calendar, AlertCircle, X } from 'lucide-react';
import { can } from '@/lib/auth/permissions';

interface Task {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: string;
  status: string;
  type: string;
  contact: { id: string; firstName: string; lastName: string | null } | null;
}

interface AuthMeResponse {
  role?: string;
}

async function readError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  return (body && typeof body.error === 'string' && body.error) || fallback;
}

const fetcher = async (url: string): Promise<{ tasks: Task[] }> => {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      (body && typeof body.error === 'string' && body.error) ||
        `Failed to load tasks (${res.status})`
    );
  }
  return { tasks: Array.isArray(body?.tasks) ? (body.tasks as Task[]) : [] };
};

const authFetcher = async (url: string): Promise<AuthMeResponse> => {
  const res = await fetch(url);
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as AuthMeResponse;
};

const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-gray-100 text-gray-600',
  medium: 'bg-blue-100 text-blue-700',
  high: 'bg-orange-100 text-orange-700',
  urgent: 'bg-red-100 text-red-700',
};

const TYPE_ICONS: Record<string, React.ReactNode> = {
  call: <Phone className="w-3 h-3" />,
  email: <Mail className="w-3 h-3" />,
  meeting: <Calendar className="w-3 h-3" />,
  showing: <Calendar className="w-3 h-3" />,
  follow_up: <Clock className="w-3 h-3" />,
  other: <Clock className="w-3 h-3" />,
};

function formatDueDate(raw: string | null): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toLocaleString();
}

function formatContactName(contact: Task['contact']): string | null {
  if (!contact) return null;
  return [contact.firstName, contact.lastName].filter(Boolean).join(' ') || null;
}

export default function TaskManager() {
  const { data, error, isLoading, mutate } = useSWR<{ tasks: Task[] }>(
    '/api/tasks',
    fetcher
  );
  const { data: me } = useSWR<AuthMeResponse>('/api/auth/me', authFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  const role = me?.role;
  const canCreate = role ? can(role, 'tasks', 'create') : true;
  const canUpdate = role ? can(role, 'tasks', 'update') : true;
  const canDelete = role ? can(role, 'tasks', 'delete') : true;

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState('medium');
  const [type, setType] = useState('follow_up');
  const [creating, setCreating] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadError =
    error instanceof Error ? error.message : error ? 'Failed to load tasks' : null;
  const tasks = data?.tasks ?? [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || creating) return;

    setCreating(true);
    setActionError(null);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmedTitle,
          description: description.trim() || null,
          dueDate: dueDate || null,
          priority,
          type,
        }),
      });
      if (!res.ok) {
        setActionError(await readError(res, `Failed to create task (${res.status})`));
        return;
      }
      setTitle('');
      setDescription('');
      setDueDate('');
      setPriority('medium');
      setType('follow_up');
      setShowForm(false);
      await mutate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Network error while creating task');
    } finally {
      setCreating(false);
    }
  };

  const handleComplete = async (task: Task) => {
    if (busyTaskId) return;
    setBusyTaskId(task.id);
    setActionError(null);
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: task.status === 'completed' ? 'pending' : 'completed' }),
      });
      if (!res.ok) {
        setActionError(await readError(res, `Failed to update task (${res.status})`));
        return;
      }
      await mutate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Network error while updating task');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (busyTaskId) return;
    setBusyTaskId(id);
    setActionError(null);
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        setActionError(await readError(res, `Failed to delete task (${res.status})`));
        return;
      }
      await mutate();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Network error while deleting task');
    } finally {
      setBusyTaskId(null);
    }
  };

  const pendingTasks = tasks.filter((t) => t.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">
          Tasks ({pendingTasks.length} pending)
        </h2>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setShowForm((prev) => !prev);
            }}
            title={showForm ? 'Close new task form' : 'Create a new task'}
            className="flex items-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> New Task
          </button>
        )}
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {loadError}
          </span>
          <button
            type="button"
            onClick={() => mutate()}
            title="Retry loading tasks"
            className="px-3 py-1.5 rounded-lg border border-red-300 bg-white text-red-700 hover:bg-red-50 font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {actionError}
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            title="Dismiss error"
            aria-label="Dismiss error"
            className="text-red-600 hover:text-red-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showForm && (
        <div className="bg-surface border border-gray-200 rounded-xl p-4">
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label htmlFor="task-title" className="block text-xs font-medium text-gray-700 mb-1">
                Title
              </label>
              <input
                id="task-title"
                type="text"
                placeholder="Task title (e.g., Call John about the offer)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="task-description" className="block text-xs font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                id="task-description"
                placeholder="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                rows={2}
              />
            </div>
            <div className="flex gap-3 flex-wrap">
              <div>
                <label htmlFor="task-due-date" className="block text-xs text-gray-500 mb-1">
                  Due Date
                </label>
                <input
                  id="task-due-date"
                  type="datetime-local"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label htmlFor="task-priority" className="block text-xs text-gray-500 mb-1">
                  Priority
                </label>
                <select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label htmlFor="task-type" className="block text-xs text-gray-500 mb-1">
                  Type
                </label>
                <select
                  id="task-type"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                >
                  <option value="call">Call</option>
                  <option value="email">Email</option>
                  <option value="meeting">Meeting</option>
                  <option value="showing">Showing</option>
                  <option value="follow_up">Follow-up</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={creating}
                className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !title.trim()}
                title={!title.trim() ? 'Enter a task title' : creating ? 'Creating task...' : 'Create task'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {creating ? 'Creating...' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading && !data ? (
        <div className="text-center text-gray-400 py-8">Loading tasks...</div>
      ) : !loadError ? (
        <div className="space-y-2">
          {pendingTasks.length === 0 && completedTasks.length === 0 ? (
            <div className="bg-surface rounded-xl border border-gray-200 p-8 text-center text-gray-400">
              {canCreate
                ? 'No tasks yet. Create your first task to stay on top of follow-ups.'
                : 'No tasks yet. Creating tasks requires task creation permission.'}
            </div>
          ) : (
            <>
              {pendingTasks.map((task) => {
                const dueLabel = formatDueDate(task.dueDate);
                const contactName = formatContactName(task.contact);
                const isBusy = busyTaskId === task.id;
                return (
                  <div
                    key={task.id}
                    className="bg-surface border border-gray-200 rounded-lg p-4 flex items-center justify-between gap-3 hover:bg-gray-50"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => handleComplete(task)}
                        disabled={!canUpdate || isBusy}
                        className="mt-0.5 w-5 h-5 rounded-full border-2 border-gray-300 hover:border-green-500 flex items-center justify-center disabled:opacity-50"
                        title={
                          !canUpdate
                            ? 'Updating tasks requires permission'
                            : `Mark "${task.title}" complete`
                        }
                        aria-label={`Mark "${task.title}" complete`}
                      >
                        <Check className="w-3 h-3 text-transparent" />
                      </button>
                      <div>
                        <p className="font-medium text-sm text-gray-900">{task.title}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs ${
                              PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.medium
                            }`}
                          >
                            {task.priority}
                          </span>
                          <span className="text-xs text-gray-400 flex items-center gap-1">
                            {TYPE_ICONS[task.type] || TYPE_ICONS.other}
                            {task.type.replace('_', ' ')}
                          </span>
                          {dueLabel && (
                            <span className="text-xs text-gray-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {dueLabel}
                            </span>
                          )}
                          {contactName && (
                            <span className="text-xs text-blue-600">{contactName}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(task.id)}
                      disabled={!canDelete || isBusy}
                      title={
                        !canDelete
                          ? 'Deleting tasks requires an admin role'
                          : `Delete "${task.title}"`
                      }
                      aria-label={`Delete "${task.title}"`}
                      className="text-gray-400 hover:text-red-500 disabled:opacity-40 disabled:hover:text-gray-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}

              {completedTasks.length > 0 && (
                <details className="group">
                  <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700 py-2">
                    Completed ({completedTasks.length})
                  </summary>
                  <div className="space-y-2 mt-1">
                    {completedTasks.map((task) => {
                      const isBusy = busyTaskId === task.id;
                      return (
                        <div
                          key={task.id}
                          className="bg-gray-50 border border-gray-100 rounded-lg p-4 flex items-center justify-between gap-3 opacity-60"
                        >
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => handleComplete(task)}
                              disabled={!canUpdate || isBusy}
                              className="mt-0.5 w-5 h-5 rounded-full bg-green-500 flex items-center justify-center disabled:opacity-50"
                              title={
                                !canUpdate
                                  ? 'Updating tasks requires permission'
                                  : `Mark "${task.title}" pending`
                              }
                              aria-label={`Mark "${task.title}" pending`}
                            >
                              <Check className="w-3 h-3 text-white" />
                            </button>
                            <p className="text-sm text-gray-500 line-through">{task.title}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDelete(task.id)}
                            disabled={!canDelete || isBusy}
                            title={
                              !canDelete
                                ? 'Deleting tasks requires an admin role'
                                : `Delete "${task.title}"`
                            }
                            aria-label={`Delete "${task.title}"`}
                            className="text-gray-400 hover:text-red-500 disabled:opacity-40 disabled:hover:text-gray-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </details>
              )}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
