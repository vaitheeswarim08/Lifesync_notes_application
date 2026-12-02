import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Flame, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { Habit, Task, VaultDocument } from '../types';

interface InsightsPageProps {
  tasks: Task[];
  habits: Habit[];
  documents: VaultDocument[];
  dailyGoal: number;
  onHabitCreated: (habit: Habit) => void;
  onHabitUpdated: (habit: Habit) => void;
  onHabitDeleted: (id: string) => void;
}

function getLast7Days(): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

function computeStreak(completions: string[]): number {
  const set = new Set(completions);
  let streak = 0;
  const cursor = new Date();
  // Check today first; if not yet done today, start from yesterday
  const todayStr = cursor.toISOString().slice(0, 10);
  if (!set.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (set.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function InsightsPage({
  tasks,
  habits,
  documents,
  dailyGoal,
  onHabitCreated,
  onHabitUpdated,
  onHabitDeleted,
}: InsightsPageProps) {
  const [habitTitle, setHabitTitle] = useState('');
  const [habitCategory, setHabitCategory] = useState('Productivity');
  const [habitFreq, setHabitFreq] = useState<'daily' | 'weekly'>('daily');

  const last7Days = useMemo(() => getLast7Days(), []);
  const todayStr = last7Days[last7Days.length - 1];

  const metrics = useMemo(() => {
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const pending = tasks.filter((t) => t.status === 'pending').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    const overdue = tasks.filter((t) => t.status === 'overdue').length;
    const postponed = tasks.filter((t) => t.postponeCount >= 2).sort((a, b) => b.postponeCount - a.postponeCount);

    const todays = tasks.filter(
      (t) => t.dueDate === todayStr || (t.completedAt && t.completedAt.slice(0, 10) === todayStr)
    );
    const todaysCompleted = todays.filter((t) => t.status === 'completed').length;
    const dailyPct = todays.length > 0 ? Math.round((todaysCompleted / todays.length) * 100) : 0;

    const weeklyBars = last7Days.map((day) => {
      const doneOnDay = tasks.filter((t) => t.completedAt && t.completedAt.slice(0, 10) === day).length;
      const dueOnDay = tasks.filter((t) => t.dueDate === day).length;
      return { day, label: day.slice(5), doneOnDay, dueOnDay };
    });

    const maxBar = Math.max(1, ...weeklyBars.map((b) => Math.max(b.doneOnDay, b.dueOnDay)));

    // Category distribution
    const byCat = new Map<string, { total: number; done: number }>();
    for (const t of tasks) {
      const curr = byCat.get(t.category) || { total: 0, done: 0 };
      curr.total += 1;
      if (t.status === 'completed') curr.done += 1;
      byCat.set(t.category, curr);
    }

    return {
      total: tasks.length,
      completed,
      pending,
      inProgress,
      overdue,
      postponed,
      todaysCount: todays.length,
      todaysCompleted,
      dailyPct,
      weeklyBars,
      maxBar,
      categories: Array.from(byCat.entries()),
    };
  }, [tasks, last7Days, todayStr]);

  const realInsights = useMemo(() => {
    const lines: string[] = [];
    if (tasks.length === 0 && habits.length === 0) {
      return ['Add tasks and daily habits to generate activity-based productivity insights.'];
    }
    if (metrics.overdue > 0) {
      lines.push(
        `You currently have ${metrics.overdue} overdue task(s). Use "Carry Forward" in My Tasks to reschedule or break them down.`
      );
    }
    if (metrics.postponed.length > 0) {
      lines.push(
        `${metrics.postponed.length} task(s) have been postponed 2 or more times (top: "${metrics.postponed[0].title}", ${metrics.postponed[0].postponeCount}×).`
      );
    }
    if (metrics.todaysCount > 0) {
      lines.push(
        `Today's completion stands at ${metrics.dailyPct}% (${metrics.todaysCompleted} of ${metrics.todaysCount} tasks vs. daily goal of ${dailyGoal}).`
      );
    }
    const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
    const expiringDocs = documents.filter((d) => {
      if (!d.warrantyExpiry) return false;
      const diff = Math.ceil((new Date(`${d.warrantyExpiry}T00:00:00`).getTime() - todayMs) / 86400000);
      return diff >= 0 && diff <= 30;
    });
    if (expiringDocs.length > 0) {
      lines.push(`${expiringDocs.length} document warranty/expiration date(s) fall within the next 30 days.`);
    }
    if (lines.length === 0) {
      lines.push(`All ${metrics.total} tracked tasks are on schedule with zero overdue or repeatedly postponed items.`);
    }
    return lines;
  }, [tasks.length, habits.length, metrics, dailyGoal, documents, todayStr]);

  async function handleCreateHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    const { habit } = await api.createHabit({
      title: habitTitle.trim(),
      category: habitCategory,
      targetFrequency: habitFreq,
    });
    onHabitCreated(habit);
    setHabitTitle('');
  }

  async function handleToggleHabit(habit: Habit, dateStr: string) {
    const { habit: updated } = await api.toggleHabit(habit.id, dateStr);
    onHabitUpdated(updated);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Productivity Insights
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Metrics computed directly from your actual tasks, postponements, and habit completions.
        </p>
      </div>

      {/* Top Real Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily Completion</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {metrics.dailyPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {metrics.todaysCompleted}/{metrics.todaysCount} today
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completed vs Pending</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {metrics.completed} / {metrics.pending + metrics.inProgress}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.inProgress} in progress
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Overdue Tasks</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              metrics.overdue > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'
            }`}
          >
            {metrics.overdue}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Past due date/time</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Repeatedly Postponed</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {metrics.postponed.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Rescheduled 2+ times</p>
        </div>
      </div>

      {/* Weekly Progress Chart & Real Observations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Weekly Progress (Last 7 Days)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tasks completed vs. tasks scheduled per day
          </p>

          <div className="mt-6 grid grid-cols-7 gap-3 items-end h-44 pt-4 border-b border-slate-200 dark:border-slate-800 pb-2">
            {metrics.weeklyBars.map((bar) => {
              const dueHeight = Math.round((bar.dueOnDay / metrics.maxBar) * 100);
              const doneHeight = Math.round((bar.doneOnDay / metrics.maxBar) * 100);
              return (
                <div key={bar.day} className="flex flex-col items-center h-full justify-end gap-1.5">
                  <div className="w-full flex items-end justify-center gap-1 flex-1">
                    <div
                      title={`Scheduled: ${bar.dueOnDay}`}
                      className="w-3 rounded-t bg-slate-200 dark:bg-slate-700 transition-all"
                      style={{ height: `${Math.max(dueHeight, bar.dueOnDay > 0 ? 8 : 2)}%` }}
                    />
                    <div
                      title={`Completed: ${bar.doneOnDay}`}
                      className="w-3 rounded-t bg-teal-700 dark:bg-teal-500 transition-all"
                      style={{ height: `${Math.max(doneHeight, bar.doneOnDay > 0 ? 8 : 2)}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 dark:bg-teal-500" />
              <span>Completed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 dark:bg-slate-700" />
              <span>Scheduled Due</span>
            </span>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Activity Observations
          </h2>
          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            {realInsights.map((line, i) => (
              <li key={i} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0">
                {line}
              </li>
            ))}
          </ul>

          {metrics.postponed.length > 0 && (
            <div className="pt-2">
              <h3 className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 mb-2">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Frequently Postponed Tasks</span>
              </h3>
              <ul className="space-y-1.5 text-xs">
                {metrics.postponed.slice(0, 4).map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                    <span className="truncate">{t.title}</span>
                    <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400 shrink-0">
                      {t.postponeCount}×
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Habit Tracking */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Habit Tracking (7-Day Grid)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track daily or weekly habits and build verifiable completion streaks.
            </p>
          </div>

          <form onSubmit={handleCreateHabit} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              required
              value={habitTitle}
              onChange={(e) => setHabitTitle(e.target.value)}
              placeholder="New habit (e.g., Daily review)"
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <select
              value={habitCategory}
              onChange={(e) => setHabitCategory(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="Productivity">Productivity</option>
              <option value="Focus">Focus</option>
              <option value="Wellness">Wellness</option>
              <option value="Learning">Learning</option>
            </select>
            <select
              value={habitFreq}
              onChange={(e) => setHabitFreq(e.target.value as 'daily' | 'weekly')}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Habit</span>
            </button>
          </form>
        </div>

        {habits.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No habits added yet. Add a recurring habit above to start tracking your 7-day consistency.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Habit</th>
                  <th className="py-2.5 px-2 font-medium">Streak</th>
                  {last7Days.map((day) => (
                    <th key={day} className="py-2.5 px-2 text-center font-mono tabular-nums font-medium">
                      {day.slice(5)}
                    </th>
                  ))}
                  <th className="py-2.5 pl-2 text-right font-medium">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {habits.map((habit) => {
                  const streak = computeStreak(habit.completions);
                  return (
                    <tr key={habit.id}>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-sm text-slate-900 dark:text-white">{habit.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {habit.category} · {habit.targetFrequency}
                        </p>
                      </td>
                      <td className="py-3 px-2 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-amber-600" />
                          <span>{streak}d</span>
                        </span>
                      </td>
                      {last7Days.map((day) => {
                        const done = habit.completions.includes(day);
                        return (
                          <td key={day} className="py-3 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleHabit(habit, day)}
                              aria-label={`Toggle ${habit.title} on ${day}`}
                              className={`w-7 h-7 rounded-md border inline-flex items-center justify-center transition-colors ${
                                done
                                  ? 'bg-teal-700 border-teal-700 text-white'
                                  : 'border-slate-300 dark:border-slate-700 hover:border-teal-600'
                              }`}
                            >
                              {done && <Check className="w-3.5 h-3.5" />}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-3 pl-2 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteHabit(habit.id);
                            onHabitDeleted(habit.id);
                          }}
                          aria-label={`Delete habit ${habit.title}`}
                          className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
