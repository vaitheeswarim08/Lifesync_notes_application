import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  Cpu,
  Database,
  Edit3,
  FilePlus2,
  FileText,
  FolderLock,
  Layers,
  LayoutDashboard,
  Lock,
  Moon,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Trash2,
} from 'lucide-react';
import { VERIFIED_TECH_STACK, type DemoSectionId } from './demoData';

interface DemoSceneVisualsProps {
  sectionId: DemoSectionId;
  progressRatio: number;
  onLaunchApp: () => void;
  onRestartDemo: () => void;
}

export function DemoSceneVisuals({
  sectionId,
  progressRatio,
  onLaunchApp,
  onRestartDemo,
}: DemoSceneVisualsProps) {
  switch (sectionId) {
    case 'intro':
      return <IntroScene />;
    case 'problem':
      return <ProblemScene progressRatio={progressRatio} />;
    case 'solution':
      return <SolutionScene />;
    case 'dashboard':
      return <DashboardSpotlightScene progressRatio={progressRatio} />;
    case 'create-note':
      return <CreateNoteDemoScene progressRatio={progressRatio} />;
    case 'manage-notes':
      return <ManageNotesDemoScene />;
    case 'daily-planning':
      return <DailyPlanningDemoScene />;
    case 'dynamic':
      return <DynamicFunctionalityScene />;
    case 'ux-design':
      return <UserFriendlyUxScene />;
    case 'tech':
      return <TechOverviewScene />;
    case 'conclusion':
      return <ConclusionWalkthroughScene onLaunchApp={onLaunchApp} onRestartDemo={onRestartDemo} />;
  }
}

/* ============================================================================
 * 01. Introduction Scene
 * ==========================================================================*/
function IntroScene() {
  return (
    <div className="relative h-full min-h-[430px] flex flex-col items-center justify-center text-center px-6 py-12 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(139,92,246,0.18),transparent_55%)]"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 flex flex-col items-center max-w-2xl"
      >
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white flex items-center justify-center font-display font-bold text-2xl shadow-lg shadow-indigo-500/25">
          LS
        </div>

        <p className="mt-6 text-xs font-medium tracking-wider uppercase text-blue-400">
          Interactive Project Demonstration
        </p>

        <h2 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
          LifeSync Notes
        </h2>

        <p className="mt-2 text-base sm:text-lg font-medium text-slate-300">
          Smart Personal Notes Management System
        </p>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.5 }}
          className="mt-6 text-lg sm:text-xl font-display font-semibold bg-gradient-to-r from-blue-300 via-indigo-200 to-purple-300 bg-clip-text text-transparent"
        >
          &ldquo;Organize Your Thoughts. Manage Your Day. Simplify Your Life.&rdquo;
        </motion.p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400">
          <span>Notes Management</span>
          <span aria-hidden="true">·</span>
          <span>LifeTrack Tasks</span>
          <span aria-hidden="true">·</span>
          <span>ProofVault Documents</span>
          <span aria-hidden="true">·</span>
          <span>Decision Diary</span>
          <span aria-hidden="true">·</span>
          <span>RecallFlow Search</span>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================================
 * 02. Problem Statement Scene
 * ==========================================================================*/
const PROBLEMS = [
  {
    title: 'Scattered Personal Notes',
    desc: 'Ideas, lecture summaries, and project details split across sticky notes, chat threads, and disconnected folders.',
    icon: FileText,
  },
  {
    title: 'Forgotten Daily Tasks',
    desc: 'Important deadlines and recurring responsibilities slip away without clear priority tracking.',
    icon: AlertTriangle,
  },
  {
    title: 'Difficulty Organizing Information',
    desc: 'Receipts, warranty expirations, and key decisions lack structure and cross-referencing.',
    icon: FolderLock,
  },
  {
    title: 'Poor Time Management',
    desc: 'Repeatedly postponed tasks pile up across days without visibility into completion progress.',
    icon: Clock,
  },
  {
    title: 'Hard-to-Find Saved Records',
    desc: 'Searching across multiple apps wastes time when you urgently need a saved date or document.',
    icon: Search,
  },
];

