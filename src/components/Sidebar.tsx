import React from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckSquare,
  Compass,
  FileText,
  FolderLock,
  LayoutDashboard,
  LogOut,
  PlayCircle,
  Settings,
  X,
} from 'lucide-react';
import type { AppPage, UserProfile } from '../types';

interface SidebarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  user: UserProfile;
  onLogout: () => void;
  onOpenDemo?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: {
    notes: number;
    pendingTasks: number;
    overdueTasks: number;
    upcomingReminders: number;
    expiringDocs: number;
  };
}

const NAV_ITEMS: Array<{ id: AppPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'notes', label: 'My Notes', icon: FileText },
  { id: 'tasks', label: 'My Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar and Reminders', icon: CalendarClock },
  { id: 'documents', label: 'My Documents', icon: FolderLock },
  { id: 'decisions', label: 'Decision Diary', icon: BookOpen },
  { id: 'recall', label: 'RecallFlow Search', icon: Compass },
  { id: 'insights', label: 'Productivity Insights', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  currentPage,
  onNavigate,
  user,
  onLogout,
  onOpenDemo,
  mobileOpen,
  onCloseMobile,
  counts,
}: SidebarProps) {
  const getMetaCount = (id: AppPage): string | null => {
    if (id === 'notes' && counts.notes > 0) return String(counts.notes);
    if (id === 'tasks' && counts.pendingTasks > 0) {
      return counts.overdueTasks > 0 ? `${counts.pendingTasks} (${counts.overdueTasks} late)` : String(counts.pendingTasks);
    }
    if (id === 'calendar' && counts.upcomingReminders > 0) return String(counts.upcomingReminders);
    if (id === 'documents' && counts.expiringDocs > 0) return `${counts.expiringDocs} exp`;
    return null;
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-64 shrink-0">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-md"
        >
          <span className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
            LS
          </span>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            LifeSync Notes
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          const countLabel = getMetaCount(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                active
                  ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {countLabel && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    item.id === 'tasks' && counts.overdueTasks > 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {countLabel}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        {onOpenDemo && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenDemo();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            <PlayCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Interactive Project Demo</span>
          </button>
        )}
        {user.isDemo && (
          <div className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
            Demo Mode · Sample data active
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{user.name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block h-screen sticky top-0">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
