export type DemoSectionId =
  | 'intro'
  | 'problem'
  | 'solution'
  | 'dashboard'
  | 'create-note'
  | 'manage-notes'
  | 'daily-planning'
  | 'dynamic'
  | 'ux-design'
  | 'tech'
  | 'conclusion';

export interface DemoSection {
  id: DemoSectionId;
  number: string;
  title: string;
  shortLabel: string;
  subtitleTag: string;
  narration: string;
  keywords: string[];
  estimatedDurationSec: number;
}

export const DEMO_SECTIONS: DemoSection[] = [
  {
    id: 'intro',
    number: '01',
    title: 'Welcome to LifeSync Notes',
    shortLabel: 'Intro',
    subtitleTag: 'Smart Personal Notes Management System',
    narration:
      'Welcome to LifeSync Notes, a smart personal notes management system designed to make everyday information management simple, organized, and efficient.',
    keywords: ['LifeSync Notes', 'smart personal notes management system', 'simple', 'organized', 'efficient'],
    estimatedDurationSec: 10,
  },
  {
    id: 'problem',
    number: '02',
    title: 'The Everyday Information Challenge',
    shortLabel: 'Problem',
    subtitleTag: 'Why Scattered Tools Slow Us Down',
    narration:
      'In our daily lives, we manage different types of information, including personal notes, daily activities, reminders, and important tasks. Managing everything in different places can become confusing and time-consuming. LifeSync Notes aims to simplify this process by bringing personal information management into one organized platform.',
    keywords: ['personal notes', 'daily activities', 'reminders', 'important tasks', 'one organized platform'],
    estimatedDurationSec: 19,
  },
  {
    id: 'solution',
    number: '03',
    title: 'A Centralized Workspace Solution',
    shortLabel: 'Solution',
    subtitleTag: 'Everything Connected in One Place',
    narration:
      'LifeSync Notes provides a centralized and user-friendly platform where users can create, organize, update, search, and manage their personal notes and daily activities efficiently.',
    keywords: ['centralized', 'user-friendly platform', 'create', 'organize', 'update', 'search', 'efficiently'],
    estimatedDurationSec: 12,
  },
  {
    id: 'dashboard',
    number: '04',
    title: 'Application Dashboard Overview',
    shortLabel: 'Dashboard',
    subtitleTag: 'Live Metrics, Quick Actions & Activity',
    narration:
      "The dashboard provides a clear overview of the user's information. Users can quickly understand their activities and access the available features from one convenient location.",
    keywords: ['dashboard', 'clear overview', 'activities', 'available features', 'convenient location'],
    estimatedDurationSec: 11,
  },
  {
    id: 'create-note',
    number: '05',
    title: 'Creating a New Note',
    shortLabel: 'Create Note',
    subtitleTag: 'Structured Capture with Categories & Tags',
    narration:
      'Users can easily create a new note by entering a title and adding the required information. Once saved, the note becomes available in the application for future access and management.',
    keywords: ['create a new note', 'title', 'required information', 'saved', 'future access'],
    estimatedDurationSec: 12,
  },
  {
    id: 'manage-notes',
    number: '06',
    title: 'Smart Notes Management',
    shortLabel: 'Manage Notes',
    subtitleTag: 'View, Edit, Pin, Filter, Search & Delete',
    narration:
      'LifeSync Notes allows users to manage their information efficiently. Users can update existing notes, remove unnecessary information, and quickly find specific notes using the available management features.',
    keywords: ['update existing notes', 'remove unnecessary information', 'quickly find', 'management features'],
    estimatedDurationSec: 13,
  },
  {
    id: 'daily-planning',
    number: '07',
    title: 'Daily Activities & Planning',
    shortLabel: 'Daily Plan',
    subtitleTag: 'LifeTrack Task Planning & Completion',
    narration:
      'Users can organize their daily activities and keep track of their plans. This helps them manage their everyday responsibilities in a more structured way.',
    keywords: ['daily activities', 'keep track', 'plans', 'everyday responsibilities', 'structured way'],
    estimatedDurationSec: 10,
  },
  {
    id: 'dynamic',
    number: '08',
    title: 'Dynamic Functionality & Persistence',
    shortLabel: 'Dynamic Flow',
    subtitleTag: 'Real-Time UI Updates & Local SQLite Persistence',
    narration:
      'One of the important aspects of LifeSync Notes is its interactive functionality. Changes made by users are reflected in the interface, helping them manage their information more conveniently.',
    keywords: ['interactive functionality', 'Changes', 'reflected in the interface', 'conveniently'],
    estimatedDurationSec: 12,
  },
  {
    id: 'ux-design',
    number: '09',
    title: 'User-Friendly & Connected Interface',
    shortLabel: 'Interface',
    subtitleTag: 'Clean Layout, Responsive Sidebar & Connected Modules',
    narration:
      'The application is designed with simplicity and usability in mind. Its clean interface helps users access important features without unnecessary complexity.',
    keywords: ['simplicity', 'usability', 'clean interface', 'important features'],
    estimatedDurationSec: 10,
  },
  {
    id: 'tech',
    number: '10',
    title: 'Verified Technology Overview',
    shortLabel: 'Tech Stack',
    subtitleTag: 'Confirmed Architecture & Libraries',
    narration:
      'LifeSync Notes is developed using modern web technologies to provide an interactive and accessible user experience.',
    keywords: ['modern web technologies', 'interactive', 'accessible user experience'],
    estimatedDurationSec: 8,
  },
  {
    id: 'conclusion',
    number: '11',
    title: 'End-to-End Walkthrough & Conclusion',
    shortLabel: 'Conclusion',
    subtitleTag: 'Complete Workflow Summary',
    narration:
      'To conclude, LifeSync Notes is designed to make personal information management easier, more organized, and more efficient. By bringing notes and daily activities together in one place, it helps users manage their everyday information with greater convenience. Thank you for watching this demonstration.',
    keywords: ['LifeSync Notes', 'easier', 'more organized', 'more efficient', 'Thank you for watching'],
    estimatedDurationSec: 18,
  },
];

export const VERIFIED_TECH_STACK = [
  {
    name: 'React 19',
    role: 'Component-driven SPA interface & interactive state management',
    category: 'Frontend',
  },
  {
    name: 'TypeScript',
    role: 'End-to-end type safety across client components and Express APIs',
    category: 'Language',
  },
  {
    name: 'Tailwind CSS v4',
    role: 'Responsive layout, light/dark themes, and clean SaaS visual system',
    category: 'Styling',
  },
  {
    name: 'Vite 8 & Motion',
    role: 'Fast module bundling and smooth UI transitions',
    category: 'Build & Motion',
  },
  {
    name: 'Express & Node.js',
    role: 'RESTful backend routes, session middleware, and file upload handling',
    category: 'Backend',
  },
  {
    name: 'SQLite (better-sqlite3)',
    role: 'Persistent local database storage scoped per authenticated user',
    category: 'Persistence',
  },
  {
    name: 'Multer & Node Crypto',
    role: 'Local ProofVault file uploads and salted scrypt password hashing',
    category: 'Security & Files',
  },
  {
    name: 'Google GenAI SDK',
    role: 'Server-side Smart Action Detection, Screenshot Extraction, and RecallFlow',
    category: 'Optional AI',
  },
];
