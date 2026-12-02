import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  Decision,
  RecurrencePattern,
  Reminder,
  ReminderSourceType,
  Task,
  VaultDocument,
} from '../types';

interface CalendarRemindersPageProps {
  reminders: Reminder[];
  tasks: Task[];
  documents: VaultDocument[];
  decisions: Decision[];
  onReminderCreated: (rem: Reminder) => void;
  onReminderUpdated: (rem: Reminder) => void;
  onReminderDeleted: (id: string) => void;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => Promise<void>;
  onSendTestNotification: () => void;
  initialComposeOpen?: boolean;
  onConsumeComposeOpen?: () => void;
}

export function CalendarRemindersPage({
  reminders,
  tasks,
  documents,
  decisions,
  onReminderCreated,
  onReminderUpdated,
  onReminderDeleted,
  notificationPermission,
  onRequestNotificationPermission,
  onSendTestNotification,
  initialComposeOpen,
  onConsumeComposeOpen,
}: CalendarRemindersPageProps) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.toISOString().slice(0, 10));

  const [formOpen, setFormOpen] = useState(Boolean(initialComposeOpen));
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [sourceType, setSourceType] = useState<ReminderSourceType>('custom');
  const [remindAt, setRemindAt] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [recurrence, setRecurrence] = useState<RecurrencePattern>('none');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialComposeOpen) {
      setFormOpen(true);
      onConsumeComposeOpen?.();
    }
  }, [initialComposeOpen]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // Aggregate calendar events per YYYY-MM-DD
  const eventsByDate = useMemo(() => {
    const map = new Map<string, Array<{ id: string; label: string; kind: 'task' | 'reminder' | 'warranty' | 'decision' }>>();
    const add = (dateStr: string | null | undefined, item: { id: string; label: string; kind: 'task' | 'reminder' | 'warranty' | 'decision' }) => {
      if (!dateStr) return;
      const key = dateStr.slice(0, 10);
      const existing = map.get(key) || [];
      existing.push(item);
      map.set(key, existing);
    };

    tasks.forEach((t) => add(t.dueDate, { id: t.id, label: `Task: ${t.title}`, kind: 'task' }));
    reminders
      .filter((r) => r.status !== 'dismissed')
      .forEach((r) => add(r.remindAt, { id: r.id, label: `Reminder: ${r.title}`, kind: 'reminder' }));
    documents.forEach((d) => add(d.warrantyExpiry, { id: d.id, label: `Warranty Exp: ${d.name}`, kind: 'warranty' }));
    decisions.forEach((dec) => add(dec.reviewDate, { id: dec.id, label: `Review Decision: ${dec.title}`, kind: 'decision' }));

    return map;
  }, [tasks, reminders, documents, decisions]);

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayOfMonth; i++) cells.push({ dateStr: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  async function handleCreateReminder(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { reminder } = await api.createReminder({
        title,
        notes,
        sourceType,
        remindAt: new Date(remindAt).toISOString(),
        recurrence,
      });
      onReminderCreated(reminder);
      setFormOpen(false);
      setTitle('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save reminder.');
    } finally {
      setSaving(false);
    }
  }

  async function markReminderStatus(rem: Reminder, status: Reminder['status']) {
    const { reminder } = await api.updateReminder(rem.id, { status });
    onReminderUpdated(reminder);
  }

  async function handleDelete(id: string) {
    await api.deleteReminder(id);
    onReminderDeleted(id);
  }

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectedDayEvents = eventsByDate.get(selectedDay) || [];

  const deliveryLabel = (rem: Reminder) => {
    if (rem.deliveryStatus === 'delivered_browser') return `Delivered via browser (${rem.deliveredAt?.slice(0, 16).replace('T', ' ')})`;
    if (rem.deliveryStatus === 'delivered_in_app') return `Delivered in-app (${rem.deliveredAt?.slice(0, 16).replace('T', ' ')})`;
    if (rem.deliveryStatus === 'permission_denied') return 'Browser permission denied (shown in-app only)';
    return 'Pending delivery';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Calendar and Reminders
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Schedule task, meeting, note, and warranty expiration alerts with live browser notifications.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Reminder</span>
        </button>
      </div>

      {/* Browser Notification Controls & Honest Delivery Disclosure */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <BellRing className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              Browser Notification Status:{' '}
              <span className="capitalize">
                {notificationPermission === 'unsupported' ? 'Unsupported in this browser' : notificationPermission}
              </span>
            </p>
            <p className="flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
              <span>
                In-app &amp; open-tab browser notifications fire live when due and record confirmed delivery. Background notifications when the browser is completely closed require configuring Firebase Cloud Messaging (FCM) / Web Push VAPID keys or an SMTP email relay.
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={onRequestNotificationPermission}
              className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-teal-700 text-white text-xs font-medium whitespace-nowrap"
            >
              Enable Browser Notifications
            </button>
          )}
          {notificationPermission === 'granted' && (
            <button
              type="button"
              onClick={onSendTestNotification}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Send Test Notification
            </button>
          )}
        </div>
      </div>

      {formOpen && (
        <form
          onSubmit={handleCreateReminder}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Schedule Reminder</h2>
            <button type="button" onClick={() => setFormOpen(false)} className="text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Reminder Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Renew laptop warranty or submit internship evaluation"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category / Source</label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as ReminderSourceType)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="task">Task Deadline</option>
                <option value="note">Important Note</option>
                <option value="meeting">Meeting</option>
                <option value="document">Document Expiration</option>
                <option value="recurring">Recurring Activity</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date &amp; Time</label>
              <input
                type="datetime-local"
                required
                value={remindAt}
                onChange={(e) => setRemindAt(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Recurrence</label>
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
              <label className="block text-xs font-medium mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional context"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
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
              {saving ? 'Saving...' : 'Save Reminder'}
            </button>
          </div>
        </form>
      )}

      {/* Calendar Grid + Selected Day Agenda */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {monthNames[viewMonth]} {viewYear}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 dark:text-slate-400 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1 font-medium">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => {
              if (!cell.dateStr) {
                return <div key={`empty-${idx}`} className="h-16 rounded-lg" />;
              }
              const dayEvents = eventsByDate.get(cell.dateStr) || [];
              const isSelected = selectedDay === cell.dateStr;
              const isToday = today.toISOString().slice(0, 10) === cell.dateStr;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDay(cell.dateStr!)}
                  className={`h-16 p-1.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50'
                      : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isToday ? 'font-bold text-teal-700 dark:text-teal-400' : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="text-[10px] font-mono tabular-nums text-teal-700 dark:text-teal-400 truncate">
                      {dayEvents.length} item{dayEvents.length > 1 ? 's' : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Agenda & Reminder List */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
              Schedule for <span className="font-mono tabular-nums">{selectedDay}</span>
            </h3>
            {selectedDayEvents.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                No tasks, reminders, or warranty dates on {selectedDay}.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedDayEvents.map((ev) => (
                  <li key={`${ev.kind}-${ev.id}`} className="py-2.5 text-xs text-slate-800 dark:text-slate-200">
                    {ev.label}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
              All Reminders ({reminders.length})
            </h3>
            {reminders.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                No reminders configured yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {reminders.map((rem) => (
                  <li key={rem.id} className="py-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            rem.status === 'completed'
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {rem.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {new Date(rem.remindAt).toLocaleString()} · {rem.sourceType}
                          {rem.recurrence !== 'none' ? ` · ${rem.recurrence}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-400">{deliveryLabel(rem)}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {rem.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => markReminderStatus(rem, 'completed')}
                            title="Mark completed"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(rem.id)}
                          aria-label={`Delete reminder ${rem.title}`}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