function ProblemScene({ progressRatio }: { progressRatio: number }) {
  const activeIdx = Math.min(PROBLEMS.length - 1, Math.floor(progressRatio * PROBLEMS.length));

  return (
    <div className="p-6 sm:p-8 min-h-[430px] flex flex-col justify-between space-y-6">
      <div>
        <p className="text-xs font-medium text-blue-400">Problem Statement</p>
        <h3 className="mt-1 font-display text-2xl font-bold text-white">
          Why Managing Daily Information Becomes Confusing
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {PROBLEMS.map((item, idx) => {
          const Icon = item.icon;
          const highlighted = idx === activeIdx;
          return (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, scale: highlighted ? 1.02 : 1 }}
              transition={{ duration: 0.25, delay: idx * 0.05 }}
              className={`p-4 rounded-xl border transition-colors ${
                highlighted
                  ? 'bg-indigo-950/60 border-blue-400/70'
                  : 'bg-slate-900/70 border-slate-800'
              }`}
            >
              <Icon className={`w-5 h-5 ${highlighted ? 'text-blue-300' : 'text-slate-400'}`} />
              <h4 className="mt-3 text-sm font-semibold text-white">{item.title}</h4>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.desc}</p>
            </motion.div>
          );
        })}

        <div className="p-4 rounded-xl border border-purple-500/40 bg-gradient-to-br from-blue-950/60 to-purple-950/60 flex flex-col justify-center">
          <p className="text-xs font-medium text-purple-300">The LifeSync Solution</p>
          <p className="mt-1.5 text-sm font-semibold text-white">
            Unify notes, tasks, reminders, documents, and decisions inside one calm platform.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 03. Project Solution Scene
 * ==========================================================================*/
