export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  timezone: string;
  theme: ThemeMode;
  dailyTaskGoal: number;
  isDemo: boolean;
  createdAt: string;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  isPinned: boolean;
  isFavorite: boolean;
  isArchived: boolean;
  linkedTaskIds: string[];
  linkedDocumentIds: string[];
  linkedDecisionIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'overdue';
export type RecurrencePattern = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TaskPriority;
  category: string;
  status: TaskStatus;
  postponeCount: number;
  recurrence: RecurrencePattern;
  reminderAt: string | null;
  completedAt: string | null;
  linkedNoteId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ReminderSourceType = 'task' | 'note' | 'meeting' | 'document' | 'recurring' | 'custom';
export type ReminderStatus = 'scheduled' | 'dismissed' | 'completed';
export type ReminderDeliveryStatus = 'pending' | 'delivered_in_app' | 'delivered_browser' | 'permission_denied';

export interface Reminder {
  id: string;
  userId: string;
  title: string;
  notes: string;
  sourceType: ReminderSourceType;
  sourceId: string | null;
  remindAt: string;
  recurrence: RecurrencePattern;
  status: ReminderStatus;
  deliveryStatus: ReminderDeliveryStatus;
  deliveredAt: string | null;
  createdAt: string;
}

export type DocumentCategory =
  | 'Bill'
  | 'Receipt'
  | 'Certificate'
  | 'Warranty'
  | 'Purchase Record'
  | 'Personal Document'
  | 'Screenshot';

export interface ServiceHistoryEntry {
  id: string;
  date: string;
  description: string;
  cost: number;
  provider: string;
}

export interface VaultDocument {
  id: string;
  userId: string;
  name: string;
  category: DocumentCategory;
  purchaseDate: string | null;
  amount: number | null;
  currency: string;
  warrantyExpiry: string | null;
  notes: string;
  originalFilename: string | null;
  mimeType: string | null;
  fileSize: number | null;
  hasFile: boolean;
  extractedText: string;
  serviceHistory: ServiceHistoryEntry[];
  uploadDate: string;
  updatedAt: string;
}

export interface Decision {
  id: string;
  userId: string;
  title: string;
  description: string;
  reason: string;
  alternatives: string[];
  expectedOutcome: string;
  decisionDate: string;
  reviewDate: string | null;
  actualOutcome: string;
  lessonsLearned: string;
  status: 'pending_review' | 'reviewed';
  linkedNoteId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Habit {
  id: string;
  userId: string;
  title: string;
  category: string;
  targetFrequency: 'daily' | 'weekly';
  completions: string[];
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  userId: string;
  entityType: 'note' | 'task' | 'reminder' | 'document' | 'decision' | 'habit';
  entityId: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface ActionSuggestion {
  id: string;
  type: 'task' | 'reminder';
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TaskPriority;
  remindAt: string | null;
  sourceSentence: string;
}

export interface SmartDetectionResult {
  engine: 'gemini' | 'manual_fallback';
  note?: string;
  suggestions: ActionSuggestion[];
}

export interface ScreenshotExtractionResult {
  engine: 'gemini' | 'manual_fallback';
  rawText: string;
  suggestedTitle: string;
  category: DocumentCategory;
  dates: string[];
  deadlines: string[];
  names: string[];
  amount: number | null;
  suggestedTasks: Array<{
    title: string;
    dueDate: string | null;
    priority: TaskPriority;
  }>;
  warning?: string;
}

export interface RecallMatch {
  entityType: 'note' | 'task' | 'document' | 'decision' | 'reminder';
  id: string;
  title: string;
  snippet: string;
  meta: string;
  score: number;
}

export interface RecallResponse {
  query: string;
  engine: 'gemini_grounded' | 'keyword_only';
  aiAnswer: string | null;
  aiNotice: string | null;
  matches: RecallMatch[];
}

export interface SystemCapabilities {
  storageMode: 'local_sqlite';
  firebaseConfigured: boolean;
  geminiConfigured: boolean;
  backgroundPushConfigured: boolean;
}

export type AppPage =
  | 'dashboard'
  | 'notes'
  | 'tasks'
  | 'calendar'
  | 'documents'
  | 'decisions'
  | 'recall'
  | 'insights'
  | 'settings';
