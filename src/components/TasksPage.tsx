import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightCircle,
  CalendarPlus,
  Check,
  Edit3,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Note, RecurrencePattern, Task, TaskPriority, TaskStatus } from '../types';

interface TasksPageProps {
  tasks: Task[];
  notes: Note[];
  onTaskCreated: (task: Task) => void;
  onTaskUpdated: (task: Task, spawnedTask?: Task | null) => void;
  onTasksReplaced: (tasks: Task[]) => void;
  onTaskDeleted: (id: string) => void;
  initialComposeOpen?: boolean;
  onConsumeComposeOpen?: () => void;
}

const TASK_CATEGORIES = ['General', 'Work', 'Career', 'Finance', 'Productivity', 'Health', 'Maintenance'];

export function TasksPage({
  tasks,
  notes,
  onTaskCreated,
  onTaskUpdated,
  onTasksReplaced,
  onTaskDeleted,
  initialComposeOpen,
  onConsumeComposeOpen,
}: TasksPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'overdue' | 'completed' | 'postponed'>('all');
  const [formOpen, setFormOpen] = useState(Boolean(initialComposeOpen));
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueTime, setDueTime] = useState('17:00');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState('General');
  const [status, setStatus] = useState<TaskStatus>('pending');
  const [recurrence, setRecurrence] = useState<RecurrencePattern>('none');
  const [reminderAt, setReminderAt] = useState('');
  const [linkedNoteId, setLinkedNoteId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<Task | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');

  React.useEffect(() => {
    if (initialComposeOpen) {
      openCreate();
      onConsumeComposeOpen?.();
    }
  }, [initialComposeOpen]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const todays = tasks.filter((t) => t.dueDate === todayStr || (t.completedAt && t.completedAt.slice(0, 10) === todayStr));
    const todaysDone = todays.filter((t) => t.status === 'completed').length;
    const pct = todays.length > 0 ? Math.round((todaysDone / todays.length) * 100) : 0;
    const overdueCount = tasks.filter((t) => t.status === 'overdue').length;
    const carryCandidates = tasks.filter((t) => t.status !== 'completed' && t.dueDate && t.dueDate < todayStr).length;
    return { todaysCount: todays.length, todaysDone, pct, overdueCount, carryCandidates };
  }, [tasks, todayStr]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter === 'pending' && t.status === 'completed') return false;
      if (statusFilter === 'overdue' && t.status !== 'overdue') return false;
      if (statusFilter === 'completed' && t.status !== 'completed') return false;
      if (statusFilter === 'postponed' && t.postponeCount < 2) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [tasks, search, statusFilter]);

  const activeList = filteredTasks.filter((t) => t.status !== 'completed');
  const completedList = filteredTasks.filter((t) => t.status === 'completed');

  function openCreate() {
    setEditingTaskId(null);
    setTitle('');
    setDescription('');
    setDueDate(todayStr);
    setDueTime('17:00');
    setPriority('medium');
    setCategory('General');
    setStatus('pending');
    setRecurrence('none');
    setReminderAt('');
    setLinkedNoteId('');
    setError(null);
    setFormOpen(true);
  }

  function openEdit(task: Task) {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setDescription(task.description);
    setDueDate(task.dueDate || '');
    setDueTime(task.dueTime || '');
    setPriority(task.priority);
    setCategory(task.category);
    setStatus(task.status);
    setRecurrence(task.recurrence);
    setReminderAt(task.reminderAt ? task.reminderAt.slice(0, 16) : '');
    setLinkedNoteId(task.linkedNoteId || '');
    setError(null);
    setFormOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title,
        description,
        dueDate: dueDate || null,
        dueTime: dueTime || null,
        priority,
        category,
        status,
        recurrence,
        reminderAt: reminderAt ? new Date(reminderAt).toISOString() : null,
        linkedNoteId: linkedNoteId || null,
      };
      if (editingTaskId) {
        const { task, spawnedTask } = await api.updateTask(editingTaskId, payload);
        onTaskUpdated(task, spawnedTask);
      } else {
        const { task } = await api.createTask(payload);
        onTaskCreated(task);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleComplete(task: Task) {
    const nextStatus: TaskStatus = task.status === 'completed' ? 'pending' : 'completed';
    const { task: updated, spawnedTask } = await api.updateTask(task.id, { status: nextStatus });
    onTaskUpdated(updated, spawnedTask);
    if (spawnedTask) {
      setNotice(`Completed recurring task. Scheduled next occurrence for ${spawnedTask.dueDate}.`);
    }
  }

  async function handleCarryForward() {
    const { carriedCount, tasks: refreshed } = await api.carryForwardTasks();
    onTasksReplaced(refreshed);
    setNotice(
      carriedCount > 0
        ? `Carried forward ${carriedCount} unfinished task(s) to today (${todayStr}).`
        : 'No past-due unfinished tasks to carry forward.'
    );
  }

  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleDate) return;
    const { task: updated } = await api.updateTask(rescheduleTarget.id, {
      dueDate: rescheduleDate,
      status: 'pending',
      rescheduled: true,
    });
    onTaskUpdated(updated);
    setNotice(`Rescheduled "${updated.title}" to ${rescheduleDate}.`);
    setRescheduleTarget(null);
  }

  async function handleDelete(id: string) {
    await api.deleteTask(id);
    onTaskDeleted(id);
  }

  const renderTaskRow = (task: Task) => {
    const done = task.status === 'completed';
    return (
      <li key={task.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={`Toggle completion for ${task.title}`}
            onClick={() => toggleComplete(task)}
            className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
              done
                ? 'bg-teal-700 border-teal-700 text-white'
                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 hover:border-teal-600'
            }`}
          >
            {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
          </button>

          <div className="min-w-0">
            <p
              className={`text-sm font-medium ${
                done ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'
              }`}
            >
              {task.title}
            </p>
            {task.description && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{task.description}</p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{task.category}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{task.priority}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{task.status.replace('_', ' ')}</span>
              {task.dueDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {task.dueDate}
                    {task.dueTime ? ` ${task.dueTime}` : ''}
                  </span>
                </>
              )}
              {task.recurrence !== 'none' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400">
                    <Repeat className="w-3 h-3" />
                    <span className="capitalize">{task.recurrence}</span>
                  </span>
                </>
              )}
              {task.postponeCount >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 dark:text-amber-400 font-medium">
                    Repeatedly postponed ({task.postponeCount}×)
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
          {task.status === 'overdue' && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 mr-2">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Overdue</span>
            </span>
          )}
          {!done && (
            <button
              type="button"
              onClick={() => {
                setRescheduleTarget(task);
                setRescheduleDate(todayStr);
              }}
              title="Reschedule task"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Reschedule</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openEdit(task)}
            aria-label={`Edit ${task.title}`}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(task.id)}
            aria-label={`Delete ${task.title}`}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            LifeTrack — My Tasks
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Today&apos;s completion: <span className="font-mono tabular-nums font-semibold">{stats.pct}%</span> ({stats.todaysDone}/{stats.todaysCount} tasks) · {stats.overdueCount} overdue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stats.carryCandidates > 0 && (
            <button
              type="button"
              onClick={handleCarryForward}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-medium hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors"
            >
              <ArrowRightCircle className="w-4 h-4" />
              <span>Carry Forward ({stats.carryCandidates})</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-300 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-teal-700 dark:text-teal-300">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          {(
            [
              ['all', 'All'],
              ['pending', 'Pending & Active'],
              ['overdue', 'Overdue'],
              ['postponed', 'Repeatedly Postponed'],
              ['completed', 'Completed'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === val
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full md:w-64 pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Create / Edit Modal-like Inline Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {editingTaskId ? 'Edit Task' : 'Create New Task'}
            </h2>
            <button type="button" onClick={() => setFormOpen(false)} className="text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Task Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Submit project report"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional details or checklist context"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Due Time</label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Recurrence</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrencePattern)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Optional Reminder Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={reminderAt}
                onChange={(e) => setReminderAt(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Link to Note (optional)
              </label>
              <select
                value={linkedNoteId}
                onChange={(e) => setLinkedNoteId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">None</option>
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
            >
              {saving ? 'Saving...' : editingTaskId ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Reschedule Task
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">{rescheduleTarget.title}</p>
            <div>
              <label className="block text-xs font-medium mb-1">New Due Date</label>
              <input
                type="date"
                required
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
              >
                Confirm Reschedule
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pending / Active Tasks */}
      {statusFilter !== 'completed' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Pending &amp; Active Tasks ({activeList.length})
            </h2>
          </div>
          {activeList.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No active tasks matching your filter.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">{activeList.map(renderTaskRow)}</ul>
          )}
        </section>
      )}

      {/* Completed Tasks */}
      {statusFilter !== 'pending' && statusFilter !== 'overdue' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Completed Tasks ({completedList.length})
            </h2>
          </div>
          {completedList.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No completed tasks yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">{completedList.map(renderTaskRow)}</ul>
          )}
        </section>
      )}
    </div>
  );
}