function SolutionScene() {
  const modules = [
    { name: 'Dashboard', desc: 'Daily overview & live progress', icon: LayoutDashboard },
    { name: 'My Notes', desc: 'Structured notes, tags & linking', icon: FileText },
    { name: 'My Tasks', desc: 'LifeTrack priorities & carry-forward', icon: CheckCircle2 },
    { name: 'Calendar & Reminders', desc: 'Scheduled alerts & monthly agenda', icon: CalendarClock },
    { name: 'My Documents', desc: 'ProofVault receipts & warranties', icon: FolderLock },
    { name: 'Decision Diary', desc: 'Expected vs. actual outcome logs', icon: BookOpen },
    { name: 'RecallFlow Search', desc: 'Cross-module information recovery', icon: Compass },
  ];

  return (
    <div className="p-6 sm:p-8 min-h-[430px] flex flex-col justify-center space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <p className="text-xs font-medium text-blue-400">Unified Architecture</p>
          <h3 className="mt-1 font-display text-2xl font-bold text-white">
            One Organized Personal Management Workspace
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <span className="w-7 h-7 rounded-lg bg-teal-700 text-white flex items-center justify-center font-display font-bold">
            LS
          </span>
          <span className="font-display font-semibold">LifeSync Notes</span>
        </div>
      </div>

      {/* Faithful miniature application frame */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-xl border border-slate-700 bg-slate-50 text-slate-900 overflow-hidden shadow-2xl"
      >
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-4 bg-white border-b md:border-b-0 md:border-r border-slate-200 p-4 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-500 px-2 pb-1">Application Modules</p>
            {modules.map((m, i) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.name}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium ${
                    i === 0 ? 'bg-teal-50 text-teal-800' : 'text-slate-700'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${i === 0 ? 'text-teal-700' : 'text-slate-400'}`} />
                  <span>{m.name}</span>
                </div>
              );
            })}
          </div>
          <div className="md:col-span-8 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Smart Personal Notes Management System</p>
                <h4 className="font-display text-lg font-bold text-slate-900">Centralized Workspace</h4>
              </div>
              <span className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium">
                + New Task
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {modules.slice(1, 5).map((m) => {
                const Icon = m.icon;
                return (
                  <div key={m.name} className="p-3 rounded-lg bg-white border border-slate-200">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-teal-700" />
                      <span className="text-xs font-semibold text-slate-900">{m.name}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">{m.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================================
 * 04. Application Dashboard Demonstration (with Zoom-In Spotlights)
 * ==========================================================================*/
type DashboardSpotlight = 'all' | 'nav' | 'kpis' | 'tasks' | 'actions';

function DashboardSpotlightScene({ progressRatio }: { progressRatio: number }) {
  const [manualZone, setManualZone] = useState<DashboardSpotlight | null>(null);

  const autoZone: DashboardSpotlight = useMemo(() => {
    if (progressRatio < 0.22) return 'nav';
    if (progressRatio < 0.5) return 'kpis';
    if (progressRatio < 0.78) return 'actions';
    return 'tasks';
  }, [progressRatio]);

  const activeZone = manualZone ?? autoZone;

  const zoneHints: Record<DashboardSpotlight, string> = {
    all: 'Complete Dashboard Overview',
    nav: 'Sidebar Navigation: Instant access to all 9 workspace modules',
    kpis: 'Summary Cards: Live counts for Notes, Tasks, Overdue items, Reminders & Productivity %',
    actions: 'Quick Actions: Create Notes, Tasks, Reminders, or Upload Documents in one click',
    tasks: 'Priority & Due Tasks: Check off completed items to update dashboard statistics live',
  };

  return (
    <div className="p-5 sm:p-6 min-h-[430px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-blue-300 font-medium">{zoneHints[activeZone]}</p>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
          {(
            [
              ['all', 'Full'],
              ['nav', 'Navigation'],
              ['kpis', 'Summary Cards'],
              ['actions', 'Quick Actions'],
              ['tasks', 'Task Queue'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setManualZone(id === manualZone ? null : id)}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                activeZone === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Faithful LifeSync Notes Dashboard Recreation */}
      <div className="rounded-xl border border-slate-700 bg-slate-50 text-slate-900 overflow-hidden">
        <div className="grid grid-cols-12">
          {/* Sidebar */}
          <motion.div
            animate={{
              scale: activeZone === 'nav' ? 1.03 : 1,
              opacity: activeZone === 'all' || activeZone === 'nav' ? 1 : 0.55,
            }}
            transition={{ duration: 0.25 }}
            className={`col-span-12 sm:col-span-3 bg-white border-b sm:border-b-0 sm:border-r border-slate-200 p-3 space-y-1 ${
              activeZone === 'nav' ? 'ring-2 ring-blue-500 relative z-10' : ''
            }`}
          >
            <div className="flex items-center gap-2 pb-2 mb-2 border-b border-slate-100">
              <span className="w-6 h-6 rounded bg-teal-700 text-white text-[10px] font-bold flex items-center justify-center">
                LS
              </span>
              <span className="text-xs font-display font-bold">LifeSync Notes</span>
            </div>
            {[
              'Dashboard',
              'My Notes',
              'My Tasks',
              'Calendar and Reminders',
              'My Documents',
              'Decision Diary',
              'RecallFlow Search',
              'Productivity Insights',
              'Settings',
            ].map((item, idx) => (
              <div
                key={item}
                className={`px-2 py-1 rounded text-[11px] truncate ${
                  idx === 0 ? 'bg-teal-50 text-teal-800 font-semibold' : 'text-slate-600'
                }`}
              >
                {item}
              </div>
            ))}
          </motion.div>

          {/* Main Dashboard Area */}
          <div className="col-span-12 sm:col-span-9 p-4 space-y-4">
            {/* Quick Actions Row */}
            <motion.div
              animate={{
                scale: activeZone === 'actions' ? 1.02 : 1,
                opacity: activeZone === 'all' || activeZone === 'actions' ? 1 : 0.6,
              }}
              className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-white border border-slate-200 ${
                activeZone === 'actions' ? 'ring-2 ring-blue-500 relative z-10' : ''
              }`}
            >
              <div>
                <p className="text-sm font-display font-bold text-slate-900">Welcome back</p>
                <p className="text-[11px] text-slate-500">Daily goal: 5 tasks · 67% completed today</p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="px-2.5 py-1 rounded border border-slate-300 bg-white font-medium">New Note</span>
                <span className="px-2.5 py-1 rounded border border-slate-300 bg-white font-medium">New Task</span>
                <span className="px-2.5 py-1 rounded border border-slate-300 bg-white font-medium">New Reminder</span>
                <span className="px-2.5 py-1 rounded bg-teal-700 text-white font-medium">Upload Document</span>
              </div>
            </motion.div>

            {/* KPI Cards */}
            <motion.div
              animate={{
                scale: activeZone === 'kpis' ? 1.02 : 1,
                opacity: activeZone === 'all' || activeZone === 'kpis' ? 1 : 0.6,
              }}
              className={`grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-1 rounded-lg ${
                activeZone === 'kpis' ? 'ring-2 ring-blue-500 bg-blue-50/40 relative z-10' : ''
              }`}
            >
              {[
                { label: 'Total Notes', value: '4', sub: '2 pinned' },
                { label: "Today's Tasks", value: '3', sub: '2 completed' },
                { label: 'Overdue Tasks', value: '1', sub: 'Needs attention', danger: true },
                { label: 'Daily Productivity', value: '67%', sub: 'Today progress', accent: true },
              ].map((card) => (
                <div key={card.label} className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <p className="text-[10px] text-slate-500">{card.label}</p>
                  <p
                    className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                      card.danger ? 'text-red-600' : card.accent ? 'text-teal-700' : 'text-slate-900'
                    }`}
                  >
                    {card.value}
                  </p>
                  <p className="text-[10px] text-slate-400">{card.sub}</p>
                </div>
              ))}
            </motion.div>

            {/* Priority Tasks & Recent Notes */}
            <motion.div
              animate={{
                scale: activeZone === 'tasks' ? 1.02 : 1,
                opacity: activeZone === 'all' || activeZone === 'tasks' ? 1 : 0.6,
              }}
              className={`grid grid-cols-1 md:grid-cols-2 gap-3 p-1 rounded-lg ${
                activeZone === 'tasks' ? 'ring-2 ring-blue-500 bg-blue-50/40 relative z-10' : ''
              }`}
            >
              <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                <p className="text-xs font-semibold text-slate-900">Priority &amp; Due Tasks</p>
                <div className="text-[11px] text-slate-700 space-y-1.5">
                  <p className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded border border-slate-300 inline-block" />
                    <span>Submit internship project report</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 rounded border border-slate-300 inline-block" />
                    <span>Pay monthly fiber internet invoice</span>
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                <p className="text-xs font-semibold text-slate-900">Recent Notes</p>
                <div className="text-[11px] text-slate-600 space-y-1.5">
                  <p className="font-medium text-slate-800 truncate">Summer Internship Details</p>
                  <p className="font-medium text-slate-800 truncate">Capstone Architecture Notes</p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 05. Create New Note Demonstration
 * ==========================================================================*/
function CreateNoteDemoScene({ progressRatio }: { progressRatio: number }) {
  const [title, setTitle] = useState('Internship Project Report Plan');
  const [category, setCategory] = useState('Career');
  const [tags, setTags] = useState('internship, deadline, report');
  const [content, setContent] = useState(
    'Prepare final architecture slides and submit the project report on December 10.'
  );
  const [savedNotes, setSavedNotes] = useState<Array<{ title: string; category: string; tags: string }>>([
    { title: 'Weekly Reading Digest', category: 'Learning', tags: 'reading, research' },
  ]);
  const [justSaved, setJustSaved] = useState(false);

  const activeStep = useMemo(() => {
    if (progressRatio < 0.2) return 1;
    if (progressRatio < 0.45) return 2;
    if (progressRatio < 0.7) return 3;
    if (progressRatio < 0.88) return 4;
    return 5;
  }, [progressRatio]);

  useEffect(() => {
    if (activeStep >= 5 && !savedNotes.some((n) => n.title === title)) {
      setSavedNotes((prev) => [{ title, category, tags }, ...prev]);
      setJustSaved(true);
    }
  }, [activeStep]);

  const handleSaveDemoNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSavedNotes((prev) => [{ title: title.trim(), category, tags }, ...prev.filter((n) => n.title !== title.trim())]);
    setJustSaved(true);
  };

  return (
    <div className="p-5 sm:p-6 min-h-[430px] space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[
          '1. Open Create Note',
          '2. Enter Title',
          '3. Add Content',
          '4. Select Category & Tags',
          '5. Save & View',
        ].map((stepLabel, idx) => (
          <span
            key={stepLabel}
            className={`px-2.5 py-1 rounded-md font-medium ${
              activeStep === idx + 1
                ? 'bg-blue-600 text-white'
                : activeStep > idx + 1
                  ? 'bg-slate-800 text-teal-300'
                  : 'bg-slate-900 text-slate-400'
            }`}
          >
            {stepLabel}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleSaveDemoNote}
          className="lg:col-span-7 rounded-xl border border-slate-200 bg-white text-slate-900 p-5 space-y-3"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="font-display text-sm font-semibold">Create Note</span>
            <span className="text-[11px] text-slate-500">Interactive Demo Form</span>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setJustSaved(false);
              }}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="Career">Career</option>
                <option value="Projects">Projects</option>
                <option value="Personal">Personal</option>
                <option value="Learning">Learning</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Tags</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Note Content</label>
            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            {justSaved ? (
              <span className="text-xs font-medium text-teal-700 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Saved to Notes list
              </span>
            ) : (
              <span className="text-[11px] text-slate-500">Edit fields or click Create Note</span>
            )}
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
            >
              Create Note
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white text-slate-900 p-4 space-y-3">
          <p className="text-xs font-semibold text-slate-900 pb-2 border-b border-slate-100">
            Active Notes ({savedNotes.length})
          </p>
          <ul className="divide-y divide-slate-100">
            {savedNotes.map((n, i) => (
              <motion.li
                key={n.title + i}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                className="py-2.5"
              >
                <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {n.category} · {n.tags}
                </p>
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 06. Notes Management Demonstration (View, Edit, Delete, Search, Filter)
 * ==========================================================================*/
interface SampleNote {
  id: string;
  title: string;
  content: string;
  category: string;
  isPinned: boolean;
  isFavorite: boolean;
}

const INITIAL_DEMO_NOTES: SampleNote[] = [
  {
    id: 'n1',
    title: 'Summer Software Engineering Internship Details',
    content: 'Hybrid onboarding schedule, advisor email, and December 10 academic report deadline.',
    category: 'Career',
    isPinned: true,
    isFavorite: true,
  },
  {
    id: 'n2',
    title: 'Capstone Architecture Notes',
    content: 'React SPA frontend with Express REST routes and SQLite local persistence.',
    category: 'Projects',
    isPinned: true,
    isFavorite: false,
  },
  {
    id: 'n3',
    title: 'UI/UX Design Study Checklist',
    content: 'Contrast ratios, tabular numbers, responsive sidebar drawer, and typography scale.',
    category: 'Learning',
    isPinned: false,
    isFavorite: false,
  },
];

function ManageNotesDemoScene() {
  const [notes, setNotes] = useState<SampleNote[]>(INITIAL_DEMO_NOTES);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'pinned' | 'favorites'>('all');
  const [selectedId, setSelectedId] = useState('n1');
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (filterTab === 'pinned' && !n.isPinned) return false;
      if (filterTab === 'favorites' && !n.isFavorite) return false;
      if (!q) return true;
      return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
    });
  }, [notes, search, filterTab]);

  const activeNote = visible.find((n) => n.id === selectedId) || visible[0] || null;

  return (
    <div className="p-5 sm:p-6 min-h-[430px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          {(['all', 'pinned', 'favorites'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterTab(tab)}
              className={`px-3 py-1 rounded text-xs font-medium capitalize ${
                filterTab === tab ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab === 'all' ? 'All Notes' : tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-700 bg-slate-900 text-white"
            />
          </div>
          {notes.length < INITIAL_DEMO_NOTES.length && (
            <button
              type="button"
              onClick={() => setNotes(INITIAL_DEMO_NOTES)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 rounded-xl border border-slate-200 bg-white text-slate-900 overflow-hidden p-4">
        <div className="md:col-span-5 divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {visible.length === 0 ? (
            <p className="p-4 text-xs text-slate-500 text-center">No matching notes</p>
          ) : (
            visible.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  setSelectedId(n.id);
                  setEditing(false);
                }}
                className={`w-full text-left p-3 block ${
                  activeNote?.id === n.id ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{n.title}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    {n.isPinned && <Pin className="w-3 h-3 text-teal-700" />}
                    {n.isFavorite && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                  </div>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">{n.category} · {n.content}</p>
              </button>
            ))
          )}
        </div>

        <div className="md:col-span-7 p-4 border border-slate-200 rounded-lg">
          {activeNote ? (
            editing ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300"
                />
                <textarea
                  rows={4}
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-3 py-1 rounded border border-slate-300 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotes((prev) =>
                        prev.map((item) =>
                          item.id === activeNote.id
                            ? { ...item, title: draftTitle || item.title, content: draftContent }
                            : item
                        )
                      );
                      setEditing(false);
                    }}
                    className="px-3 py-1 rounded bg-teal-700 text-white text-xs font-medium"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900">{activeNote.title}</h4>
                    <p className="text-[11px] text-slate-500">{activeNote.category}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Toggle Pin"
                      onClick={() =>
                        setNotes((prev) =>
                          prev.map((item) =>
                            item.id === activeNote.id ? { ...item, isPinned: !item.isPinned } : item
                          )
                        )
                      }
                      className={`p-1.5 rounded border text-xs ${
                        activeNote.isPinned ? 'border-teal-600 text-teal-700 bg-teal-50' : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Toggle Favorite"
                      onClick={() =>
                        setNotes((prev) =>
                          prev.map((item) =>
                            item.id === activeNote.id ? { ...item, isFavorite: !item.isFavorite } : item
                          )
                        )
                      }
                      className={`p-1.5 rounded border text-xs ${
                        activeNote.isFavorite ? 'border-amber-500 text-amber-600 bg-amber-50' : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftTitle(activeNote.title);
                        setDraftContent(activeNote.content);
                        setEditing(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs font-medium"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      title="Delete Note"
                      onClick={() => setNotes((prev) => prev.filter((item) => item.id !== activeNote.id))}
                      className="p-1.5 rounded border border-slate-200 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{activeNote.content}</p>
              </div>
            )
          ) : (
            <p className="text-xs text-slate-500 text-center py-8">Select a note to view, edit, or delete.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 07. Daily Activities / Planning Demonstration ("Today's Plan")
 * ==========================================================================*/
function DailyPlanningDemoScene() {
  const [items, setItems] = useState([
    { id: 't1', title: 'Complete college assignment', category: 'Education', priority: 'high', done: true },
    { id: 't2', title: 'Practice English communication', category: 'Learning', priority: 'medium', done: false },
    { id: 't3', title: 'Learn UI/UX design', category: 'Learning', priority: 'medium', done: false },
    { id: 't4', title: 'Work on project development', category: 'Projects', priority: 'high', done: false },
  ]);
  const [newTitle, setNewTitle] = useState('');

  const completedCount = items.filter((i) => i.done).length;
  const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setItems((prev) => [
      ...prev,
      { id: String(Date.now()), title: newTitle.trim(), category: 'General', priority: 'medium', done: false },
    ]);
    setNewTitle('');
  };

  return (
    <div className="p-5 sm:p-6 min-h-[430px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-blue-300 font-medium">Example Daily Plan in LifeTrack</p>
          <h3 className="font-display text-lg font-bold text-white">Today&apos;s Plan</h3>
        </div>
        <span className="text-xs font-mono tabular-nums text-teal-300">
          {completedCount}/{items.length} completed · {pct}%
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white text-slate-900 p-5 space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">Daily Task Completion Progress</span>
            <span className="font-mono tabular-nums font-semibold text-teal-700">{pct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-teal-700 transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) =>
                      prev.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x))
                    )
                  }
                  aria-label={`Toggle ${item.title}`}
                  className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                    item.done ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300 hover:border-teal-600'
                  }`}
                >
                  {item.done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                </button>
                <span
                  className={`text-sm font-medium truncate ${
                    item.done ? 'line-through text-slate-400' : 'text-slate-900'
                  }`}
                >
                  {item.title}
                </span>
              </div>
              <span className="text-xs text-slate-500 shrink-0">
                {item.category} · {item.priority}
              </span>
            </li>
          ))}
        </ul>

        <form onSubmit={handleAdd} className="flex gap-2 pt-2 border-t border-slate-100">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add another activity to Today's Plan..."
            className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 08. Dynamic Functionality & Local SQLite Persistence
 * ==========================================================================*/
function DynamicFunctionalityScene() {
  const [records, setRecords] = useState([
    { id: 1, type: 'Note', title: 'Internship Offer Notes', done: false },
    { id: 2, type: 'Task', title: 'Submit project report', done: true },
    { id: 3, type: 'Task', title: 'Review laptop warranty', done: false },
  ]);
  const [lastEvent, setLastEvent] = useState('Dashboard stats synced with local SQLite database');

  const taskTotal = records.filter((r) => r.type === 'Task').length;
  const taskDone = records.filter((r) => r.type === 'Task' && r.done).length;
  const noteTotal = records.filter((r) => r.type === 'Note').length;

  return (
    <div className="p-5 sm:p-6 min-h-[430px] space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white text-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold">Live Interactive Mutations</h3>
            <button
              type="button"
              onClick={() => {
                const nextId = Date.now();
                setRecords((prev) => [...prev, { id: nextId, type: 'Task', title: `New task #${prev.length + 1}`, done: false }]);
                setLastEvent('POST /api/tasks -> Saved to data/lifesync.db & updated KPIs');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Task</span>
            </button>
          </div>

          <ul className="divide-y divide-slate-100">
            {records.map((r) => (
              <li key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5">
                  {r.type === 'Task' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRecords((prev) =>
                          prev.map((item) => (item.id === r.id ? { ...item, done: !item.done } : item))
                        );
                        setLastEvent(`PATCH /api/tasks -> Toggled "${r.title}" status`);
                      }}
                      className={`w-4 h-4 rounded border flex items-center justify-center ${
                        r.done ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300'
                      }`}
                    >
                      {r.done && <Check className="w-3 h-3" />}
                    </button>
                  ) : (
                    <FileText className="w-4 h-4 text-teal-700" />
                  )}
                  <span className={r.done ? 'line-through text-slate-400 font-medium' : 'font-medium text-slate-900'}>
                    {r.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRecords((prev) => prev.filter((item) => item.id !== r.id));
                    setLastEvent(`DELETE -> Removed "${r.title}" and updated statistics`);
                  }}
                  className="text-red-600 p-1 hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-5 space-y-3">
            <p className="text-xs font-medium text-blue-400">Auto-Updated Dashboard Metrics</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <p className="text-[10px] text-slate-400">Notes</p>
                <p className="font-mono text-lg font-semibold text-white tabular-nums">{noteTotal}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <p className="text-[10px] text-slate-400">Tasks</p>
                <p className="font-mono text-lg font-semibold text-white tabular-nums">{taskTotal}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <p className="text-[10px] text-slate-400">Done</p>
                <p className="font-mono text-lg font-semibold text-teal-400 tabular-nums">{taskDone}</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-900 p-5 space-y-2">
            <p className="text-xs font-medium text-purple-300">Verified Persistence Architecture</p>
            <p className="text-xs text-slate-300 leading-relaxed">
              Records persist locally in the Express server&apos;s SQLite database (<code className="text-blue-300">data/lifesync.db</code>) and local disk file vault (<code className="text-blue-300">uploads/</code>), strictly isolated per authenticated user.
            </p>
            <p className="text-[11px] font-mono text-teal-300 pt-1">{lastEvent}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 09. User-Friendly Interface & Connected Screens
 * ==========================================================================*/
function UserFriendlyUxScene() {
  const [screen, setScreen] = useState<'reminders' | 'proofvault' | 'decisions' | 'recall'>('proofvault');
  const [darkPreview, setDarkPreview] = useState(false);

  return (
    <div className="p-5 sm:p-6 min-h-[430px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          {(
            [
              ['reminders', 'Calendar & Reminders'],
              ['proofvault', 'ProofVault Documents'],
              ['decisions', 'Decision Diary'],
              ['recall', 'RecallFlow Search'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScreen(id)}
              className={`px-3 py-1 rounded text-xs font-medium ${
                screen === id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setDarkPreview((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-200"
        >
          {darkPreview ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-blue-300" />}
          <span>{darkPreview ? 'Light Preview' : 'Dark Preview'}</span>
        </button>
      </div>

      <motion.div
        key={screen + String(darkPreview)}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className={`rounded-xl border p-6 min-h-[290px] ${
          darkPreview
            ? 'bg-slate-950 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {screen === 'reminders' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-base font-bold">Calendar and Reminders</h4>
              <span className="text-xs text-teal-600 font-medium">Browser Notification API Supported</span>
            </div>
            <p className="text-xs opacity-75">
              Combines a monthly schedule grid with reminders for tasks, meetings, notes, and warranty expirations.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-current/15">
                <p className="font-semibold">Laptop Warranty Renewal Check</p>
                <p className="opacity-70 mt-1 font-mono">Document alert · Confirmed delivery tracking</p>
              </div>
              <div className="p-3 rounded-lg border border-current/15">
                <p className="font-semibold">Internship Advisor Sync</p>
                <p className="opacity-70 mt-1 font-mono">Meeting · Scheduled in-app &amp; browser alert</p>
              </div>
            </div>
          </div>
        )}

        {screen === 'proofvault' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-base font-bold">ProofVault — Document &amp; Expense Vault</h4>
              <span className="text-xs text-teal-600 font-medium">Warranty &amp; Screenshot Extraction</span>
            </div>
            <p className="text-xs opacity-75">
              Stores receipts, bills, certificates, and warranties with inline previews, service history, and expiration reminders.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-current/15">
                <p className="opacity-70">Tracked Purchases</p>
                <p className="font-mono text-lg font-semibold mt-1">$2,418.99</p>
              </div>
              <div className="p-3 rounded-lg border border-current/15">
                <p className="opacity-70">MacBook Pro Warranty</p>
                <p className="font-semibold mt-1 text-amber-600">Expires in 22 days</p>
              </div>
              <div className="p-3 rounded-lg border border-current/15">
                <p className="opacity-70">Screenshot Extraction</p>
                <p className="font-semibold mt-1">Review &amp; confirm before saving</p>
              </div>
            </div>
          </div>
        )}

        {screen === 'decisions' && (
          <div className="space-y-4">
            <h4 className="font-display text-base font-bold">Decision Diary</h4>
            <p className="text-xs opacity-75">
              Compare why important choices were made against alternatives, expected outcomes, actual results, and lessons learned.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg border border-current/15">
                <p className="font-semibold">Expected Outcome</p>
                <p className="mt-1 opacity-80">Deliver an interconnected personal knowledge workflow with measurable completion gains.</p>
              </div>
              <div className="p-3.5 rounded-lg border border-current/15">
                <p className="font-semibold text-teal-600">Actual Outcome &amp; Lessons</p>
                <p className="mt-1 opacity-80">Unified retrieval and warranty tracking cut lookup time significantly.</p>
              </div>
            </div>
          </div>
        )}

        {screen === 'recall' && (
          <div className="space-y-4">
            <h4 className="font-display text-base font-bold">RecallFlow — Information Recovery</h4>
            <p className="text-xs opacity-75">
              Searches across Notes, Tasks, Documents, Reminders, and Decisions strictly scoped to the signed-in user.
            </p>
            <div className="p-3.5 rounded-lg border border-current/15 text-xs space-y-2">
              <p className="font-medium">Query: &ldquo;When does my laptop warranty expire?&rdquo;</p>
              <p className="opacity-80">
                Retrieved Record: ProofVault · MacBook Pro 14-inch Laptop Warranty · AppleCare+ coverage tracking.
              </p>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/* ============================================================================
 * 10. Verified Technology Overview Scene
 * ==========================================================================*/
function TechOverviewScene() {
  const icons = [Code2, Layers, Sparkles, Cpu, Server, Database, Lock, ShieldCheck];
  return (
    <div className="p-6 sm:p-8 min-h-[430px] space-y-6">
      <div>
        <p className="text-xs font-medium text-blue-400">Verified From Project Source Code</p>
        <h3 className="mt-1 font-display text-2xl font-bold text-white">
          Modern Web Architecture &amp; Technology Stack
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {VERIFIED_TECH_STACK.map((tech, idx) => {
          const Icon = icons[idx % icons.length];
          return (
            <motion.div
              key={tech.name}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05, duration: 0.25 }}
              className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-blue-500/50 transition-colors"
            >
              <div className="flex items-center justify-between">
                <Icon className="w-5 h-5 text-blue-400" />
                <span className="text-[11px] text-purple-300">{tech.category}</span>
              </div>
              <h4 className="mt-3 font-display text-sm font-semibold text-white">{tech.name}</h4>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">{tech.role}</p>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 11. Final Application Walkthrough & Conclusion
 * ==========================================================================*/
const WALKTHROUGH_STEPS = [
  { label: '1. Open Dashboard', detail: 'View live notes, tasks, overdue alerts, and daily productivity percentage.' },
  { label: '2. Create a Note', detail: 'Enter title, category, tags, and content in the Note Editor.' },
  { label: '3. Save Information', detail: 'Persist the note via Express API into SQLite for reliable retrieval.' },
  { label: '4. View & Edit Notes', detail: 'Pin, favorite, update content, or detect actionable tasks.' },
  { label: '5. Plan & Track Tasks', detail: 'Check off daily activities and carry unfinished tasks forward.' },
  { label: '6. Search via RecallFlow', detail: 'Recover notes, warranties, and decisions in seconds.' },
];

function ConclusionWalkthroughScene({
  onLaunchApp,
  onRestartDemo,
}: {
  onLaunchApp: () => void;
  onRestartDemo: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);

  return (
    <div className="p-6 sm:p-8 min-h-[430px] flex flex-col justify-between space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Interactive Walkthrough Journey */}
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-medium text-blue-400">End-to-End User Journey</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {WALKTHROUGH_STEPS.map((st, idx) => (
              <button
                key={st.label}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`text-left p-3 rounded-xl border transition-colors ${
                  stepIdx === idx
                    ? 'bg-indigo-950/70 border-blue-400 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <p className="text-xs font-semibold">{st.label}</p>
                <p className="mt-1 text-[11px] text-slate-400">{st.detail}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Closing Card with Logo & CTA */}
        <div className="lg:col-span-5 rounded-xl border border-purple-500/40 bg-gradient-to-br from-slate-900 via-indigo-950/50 to-purple-950/50 p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-teal-700 text-white font-display font-bold text-lg flex items-center justify-center mx-auto">
            LS
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-white">LifeSync Notes</h3>
            <p className="text-xs text-slate-300 mt-1">Smart Personal Notes Management System</p>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Organize Your Thoughts. Manage Your Day. Simplify Your Life.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="button"
              onClick={onLaunchApp}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-xs font-medium"
            >
              <span>Open Live App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRestartDemo}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart Demo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
