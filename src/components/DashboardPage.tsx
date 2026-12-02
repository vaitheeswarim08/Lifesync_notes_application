import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  FolderUp,
  ListTodo,
  ShieldAlert,
} from 'lucide-react';
import type {
  ActivityItem,
  AppPage,
  Note,
  Reminder,
  Task,
  UserProfile,
  VaultDocument,
} from '../types';

interface DashboardPageProps {
  user: UserProfile;
  notes: Note[];
  tasks: Task[];
  reminders: Reminder[];
  documents: VaultDocument[];
  activity: ActivityItem[];
  onNavigate: (page: AppPage) => void;
  onToggleTaskComplete: (task: Task) => void;
  onQuickCreateNote: () => void;
  onQuickCreateTask: () => void;
  onQuickCreateReminder: () => void;
  onQuickUploadDocument: () => void;
}

export function DashboardPage({
  user,
  notes,
  tasks,
  reminders,
  documents,
  activity,
  onNavigate,
  onToggleTaskComplete,
  onQuickCreateNote,
  onQuickCreateTask,
  onQuickCreateReminder,
  onQuickUploadDocument,
}: DashboardPageProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const activeNotes = notes.filter((n) => !n.isArchived);
  const todaysTasks = tasks.filter(
    (t) => t.dueDate === todayStr || (t.completedAt && t.completedAt.slice(0, 10) === todayStr)
  );
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const pendingTasks = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress');
  const overdueTasks = tasks.filter((t) => t.status === 'overdue');

  const todayCompleted = todaysTasks.filter((t) => t.status === 'completed').length;
  const dailyProductivityPct =
    todaysTasks.length > 0 ? Math.round((todayCompleted / todaysTasks.length) * 100) : 0;

  const upcomingReminders = reminders
    .filter((r) => r.status === 'scheduled')
    .sort((a, b) => new Date(a.remindAt).getTime() - new Date(b.remindAt).getTime())
    .slice(0, 5);

  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  const importantDocuments = documents.filter((d) => {
    if (d.category === 'Warranty' || d.category === 'Certificate' || d.category === 'Personal Document') return true;
    if (d.warrantyExpiry) {
      const diffDays = Math.ceil((new Date(`${d.warrantyExpiry}T00:00:00`).getTime() - todayMs) / 86400000);
      return diffDays <= 45;
    }
    return false;
  });

  const metricRows = [
    { label: 'Total Notes', value: activeNotes.length, sub: `${notes.filter((n) => n.isPinned).length} pinned`, page: 'notes' as AppPage },
    { label: "Today's Tasks", value: todaysTasks.length, sub: `${todayCompleted} completed today`, page: 'tasks' as AppPage },
    { label: 'Completed Tasks', value: completedTasks.length, sub: `${pendingTasks.length} pending`, page: 'tasks' as AppPage },
    { label: 'Overdue Tasks', value: overdueTasks.length, sub: overdueTasks.length > 0 ? 'Needs attention' : 'On track', page: 'tasks' as AppPage, danger: overdueTasks.length > 0 },
    { label: 'Upcoming Reminders', value: reminders.filter((r) => r.status === 'scheduled').length, sub: 'Scheduled alerts', page: 'calendar' as AppPage },
    { label: 'Important Documents', value: importantDocuments.length, sub: `${documents.length} total in ProofVault`, page: 'documents' as AppPage },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Daily Productivity Summary */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {todayStr} · Daily goal: {user.dailyTaskGoal} tasks · {todaysTasks.length > 0 ? `${dailyProductivityPct}% of today's scheduled tasks completed` : 'No tasks scheduled specifically for today yet'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onQuickCreateNote}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>New Note</span>
          </button>
          <button
            type="button"
            onClick={onQuickCreateTask}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            <ListTodo className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>New Task</span>
          </button>
          <button
            type="button"
            onClick={onQuickCreateReminder}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>New Reminder</span>
          </button>
          <button
            type="button"
            onClick={onQuickUploadDocument}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <FolderUp className="w-3.5 h-3.5" />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* KPI Grid + Daily Completion Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-4">
        {metricRows.map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => onNavigate(m.page)}
            className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.label}</p>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                m.danger ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'
              }`}
            >
              {m.value}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">{m.sub}</p>
          </button>
        ))}

        <button
          type="button"
          onClick={() => onNavigate('insights')}
          className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors col-span-2 sm:col-span-1"
        >
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">Daily Productivity</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {dailyProductivityPct}%
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-teal-700 dark:bg-teal-500 transition-all"
              style={{ width: `${dailyProductivityPct}%` }}
            />
          </div>
        </button>
      </div>

      {/* Main 2-Column Workspace Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Focus Tasks Queue */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Priority &amp; Due Tasks
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Check off completed tasks to update your productivity progress immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
            >
              <span>All tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {tasks.filter((t) => t.status !== 'completed').length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">No pending tasks</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create a task or run Smart Action Detection on a note to populate your action queue.
              </p>
              <button
                type="button"
                onClick={onQuickCreateTask}
                className="mt-4 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
              >
                Create First Task
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks
                .filter((t) => t.status !== 'completed')
                .sort((a, b) => (a.status === 'overdue' ? -1 : 1) - (b.status === 'overdue' ? -1 : 1))
                .slice(0, 6)
                .map((task) => (
                  <li key={task.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={false}
                        onChange={() => onToggleTaskComplete(task)}
                        aria-label={`Mark "${task.title}" as completed`}
                        className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-teal-700 focus:ring-teal-600 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{task.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{task.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{task.priority} priority</span>
                          {task.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Due {task.dueDate}
                                {task.dueTime ? ` ${task.dueTime}` : ''}
                              </span>
                            </>
                          )}
                          {task.postponeCount >= 2 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-700 dark:text-amber-400 font-medium">
                                Postponed {task.postponeCount}×
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    {task.status === 'overdue' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 shrink-0">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Overdue</span>
                      </span>
                    )}
                  </li>
                ))}
            </ul>
          )}
        </section>

        {/* Right Column: Reminders + Expiring Documents + Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Upcoming Reminders
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Manage
              </button>
            </div>
            {upcomingReminders.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                No upcoming reminders scheduled.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingReminders.map((rem) => (
                  <li key={rem.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{rem.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {new Date(rem.remindAt).toLocaleString()} · {rem.sourceType}
                      </p>
                    </div>
                    <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Warranty &amp; Document Alerts
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                ProofVault
              </button>
            </div>
            {importantDocuments.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                Upload bills, certificates, or warranties in ProofVault to monitor expiration dates.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {importantDocuments.slice(0, 4).map((doc) => {
                  const daysLeft = doc.warrantyExpiry
                    ? Math.ceil((new Date(`${doc.warrantyExpiry}T00:00:00`).getTime() - todayMs) / 86400000)
                    : null;
                  return (
                    <li key={doc.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{doc.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {doc.category}
                          {doc.warrantyExpiry ? ` · Expires ${doc.warrantyExpiry}` : ''}
                        </p>
                      </div>
                      {daysLeft !== null && daysLeft <= 30 && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums shrink-0 ${
                            daysLeft < 0 ? 'text-red-600 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>{daysLeft < 0 ? 'Expired' : `${daysLeft}d`}</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Recently Accessed Notes & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Notes
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Open Notes
            </button>
          </div>
          {activeNotes.length === 0 ? (
            <div className="py-8 text-center">
              <FileText className="w-7 h-7 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">No notes yet. Create your first note.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeNotes.slice(0, 4).map((note) => (
                <li key={note.id} className="py-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('notes')}
                    className="w-full text-left group"
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 truncate">
                      {note.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {note.category} · Updated {note.updatedAt.slice(0, 10)} · {note.content || 'Empty note'}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recently Accessed Information
            </h2>
          </div>
          {activity.length === 0 ? (
            <p className="py-8 text-xs text-slate-500 dark:text-slate-400 text-center">
              Your recent actions across notes, tasks, documents, and decisions will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {activity.slice(0, 5).map((item) => (
                <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-700 dark:text-slate-300 truncate">{item.summary}</span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {item.createdAt.slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
