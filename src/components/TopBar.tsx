import React from 'react';
import { Bell, Menu, Plus, Search } from 'lucide-react';
import type { AppPage } from '../types';

interface TopBarProps {
  currentPage: AppPage;
  onOpenMobileMenu: () => void;
  onNavigate: (page: AppPage) => void;
  onQuickNewTask: () => void;
  dueRemindersCount: number;
}

const PAGE_TITLES: Record<AppPage, string> = {
  dashboard: 'Dashboard',
  notes: 'My Notes',
  tasks: 'My Tasks',
  calendar: 'Calendar and Reminders',
  documents: 'My Documents',
  decisions: 'Decision Diary',
  recall: 'RecallFlow Search',
  insights: 'Productivity Insights',
  settings: 'Settings',
};

export function TopBar({
  currentPage,
  onOpenMobileMenu,
  onNavigate,
  onQuickNewTask,
  dueRemindersCount,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">Smart Personal Notes Management System</span>
            <span aria-hidden="true">/</span>
            <span className="text-slate-800 dark:text-slate-200 font-medium truncate">{PAGE_TITLES[currentPage]}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('recall')}
          className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Search className="w-3.5 h-3.5" />
          <span>RecallFlow</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          aria-label="View reminders"
          className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <Bell className="w-4 h-4" />
          {dueRemindersCount > 0 && (
            <span className="ml-1 text-[11px] font-mono tabular-nums text-amber-700 dark:text-amber-400 font-semibold">
              {dueRemindersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onQuickNewTask}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Task</span>
        </button>
      </div>
    </header>
  );
}
