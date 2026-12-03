import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { api } from './lib/api';
import { AuthView } from './components/AuthView';
import { CalendarRemindersPage } from './components/CalendarRemindersPage';
import { DashboardPage } from './components/DashboardPage';
import { DecisionsPage } from './components/DecisionsPage';
import { DocumentsPage } from './components/DocumentsPage';
import { InsightsPage } from './components/InsightsPage';
import { NotesPage } from './components/NotesPage';
import { RecallFlowPage } from './components/RecallFlowPage';
import { SettingsPage } from './components/SettingsPage';
import { Sidebar } from './components/Sidebar';
import { TasksPage } from './components/TasksPage';
import { TopBar } from './components/TopBar';
import { InteractiveDemo } from './components/demo/InteractiveDemo';
import type {
  ActivityItem,
  AppPage,
  Decision,
  Habit,
  Note,
  Reminder,
  SystemCapabilities,
  Task,
  UserProfile,
  VaultDocument,
} from './types';

export default function App() {
  const [viewMode, setViewMode] = useState<'demo' | 'app'>(() =>
    typeof window !== 'undefined' &&
    (window.location.search.includes('app=1') || window.location.hash === '#app')
      ? 'app'
      : 'demo'
  );
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Quick action triggers across pages
  const [composeNoteOpen, setComposeNoteOpen] = useState(false);
  const [composeTaskOpen, setComposeTaskOpen] = useState(false);
  const [composeReminderOpen, setComposeReminderOpen] = useState(false);
  const [uploadDocOpen, setUploadDocOpen] = useState(false);

  // Notification & live due reminder toast queue
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [dueAlertBanner, setDueAlertBanner] = useState<Reminder | null>(null);
  const deliveredSessionIds = useRef<Set<string>>(new Set());

  // Sync theme on <html> element
  useEffect(() => {
    const isDark = user?.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
  }, [user?.theme]);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [notesRes, tasksRes, remRes, docsRes, decRes, habRes, actRes] = await Promise.all([
        api.getNotes(),
        api.getTasks(),
        api.getReminders(),
        api.getDocuments(),
        api.getDecisions(),
        api.getHabits(),
        api.getActivity(),
      ]);
      setNotes(notesRes.notes);
      setTasks(tasksRes.tasks);
      setReminders(remRes.reminders);
      setDocuments(docsRes.documents);
      setDecisions(decRes.decisions);
      setHabits(habRes.habits);
      setActivity(actRes.activity);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [caps, meRes] = await Promise.all([
          api.getCapabilities().catch(() => null),
          api.me().catch(() => null),
        ]);
        if (!mounted) return;
        if (caps) setCapabilities(caps);
        if (meRes?.user) {
          setUser(meRes.user);
        }
      } finally {
        if (mounted) setAuthChecking(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      loadWorkspaceData();
    } else {
      setNotes([]);
      setTasks([]);
      setReminders([]);
      setDocuments([]);
      setDecisions([]);
      setHabits([]);
      setActivity([]);
    }
  }, [user?.id, loadWorkspaceData]);

  // Live Reminder Polling & Confirmed Delivery
  useEffect(() => {
    if (!user || reminders.length === 0) return;

    const checkDueReminders = async () => {
      const nowMs = Date.now();
      for (const rem of reminders) {
        if (rem.status !== 'scheduled') continue;
        if (rem.deliveryStatus === 'delivered_browser' || rem.deliveryStatus === 'delivered_in_app') continue;
        if (deliveredSessionIds.current.has(rem.id)) continue;

        const remindMs = new Date(rem.remindAt).getTime();
        if (!Number.isNaN(remindMs) && remindMs <= nowMs) {
          deliveredSessionIds.current.add(rem.id);
          setDueAlertBanner(rem);

          let channel: 'browser' | 'in_app' = 'in_app';
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(`LifeSync Notes Reminder: ${rem.title}`, {
                body: rem.notes || 'Scheduled reminder is due now.',
              });
              channel = 'browser';
            } catch {
              channel = 'in_app';
            }
          }

          try {
            const { reminder: confirmed } = await api.confirmReminderDelivery(rem.id, channel);
            setReminders((prev) => prev.map((r) => (r.id === confirmed.id ? confirmed : r)));
          } catch {
            // Keep accurate state if network failed
          }
        }
      }
    };

    checkDueReminders();
    const timer = setInterval(checkDueReminders, 15000);
    return () => clearInterval(timer);
  }, [user, reminders]);

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
  };

  const sendTestNotification = () => {
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
    new Notification('LifeSync Notes', {
      body: 'Browser notifications are active for your scheduled reminders.',
    });
  };

  const refreshActivity = useCallback(async () => {
    try {
      const { activity: fresh } = await api.getActivity();
      setActivity(fresh);
    } catch {
      // ignore
    }
  }, []);

  const counts = useMemo(() => {
    const todayMs = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00`).getTime();
    const pendingTasks = tasks.filter((t) => t.status !== 'completed').length;
    const overdueTasks = tasks.filter((t) => t.status === 'overdue').length;
    const upcomingReminders = reminders.filter((r) => r.status === 'scheduled').length;
    const expiringDocs = documents.filter((d) => {
      if (!d.warrantyExpiry) return false;
      const diff = Math.ceil((new Date(`${d.warrantyExpiry}T00:00:00`).getTime() - todayMs) / 86400000);
      return diff <= 30;
    }).length;
    return {
      notes: notes.filter((n) => !n.isArchived).length,
      pendingTasks,
      overdueTasks,
      upcomingReminders,
      expiringDocs,
    };
  }, [notes, tasks, reminders, documents]);

  if (viewMode === 'demo') {
    return <InteractiveDemo onLaunchApp={() => setViewMode('app')} />;
  }

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center font-display font-bold mx-auto">
            LS
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">Loading LifeSync Notes...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        capabilities={capabilities}
        onAuthenticated={(u) => setUser(u)}
        onOpenDemo={() => setViewMode('demo')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      <Sidebar
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        user={user}
        onLogout={async () => {
          await api.logout();
          setUser(null);
          setCurrentPage('dashboard');
        }}
        onOpenDemo={() => setViewMode('demo')}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        counts={counts}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          currentPage={currentPage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setCurrentPage}
          onQuickNewTask={() => {
            setComposeTaskOpen(true);
            setCurrentPage('tasks');
          }}
          dueRemindersCount={counts.upcomingReminders}
        />

        {/* In-App Due Reminder Banner */}
        {dueAlertBanner && (
          <div className="mx-4 sm:mx-6 mt-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Bell className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 truncate">
                  Reminder Due: {dueAlertBanner.title}
                </p>
                {dueAlertBanner.notes && (
                  <p className="text-xs text-amber-800 dark:text-amber-300 truncate">{dueAlertBanner.notes}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const { reminder } = await api.updateReminder(dueAlertBanner.id, { status: 'completed' });
                  setReminders((prev) => prev.map((r) => (r.id === reminder.id ? reminder : r)));
                  setDueAlertBanner(null);
                }}
                className="px-2.5 py-1 rounded bg-amber-700 text-white text-xs font-medium"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => setDueAlertBanner(null)}
                aria-label="Dismiss alert"
                className="p-1 text-amber-800 dark:text-amber-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {loadingData && notes.length === 0 && tasks.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Syncing your workspace records...
            </div>
          ) : (
            <>
              {currentPage === 'dashboard' && (
                <DashboardPage
                  user={user}
                  notes={notes}
                  tasks={tasks}
                  reminders={reminders}
                  documents={documents}
                  activity={activity}
                  onNavigate={setCurrentPage}
                  onToggleTaskComplete={async (task) => {
                    const { task: updated, spawnedTask } = await api.updateTask(task.id, { status: 'completed' });
                    setTasks((prev) => {
                      const mapped = prev.map((t) => (t.id === updated.id ? updated : t));
                      return spawnedTask ? [spawnedTask, ...mapped] : mapped;
                    });
                    refreshActivity();
                  }}
                  onQuickCreateNote={() => {
                    setComposeNoteOpen(true);
                    setCurrentPage('notes');
                  }}
                  onQuickCreateTask={() => {
                    setComposeTaskOpen(true);
                    setCurrentPage('tasks');
                  }}
                  onQuickCreateReminder={() => {
                    setComposeReminderOpen(true);
                    setCurrentPage('calendar');
                  }}
                  onQuickUploadDocument={() => {
                    setUploadDocOpen(true);
                    setCurrentPage('documents');
                  }}
                />
              )}

              {currentPage === 'notes' && (
                <NotesPage
                  notes={notes}
                  tasks={tasks}
                  documents={documents}
                  decisions={decisions}
                  onNoteCreated={(n) => {
                    setNotes((prev) => [n, ...prev]);
                    refreshActivity();
                  }}
                  onNoteUpdated={(n) => {
                    setNotes((prev) => prev.map((item) => (item.id === n.id ? n : item)));
                    refreshActivity();
                  }}
                  onNoteDeleted={(id) => {
                    setNotes((prev) => prev.filter((item) => item.id !== id));
                    refreshActivity();
                  }}
                  onCreateTaskFromSuggestion={async (payload) => {
                    const { task } = await api.createTask(payload);
                    setTasks((prev) => [task, ...prev]);
                    if (task.reminderAt) {
                      const { reminders: freshRems } = await api.getReminders();
                      setReminders(freshRems);
                    }
                    refreshActivity();
                  }}
                  onCreateReminderFromSuggestion={async (payload) => {
                    const { reminder } = await api.createReminder(payload);
                    setReminders((prev) => [...prev, reminder]);
                    refreshActivity();
                  }}
                  initialComposeOpen={composeNoteOpen}
                  onConsumeComposeOpen={() => setComposeNoteOpen(false)}
                />
              )}

              {currentPage === 'tasks' && (
                <TasksPage
                  tasks={tasks}
                  notes={notes}
                  onTaskCreated={async (t) => {
                    setTasks((prev) => [t, ...prev]);
                    if (t.reminderAt) {
                      const { reminders: freshRems } = await api.getReminders();
                      setReminders(freshRems);
                    }
                    refreshActivity();
                  }}
                  onTaskUpdated={(t, spawned) => {
                    setTasks((prev) => {
                      const mapped = prev.map((item) => (item.id === t.id ? t : item));
                      return spawned ? [spawned, ...mapped] : mapped;
                    });
                    refreshActivity();
                  }}
                  onTasksReplaced={(list) => {
                    setTasks(list);
                    refreshActivity();
                  }}
                  onTaskDeleted={(id) => {
                    setTasks((prev) => prev.filter((item) => item.id !== id));
                    refreshActivity();
                  }}
                  initialComposeOpen={composeTaskOpen}
                  onConsumeComposeOpen={() => setComposeTaskOpen(false)}
                />
              )}

              {currentPage === 'calendar' && (
                <CalendarRemindersPage
                  reminders={reminders}
                  tasks={tasks}
                  documents={documents}
                  decisions={decisions}
                  onReminderCreated={(r) => {
                    setReminders((prev) => [...prev, r]);
                    refreshActivity();
                  }}
                  onReminderUpdated={(r) => setReminders((prev) => prev.map((item) => (item.id === r.id ? r : item)))}
                  onReminderDeleted={(id) => setReminders((prev) => prev.filter((item) => item.id !== id))}
                  notificationPermission={notificationPermission}
                  onRequestNotificationPermission={requestNotificationPermission}
                  onSendTestNotification={sendTestNotification}
                  initialComposeOpen={composeReminderOpen}
                  onConsumeComposeOpen={() => setComposeReminderOpen(false)}
                />
              )}

              {currentPage === 'documents' && (
                <DocumentsPage
                  documents={documents}
                  onDocumentCreated={(d) => {
                    setDocuments((prev) => [d, ...prev]);
                    refreshActivity();
                  }}
                  onDocumentUpdated={(d) => setDocuments((prev) => prev.map((item) => (item.id === d.id ? d : item)))}
                  onDocumentDeleted={(id) => {
                    setDocuments((prev) => prev.filter((item) => item.id !== id));
                    refreshActivity();
                  }}
                  onCreateNote={async (payload) => {
                    const { note } = await api.createNote(payload);
                    setNotes((prev) => [note, ...prev]);
                  }}
                  onCreateTask={async (payload) => {
                    const { task } = await api.createTask(payload);
                    setTasks((prev) => [task, ...prev]);
                  }}
                  onCreateReminder={async (payload) => {
                    const { reminder } = await api.createReminder(payload);
                    setReminders((prev) => [...prev, reminder]);
                  }}
                  initialUploadOpen={uploadDocOpen}
                  onConsumeUploadOpen={() => setUploadDocOpen(false)}
                />
              )}

              {currentPage === 'decisions' && (
                <DecisionsPage
                  decisions={decisions}
                  notes={notes}
                  onDecisionCreated={(d) => {
                    setDecisions((prev) => [d, ...prev]);
                    refreshActivity();
                  }}
                  onDecisionUpdated={(d) => {
                    setDecisions((prev) => prev.map((item) => (item.id === d.id ? d : item)));
                    refreshActivity();
                  }}
                  onDecisionDeleted={(id) => setDecisions((prev) => prev.filter((item) => item.id !== id))}
                />
              )}

              {currentPage === 'recall' && <RecallFlowPage onNavigate={setCurrentPage} />}

              {currentPage === 'insights' && (
                <InsightsPage
                  tasks={tasks}
                  habits={habits}
                  documents={documents}
                  dailyGoal={user.dailyTaskGoal}
                  onHabitCreated={(h) => setHabits((prev) => [...prev, h])}
                  onHabitUpdated={(h) => setHabits((prev) => prev.map((item) => (item.id === h.id ? h : item)))}
                  onHabitDeleted={(id) => setHabits((prev) => prev.filter((item) => item.id !== id))}
                />
              )}

              {currentPage === 'settings' && (
                <SettingsPage
                  user={user}
                  capabilities={capabilities}
                  onUserUpdated={setUser}
                  onRefreshAll={loadWorkspaceData}
                  notificationPermission={notificationPermission}
                  onRequestNotificationPermission={requestNotificationPermission}
                  onSendTestNotification={sendTestNotification}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
