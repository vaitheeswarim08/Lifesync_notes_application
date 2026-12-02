import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { db, logActivity, safeJsonParse, UPLOADS_DIR } from './server/db.ts';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  hashPassword,
  mapUserRow,
  requireAuth,
  setSessionCookie,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { ensureDemoUser, seedDemoDataForUser } from './server/demoSeed.ts';
import {
  detectSmartActions,
  extractScreenshotInfo,
  isGeminiConfigured,
  runRecallFlow,
} from './server/ai.ts';
import type {
  Decision,
  DocumentCategory,
  Habit,
  Note,
  RecurrencePattern,
  Reminder,
  ReminderSourceType,
  ServiceHistoryEntry,
  Task,
  TaskPriority,
  TaskStatus,
  VaultDocument,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

// File upload setup for ProofVault (disk) and Screenshot AI extraction (memory)
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
]);

const diskStorage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?.id || 'anonymous';
    const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
    const userDir = path.join(UPLOADS_DIR, safeUserId);
    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }
    cb(null, userDir);
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const uploadDisk = multer({
  storage: diskStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed: PNG, JPG, WEBP, PDF, TXT.'));
    }
  },
});

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type for extraction. Allowed: PNG, JPG, WEBP, PDF, TXT.'));
    }
  },
});

function computeTaskEffectiveStatus(row: Record<string, unknown>): TaskStatus {
  const status = String(row.status) as TaskStatus;
  if (status === 'completed') return 'completed';
  const dueDate = row.due_date ? String(row.due_date) : null;
  if (!dueDate) return status === 'in_progress' ? 'in_progress' : 'pending';

  const dueTime = row.due_time ? String(row.due_time) : '23:59';
  const dueIso = `${dueDate}T${dueTime}:00`;
  const dueMs = new Date(dueIso).getTime();
  if (!Number.isNaN(dueMs) && dueMs < Date.now()) {
    return 'overdue';
  }
  return status === 'in_progress' ? 'in_progress' : 'pending';
}

function mapNoteRow(row: Record<string, unknown>): Note {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    content: String(row.content || ''),
    category: String(row.category || 'Personal'),
    tags: safeJsonParse<string[]>(String(row.tags || '[]'), []),
    isPinned: Boolean(row.is_pinned),
    isFavorite: Boolean(row.is_favorite),
    isArchived: Boolean(row.is_archived),
    linkedTaskIds: safeJsonParse<string[]>(String(row.linked_task_ids || '[]'), []),
    linkedDocumentIds: safeJsonParse<string[]>(String(row.linked_document_ids || '[]'), []),
    linkedDecisionIds: safeJsonParse<string[]>(String(row.linked_decision_ids || '[]'), []),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTaskRow(row: Record<string, unknown>): Task {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    description: String(row.description || ''),
    dueDate: row.due_date ? String(row.due_date) : null,
    dueTime: row.due_time ? String(row.due_time) : null,
    priority: (String(row.priority || 'medium') as TaskPriority),
    category: String(row.category || 'General'),
    status: computeTaskEffectiveStatus(row),
    postponeCount: Number(row.postpone_count || 0),
    recurrence: (String(row.recurrence || 'none') as RecurrencePattern),
    reminderAt: row.reminder_at ? String(row.reminder_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    linkedNoteId: row.linked_note_id ? String(row.linked_note_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapReminderRow(row: Record<string, unknown>): Reminder {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    notes: String(row.notes || ''),
    sourceType: String(row.source_type || 'custom') as ReminderSourceType,
    sourceId: row.source_id ? String(row.source_id) : null,
    remindAt: String(row.remind_at),
    recurrence: String(row.recurrence || 'none') as RecurrencePattern,
    status: String(row.status || 'scheduled') as Reminder['status'],
    deliveryStatus: String(row.delivery_status || 'pending') as Reminder['deliveryStatus'],
    deliveredAt: row.delivered_at ? String(row.delivered_at) : null,
    createdAt: String(row.created_at),
  };
}

function mapDocumentRow(row: Record<string, unknown>): VaultDocument {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    category: String(row.category || 'Personal Document') as DocumentCategory,
    purchaseDate: row.purchase_date ? String(row.purchase_date) : null,
    amount: row.amount !== null && row.amount !== undefined ? Number(row.amount) : null,
    currency: String(row.currency || 'USD'),
    warrantyExpiry: row.warranty_expiry ? String(row.warranty_expiry) : null,
    notes: String(row.notes || ''),
    originalFilename: row.original_filename ? String(row.original_filename) : null,
    mimeType: row.mime_type ? String(row.mime_type) : null,
    fileSize: row.file_size !== null && row.file_size !== undefined ? Number(row.file_size) : null,
    hasFile: Boolean(row.file_path),
    extractedText: String(row.extracted_text || ''),
    serviceHistory: safeJsonParse<ServiceHistoryEntry[]>(String(row.service_history || '[]'), []),
    uploadDate: String(row.upload_date),
    updatedAt: String(row.updated_at),
  };
}

function mapDecisionRow(row: Record<string, unknown>): Decision {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    description: String(row.description || ''),
    reason: String(row.reason || ''),
    alternatives: safeJsonParse<string[]>(String(row.alternatives || '[]'), []),
    expectedOutcome: String(row.expected_outcome || ''),
    decisionDate: String(row.decision_date),
    reviewDate: row.review_date ? String(row.review_date) : null,
    actualOutcome: String(row.actual_outcome || ''),
    lessonsLearned: String(row.lessons_learned || ''),
    status: row.status === 'reviewed' ? 'reviewed' : 'pending_review',
    linkedNoteId: row.linked_note_id ? String(row.linked_note_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapHabitRow(row: Record<string, unknown>): Habit {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    category: String(row.category || 'Wellness'),
    targetFrequency: row.target_frequency === 'weekly' ? 'weekly' : 'daily',
    completions: safeJsonParse<string[]>(String(row.completions || '[]'), []),
    createdAt: String(row.created_at),
  };
}

function nextOccurrenceDate(baseDate: string | null, recurrence: RecurrencePattern): string {
  const d = baseDate ? new Date(`${baseDate}T00:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  if (recurrence === 'daily') d.setDate(d.getDate() + 1);
  if (recurrence === 'weekly') d.setDate(d.getDate() + 7);
  if (recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}

// ============================================================================
// Health & Capabilities
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/capabilities', (_req, res) => {
  res.json({
    storageMode: 'local_sqlite',
    firebaseConfigured: false,
    geminiConfigured: isGeminiConfigured(),
    backgroundPushConfigured: false,
  });
});

// ============================================================================
// Authentication & Account Routes
// ============================================================================
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, timezone } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (cleanName.length < 2 || cleanName.length > 80) {
    res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 120) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (cleanPassword.length < 6 || cleanPassword.length > 128) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const pwHash = hashPassword(cleanPassword);
  const cleanTz = typeof timezone === 'string' && timezone.trim() ? timezone.trim().slice(0, 60) : 'UTC';

  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, timezone, theme, daily_task_goal, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, 'light', 5, 0, ?)`
  ).run(userId, cleanName, cleanEmail, pwHash, cleanTz, now);

  const userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as Record<string, unknown>;
  const { token } = createSession(userId);
  setSessionCookie(req, res, token);

  res.status(201).json({ user: mapUserRow(userRow), token });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  const userRow = db.prepare(`SELECT * FROM users WHERE email = ?`).get(cleanEmail) as
    | Record<string, unknown>
    | undefined;

  if (!userRow || !verifyPassword(cleanPassword, String(userRow.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const { token } = createSession(String(userRow.id));
  setSessionCookie(req, res, token);
  res.json({ user: mapUserRow(userRow), token });
});

app.post('/api/auth/demo', (req, res) => {
  const demoUserId = ensureDemoUser();
  const userRow = db.prepare(`SELECT * FROM users WHERE id = ?`).get(demoUserId) as Record<string, unknown>;
  const { token } = createSession(demoUserId);
  setSessionCookie(req, res, token);
  res.json({ user: mapUserRow(userRow), token });
});

app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.sessionTokenHash) {
    deleteSession(req.sessionTokenHash);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const { name, timezone, theme, dailyTaskGoal } = req.body ?? {};
  const cleanName = typeof name === 'string' && name.trim().length >= 2 ? name.trim().slice(0, 80) : user.name;
  const cleanTz = typeof timezone === 'string' && timezone.trim() ? timezone.trim().slice(0, 60) : user.timezone;
  const cleanTheme = theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : user.theme;
  const cleanGoal =
    typeof dailyTaskGoal === 'number' && dailyTaskGoal >= 1 && dailyTaskGoal <= 50
      ? Math.round(dailyTaskGoal)
      : user.dailyTaskGoal;

  db.prepare(`UPDATE users SET name = ?, timezone = ?, theme = ?, daily_task_goal = ? WHERE id = ?`).run(
    cleanName,
    cleanTz,
    cleanTheme,
    cleanGoal,
    user.id
  );
  const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(user.id) as Record<string, unknown>;
  res.json({ user: mapUserRow(updated) });
});

app.post('/api/auth/password', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  if (user.isDemo) {
    res.status(400).json({ error: 'Demo account password cannot be changed.' });
    return;
  }
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const row = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(user.id) as { password_hash: string };
  if (!verifyPassword(currentPassword, row.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hashPassword(newPassword), user.id);
  res.json({ ok: true });
});

app.post('/api/auth/demo-reset', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  if (!user.isDemo) {
    res.status(403).json({ error: 'Only available in Demo Mode.' });
    return;
  }
  seedDemoDataForUser(user.id);
  res.json({ ok: true });
});

app.get('/api/export', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const notes = db.prepare(`SELECT * FROM notes WHERE user_id = ?`).all(uid).map((r) => mapNoteRow(r as Record<string, unknown>));
  const tasks = db.prepare(`SELECT * FROM tasks WHERE user_id = ?`).all(uid).map((r) => mapTaskRow(r as Record<string, unknown>));
  const reminders = db.prepare(`SELECT * FROM reminders WHERE user_id = ?`).all(uid).map((r) => mapReminderRow(r as Record<string, unknown>));
  const documents = db.prepare(`SELECT * FROM documents WHERE user_id = ?`).all(uid).map((r) => mapDocumentRow(r as Record<string, unknown>));
  const decisions = db.prepare(`SELECT * FROM decisions WHERE user_id = ?`).all(uid).map((r) => mapDecisionRow(r as Record<string, unknown>));
  const habits = db.prepare(`SELECT * FROM habits WHERE user_id = ?`).all(uid).map((r) => mapHabitRow(r as Record<string, unknown>));
  res.json({
    exportedAt: new Date().toISOString(),
    user: req.user,
    notes,
    tasks,
    reminders,
    documents,
    decisions,
    habits,
  });
});

// ============================================================================
// Notes CRUD
// ============================================================================
app.get('/api/notes', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM notes WHERE user_id = ? ORDER BY is_pinned DESC, updated_at DESC`)
    .all(req.user!.id) as Record<string, unknown>[];
  res.json({ notes: rows.map(mapNoteRow) });
});

app.post('/api/notes', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const { title, content, category, tags, isPinned, isFavorite, linkedTaskIds, linkedDocumentIds, linkedDecisionIds } =
    req.body ?? {};

  const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 160) : '';
  if (!cleanTitle) {
    res.status(400).json({ error: 'Note title is required.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanContent = typeof content === 'string' ? content.slice(0, 50000) : '';
  const cleanCategory = typeof category === 'string' && category.trim() ? category.trim().slice(0, 50) : 'Personal';
  const cleanTags = Array.isArray(tags) ? tags.map((t) => String(t).trim().slice(0, 30)).filter(Boolean).slice(0, 15) : [];

  db.prepare(
    `INSERT INTO notes (id, user_id, title, content, category, tags, is_pinned, is_favorite, is_archived, linked_task_ids, linked_document_ids, linked_decision_ids, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
  ).run(
    id,
    uid,
    cleanTitle,
    cleanContent,
    cleanCategory,
    JSON.stringify(cleanTags),
    isPinned ? 1 : 0,
    isFavorite ? 1 : 0,
    JSON.stringify(Array.isArray(linkedTaskIds) ? linkedTaskIds.map(String).slice(0, 30) : []),
    JSON.stringify(Array.isArray(linkedDocumentIds) ? linkedDocumentIds.map(String).slice(0, 30) : []),
    JSON.stringify(Array.isArray(linkedDecisionIds) ? linkedDecisionIds.map(String).slice(0, 30) : []),
    now,
    now
  );

  logActivity(uid, 'note', id, 'created', `Created note: ${cleanTitle}`);
  const row = db.prepare(`SELECT * FROM notes WHERE id = ? AND user_id = ?`).get(id, uid) as Record<string, unknown>;
  res.status(201).json({ note: mapNoteRow(row) });
});

app.patch('/api/notes/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const noteId = String(req.params.id);
  const existing = db.prepare(`SELECT * FROM notes WHERE id = ? AND user_id = ?`).get(noteId, uid) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }

  const current = mapNoteRow(existing);
  const body = req.body ?? {};
  const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 160) : current.title;
  const nextContent = typeof body.content === 'string' ? body.content.slice(0, 50000) : current.content;
  const nextCategory =
    typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 50) : current.category;
  const nextTags = Array.isArray(body.tags)
    ? body.tags.map((t: unknown) => String(t).trim().slice(0, 30)).filter(Boolean).slice(0, 15)
    : current.tags;
  const nextPinned = typeof body.isPinned === 'boolean' ? body.isPinned : current.isPinned;
  const nextFav = typeof body.isFavorite === 'boolean' ? body.isFavorite : current.isFavorite;
  const nextArch = typeof body.isArchived === 'boolean' ? body.isArchived : current.isArchived;
  const nextLinkedTasks = Array.isArray(body.linkedTaskIds)
    ? body.linkedTaskIds.map(String).slice(0, 30)
    : current.linkedTaskIds;
  const nextLinkedDocs = Array.isArray(body.linkedDocumentIds)
    ? body.linkedDocumentIds.map(String).slice(0, 30)
    : current.linkedDocumentIds;
  const nextLinkedDecs = Array.isArray(body.linkedDecisionIds)
    ? body.linkedDecisionIds.map(String).slice(0, 30)
    : current.linkedDecisionIds;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE notes
     SET title = ?, content = ?, category = ?, tags = ?, is_pinned = ?, is_favorite = ?, is_archived = ?,
         linked_task_ids = ?, linked_document_ids = ?, linked_decision_ids = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    nextTitle,
    nextContent,
    nextCategory,
    JSON.stringify(nextTags),
    nextPinned ? 1 : 0,
    nextFav ? 1 : 0,
    nextArch ? 1 : 0,
    JSON.stringify(nextLinkedTasks),
    JSON.stringify(nextLinkedDocs),
    JSON.stringify(nextLinkedDecs),
    now,
    noteId,
    uid
  );

  logActivity(uid, 'note', noteId, 'updated', `Updated note: ${nextTitle}`);
  const updated = db.prepare(`SELECT * FROM notes WHERE id = ? AND user_id = ?`).get(noteId, uid) as Record<string, unknown>;
  res.json({ note: mapNoteRow(updated) });
});

app.delete('/api/notes/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const noteId = String(req.params.id);
  const existing = db.prepare(`SELECT title FROM notes WHERE id = ? AND user_id = ?`).get(noteId, uid) as
    | { title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  db.prepare(`DELETE FROM notes WHERE id = ? AND user_id = ?`).run(noteId, uid);
  logActivity(uid, 'note', noteId, 'deleted', `Deleted note: ${existing.title}`);
  res.json({ ok: true });
});

// ============================================================================
// Tasks CRUD + Carry Forward + Recurrence
// ============================================================================
app.get('/api/tasks', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC`)
    .all(req.user!.id) as Record<string, unknown>[];
  res.json({ tasks: rows.map(mapTaskRow) });
});

app.post('/api/tasks', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const body = req.body ?? {};
  const cleanTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
  if (!cleanTitle) {
    res.status(400).json({ error: 'Task title is required.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const priority: TaskPriority =
    body.priority === 'low' || body.priority === 'medium' || body.priority === 'high' || body.priority === 'urgent'
      ? body.priority
      : 'medium';
  const recurrence: RecurrencePattern =
    body.recurrence === 'daily' || body.recurrence === 'weekly' || body.recurrence === 'monthly'
      ? body.recurrence
      : 'none';
  const status: TaskStatus = body.status === 'in_progress' || body.status === 'completed' ? body.status : 'pending';
  const dueDate = typeof body.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate) ? body.dueDate : null;
  const dueTime = typeof body.dueTime === 'string' && /^\d{2}:\d{2}$/.test(body.dueTime) ? body.dueTime : null;
  const reminderAt = typeof body.reminderAt === 'string' && body.reminderAt.trim() ? body.reminderAt.trim() : null;
  const linkedNoteId = typeof body.linkedNoteId === 'string' && body.linkedNoteId.trim() ? body.linkedNoteId.trim() : null;

  db.prepare(
    `INSERT INTO tasks (id, user_id, title, description, due_date, due_time, priority, category, status, postpone_count, recurrence, reminder_at, completed_at, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    uid,
    cleanTitle,
    typeof body.description === 'string' ? body.description.slice(0, 4000) : '',
    dueDate,
    dueTime,
    priority,
    typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 50) : 'General',
    status,
    recurrence,
    reminderAt,
    status === 'completed' ? now : null,
    linkedNoteId,
    now,
    now
  );

  // If reminderAt is provided, also create a linked reminder record automatically
  if (reminderAt) {
    db.prepare(
      `INSERT INTO reminders (id, user_id, title, notes, source_type, source_id, remind_at, recurrence, status, delivery_status, delivered_at, created_at)
       VALUES (?, ?, ?, ?, 'task', ?, ?, ?, 'scheduled', 'pending', NULL, ?)`
    ).run(
      crypto.randomUUID(),
      uid,
      cleanTitle,
      typeof body.description === 'string' ? body.description.slice(0, 300) : '',
      id,
      reminderAt,
      recurrence,
      now
    );
  }

  logActivity(uid, 'task', id, 'created', `Created task: ${cleanTitle}`);
  const row = db.prepare(`SELECT * FROM tasks WHERE id = ? AND user_id = ?`).get(id, uid) as Record<string, unknown>;
  res.status(201).json({ task: mapTaskRow(row) });
});

app.patch('/api/tasks/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const taskId = String(req.params.id);
  const existing = db.prepare(`SELECT * FROM tasks WHERE id = ? AND user_id = ?`).get(taskId, uid) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  const current = mapTaskRow(existing);
  const body = req.body ?? {};
  const now = new Date().toISOString();

  const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 160) : current.title;
  const nextDesc = typeof body.description === 'string' ? body.description.slice(0, 4000) : current.description;
  const nextDueDate =
    body.dueDate === null
      ? null
      : typeof body.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate)
        ? body.dueDate
        : current.dueDate;
  const nextDueTime =
    body.dueTime === null
      ? null
      : typeof body.dueTime === 'string' && /^\d{2}:\d{2}$/.test(body.dueTime)
        ? body.dueTime
        : current.dueTime;
  const nextPriority: TaskPriority =
    body.priority === 'low' || body.priority === 'medium' || body.priority === 'high' || body.priority === 'urgent'
      ? body.priority
      : current.priority;
  const nextCategory =
    typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 50) : current.category;
  const nextRecurrence: RecurrencePattern =
    body.recurrence === 'none' || body.recurrence === 'daily' || body.recurrence === 'weekly' || body.recurrence === 'monthly'
      ? body.recurrence
      : current.recurrence;
  const nextStatus: TaskStatus =
    body.status === 'pending' || body.status === 'in_progress' || body.status === 'completed' || body.status === 'overdue'
      ? body.status
      : current.status;
  const nextReminderAt =
    body.reminderAt === null
      ? null
      : typeof body.reminderAt === 'string' && body.reminderAt.trim()
        ? body.reminderAt.trim()
        : current.reminderAt;

  let nextPostponeCount = current.postponeCount;
  if (body.rescheduled === true || (nextDueDate && current.dueDate && nextDueDate > current.dueDate && nextStatus !== 'completed')) {
    nextPostponeCount += 1;
  }

  const completedAt =
    nextStatus === 'completed'
      ? current.completedAt || now
      : null;

  db.prepare(
    `UPDATE tasks
     SET title = ?, description = ?, due_date = ?, due_time = ?, priority = ?, category = ?, status = ?,
         postpone_count = ?, recurrence = ?, reminder_at = ?, completed_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    nextTitle,
    nextDesc,
    nextDueDate,
    nextDueTime,
    nextPriority,
    nextCategory,
    nextStatus,
    nextPostponeCount,
    nextRecurrence,
    nextReminderAt,
    completedAt,
    now,
    taskId,
    uid
  );

  let spawnedTask: Task | null = null;
  if (current.status !== 'completed' && nextStatus === 'completed') {
    logActivity(uid, 'task', taskId, 'completed', `Completed task: ${nextTitle}`);
    if (nextRecurrence !== 'none') {
      const nextId = crypto.randomUUID();
      const nextDate = nextOccurrenceDate(nextDueDate, nextRecurrence);
      db.prepare(
        `INSERT INTO tasks (id, user_id, title, description, due_date, due_time, priority, category, status, postpone_count, recurrence, reminder_at, completed_at, linked_note_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, NULL, NULL, ?, ?, ?)`
      ).run(
        nextId,
        uid,
        nextTitle,
        nextDesc,
        nextDate,
        nextDueTime,
        nextPriority,
        nextCategory,
        nextRecurrence,
        current.linkedNoteId,
        now,
        now
      );
      const spawnedRow = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(nextId) as Record<string, unknown>;
      spawnedTask = mapTaskRow(spawnedRow);
    }
  } else {
    logActivity(uid, 'task', taskId, 'updated', `Updated task: ${nextTitle}`);
  }

  const updated = db.prepare(`SELECT * FROM tasks WHERE id = ? AND user_id = ?`).get(taskId, uid) as Record<string, unknown>;
  res.json({ task: mapTaskRow(updated), spawnedTask });
});

app.post('/api/tasks/carry-forward', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();

  const candidates = db
    .prepare(
      `SELECT * FROM tasks
       WHERE user_id = ? AND status != 'completed' AND due_date IS NOT NULL AND due_date < ?`
    )
    .all(uid, today) as Record<string, unknown>[];

  const updateStmt = db.prepare(
    `UPDATE tasks SET due_date = ?, status = 'pending', postpone_count = postpone_count + 1, updated_at = ? WHERE id = ? AND user_id = ?`
  );

  for (const row of candidates) {
    updateStmt.run(today, now, String(row.id), uid);
  }

  if (candidates.length > 0) {
    logActivity(uid, 'task', 'batch', 'carried_forward', `Carried forward ${candidates.length} unfinished task(s) to today`);
  }

  const rows = db.prepare(`SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC`).all(uid) as Record<string, unknown>[];
  res.json({ carriedCount: candidates.length, tasks: rows.map(mapTaskRow) });
});

app.delete('/api/tasks/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const taskId = String(req.params.id);
  const existing = db.prepare(`SELECT title FROM tasks WHERE id = ? AND user_id = ?`).get(taskId, uid) as
    | { title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  db.prepare(`DELETE FROM tasks WHERE id = ? AND user_id = ?`).run(taskId, uid);
  logActivity(uid, 'task', taskId, 'deleted', `Deleted task: ${existing.title}`);
  res.json({ ok: true });
});

// ============================================================================
// Reminders CRUD & Confirmed Delivery
// ============================================================================
app.get('/api/reminders', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM reminders WHERE user_id = ? ORDER BY remind_at ASC`)
    .all(req.user!.id) as Record<string, unknown>[];
  res.json({ reminders: rows.map(mapReminderRow) });
});

app.post('/api/reminders', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const body = req.body ?? {};
  const cleanTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
  const remindAt = typeof body.remindAt === 'string' ? body.remindAt.trim() : '';

  if (!cleanTitle || !remindAt || Number.isNaN(new Date(remindAt).getTime())) {
    res.status(400).json({ error: 'Reminder title and valid date/time are required.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const sourceType: ReminderSourceType =
    ['task', 'note', 'meeting', 'document', 'recurring', 'custom'].includes(String(body.sourceType))
      ? (body.sourceType as ReminderSourceType)
      : 'custom';
  const recurrence: RecurrencePattern =
    ['none', 'daily', 'weekly', 'monthly'].includes(String(body.recurrence))
      ? (body.recurrence as RecurrencePattern)
      : 'none';

  db.prepare(
    `INSERT INTO reminders (id, user_id, title, notes, source_type, source_id, remind_at, recurrence, status, delivery_status, delivered_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', 'pending', NULL, ?)`
  ).run(
    id,
    uid,
    cleanTitle,
    typeof body.notes === 'string' ? body.notes.slice(0, 1000) : '',
    sourceType,
    typeof body.sourceId === 'string' ? body.sourceId : null,
    new Date(remindAt).toISOString(),
    recurrence,
    now
  );

  logActivity(uid, 'reminder', id, 'created', `Scheduled reminder: ${cleanTitle}`);
  const row = db.prepare(`SELECT * FROM reminders WHERE id = ? AND user_id = ?`).get(id, uid) as Record<string, unknown>;
  res.status(201).json({ reminder: mapReminderRow(row) });
});

app.patch('/api/reminders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const remId = String(req.params.id);
  const existing = db.prepare(`SELECT * FROM reminders WHERE id = ? AND user_id = ?`).get(remId, uid) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Reminder not found.' });
    return;
  }

  const current = mapReminderRow(existing);
  const body = req.body ?? {};
  const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 160) : current.title;
  const nextNotes = typeof body.notes === 'string' ? body.notes.slice(0, 1000) : current.notes;
  const nextRemindAt =
    typeof body.remindAt === 'string' && !Number.isNaN(new Date(body.remindAt).getTime())
      ? new Date(body.remindAt).toISOString()
      : current.remindAt;
  const nextStatus =
    body.status === 'scheduled' || body.status === 'dismissed' || body.status === 'completed'
      ? body.status
      : current.status;

  db.prepare(`UPDATE reminders SET title = ?, notes = ?, remind_at = ?, status = ? WHERE id = ? AND user_id = ?`).run(
    nextTitle,
    nextNotes,
    nextRemindAt,
    nextStatus,
    remId,
    uid
  );

  const row = db.prepare(`SELECT * FROM reminders WHERE id = ? AND user_id = ?`).get(remId, uid) as Record<string, unknown>;
  res.json({ reminder: mapReminderRow(row) });
});

app.post('/api/reminders/:id/confirm-delivery', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const remId = String(req.params.id);
  const { channel } = req.body ?? {};
  const deliveryStatus =
    channel === 'browser'
      ? 'delivered_browser'
      : channel === 'permission_denied'
        ? 'permission_denied'
        : 'delivered_in_app';
  const now = deliveryStatus === 'permission_denied' ? null : new Date().toISOString();

  const result = db
    .prepare(`UPDATE reminders SET delivery_status = ?, delivered_at = ? WHERE id = ? AND user_id = ?`)
    .run(deliveryStatus, now, remId, uid);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Reminder not found.' });
    return;
  }

  const row = db.prepare(`SELECT * FROM reminders WHERE id = ? AND user_id = ?`).get(remId, uid) as Record<string, unknown>;
  res.json({ reminder: mapReminderRow(row) });
});

app.delete('/api/reminders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const remId = String(req.params.id);
  const result = db.prepare(`DELETE FROM reminders WHERE id = ? AND user_id = ?`).run(remId, uid);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Reminder not found.' });
    return;
  }
  res.json({ ok: true });
});

// ============================================================================
// ProofVault Documents & File Storage
// ============================================================================
app.get('/api/documents', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM documents WHERE user_id = ? ORDER BY upload_date DESC`)
    .all(req.user!.id) as Record<string, unknown>[];
  res.json({ documents: rows.map(mapDocumentRow) });
});

app.post('/api/documents', requireAuth, uploadDisk.single('file'), (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const body = req.body ?? {};
  const cleanName = typeof body.name === 'string' ? body.name.trim().slice(0, 160) : '';
  if (!cleanName) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(400).json({ error: 'Document name is required.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const category = String(body.category || 'Personal Document');
  const purchaseDate =
    typeof body.purchaseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.purchaseDate) ? body.purchaseDate : null;
  const warrantyExpiry =
    typeof body.warrantyExpiry === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.warrantyExpiry)
      ? body.warrantyExpiry
      : null;
  const parsedAmount = body.amount !== undefined && body.amount !== '' && body.amount !== null ? Number(body.amount) : null;
  const amount = parsedAmount !== null && !Number.isNaN(parsedAmount) ? parsedAmount : null;
  const currency = typeof body.currency === 'string' && body.currency.trim() ? body.currency.trim().slice(0, 6) : 'USD';
  const notes = typeof body.notes === 'string' ? body.notes.slice(0, 5000) : '';
  const extractedText = typeof body.extractedText === 'string' ? body.extractedText.slice(0, 20000) : '';

  const relFilePath = req.file ? path.relative(UPLOADS_DIR, req.file.path) : null;

  db.prepare(
    `INSERT INTO documents (id, user_id, name, category, purchase_date, amount, currency, warranty_expiry, notes, file_path, original_filename, mime_type, file_size, extracted_text, service_history, upload_date, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?)`
  ).run(
    id,
    uid,
    cleanName,
    category,
    purchaseDate,
    amount,
    currency,
    warrantyExpiry,
    notes,
    relFilePath,
    req.file ? req.file.originalname : null,
    req.file ? req.file.mimetype : null,
    req.file ? req.file.size : null,
    extractedText,
    now,
    now
  );

  logActivity(uid, 'document', id, 'uploaded', `Added document to ProofVault: ${cleanName}`);
  const row = db.prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`).get(id, uid) as Record<string, unknown>;
  res.status(201).json({ document: mapDocumentRow(row) });
});

app.patch('/api/documents/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const docId = String(req.params.id);
  const existing = db.prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`).get(docId, uid) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const current = mapDocumentRow(existing);
  const body = req.body ?? {};
  const now = new Date().toISOString();

  const nextName = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 160) : current.name;
  const nextCategory = typeof body.category === 'string' && body.category.trim() ? body.category.trim() : current.category;
  const nextPurchaseDate =
    body.purchaseDate === null || body.purchaseDate === ''
      ? null
      : typeof body.purchaseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.purchaseDate)
        ? body.purchaseDate
        : current.purchaseDate;
  const nextWarrantyExpiry =
    body.warrantyExpiry === null || body.warrantyExpiry === ''
      ? null
      : typeof body.warrantyExpiry === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.warrantyExpiry)
        ? body.warrantyExpiry
        : current.warrantyExpiry;
  const nextAmount =
    body.amount === null || body.amount === ''
      ? null
      : typeof body.amount === 'number' && !Number.isNaN(body.amount)
        ? body.amount
        : current.amount;
  const nextNotes = typeof body.notes === 'string' ? body.notes.slice(0, 5000) : current.notes;

  db.prepare(
    `UPDATE documents
     SET name = ?, category = ?, purchase_date = ?, amount = ?, warranty_expiry = ?, notes = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(nextName, nextCategory, nextPurchaseDate, nextAmount, nextWarrantyExpiry, nextNotes, now, docId, uid);

  const row = db.prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`).get(docId, uid) as Record<string, unknown>;
  res.json({ document: mapDocumentRow(row) });
});

app.post('/api/documents/:id/service-history', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const docId = String(req.params.id);
  const existing = db.prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`).get(docId, uid) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const current = mapDocumentRow(existing);
  const { date, description, cost, provider } = req.body ?? {};
  const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 300) : '';
  if (!cleanDesc) {
    res.status(400).json({ error: 'Service description is required.' });
    return;
  }

  const entry: ServiceHistoryEntry = {
    id: crypto.randomUUID(),
    date: typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().slice(0, 10),
    description: cleanDesc,
    cost: typeof cost === 'number' && !Number.isNaN(cost) ? cost : 0,
    provider: typeof provider === 'string' ? provider.trim().slice(0, 100) : '',
  };

  const nextHistory = [entry, ...current.serviceHistory];
  const now = new Date().toISOString();
  db.prepare(`UPDATE documents SET service_history = ?, updated_at = ? WHERE id = ? AND user_id = ?`).run(
    JSON.stringify(nextHistory),
    now,
    docId,
    uid
  );

  const row = db.prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`).get(docId, uid) as Record<string, unknown>;
  res.json({ document: mapDocumentRow(row) });
});

app.delete('/api/documents/:id/service-history/:entryId', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const docId = String(req.params.id);
  const entryId = String(req.params.entryId);
  const existing = db.prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`).get(docId, uid) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  const current = mapDocumentRow(existing);
  const nextHistory = current.serviceHistory.filter((e) => e.id !== entryId);
  const now = new Date().toISOString();
  db.prepare(`UPDATE documents SET service_history = ?, updated_at = ? WHERE id = ? AND user_id = ?`).run(
    JSON.stringify(nextHistory),
    now,
    docId,
    uid
  );
  const row = db.prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`).get(docId, uid) as Record<string, unknown>;
  res.json({ document: mapDocumentRow(row) });
});

app.get('/api/documents/:id/file', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const docId = String(req.params.id);
  const row = db
    .prepare(`SELECT file_path, original_filename, mime_type FROM documents WHERE id = ? AND user_id = ?`)
    .get(docId, uid) as { file_path: string | null; original_filename: string | null; mime_type: string | null } | undefined;

  if (!row || !row.file_path) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, row.file_path);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'File unavailable on disk.' });
    return;
  }

  if (row.mime_type) {
    res.setHeader('Content-Type', row.mime_type);
  }
  const download = req.query.download === '1';
  const safeFilename = (row.original_filename || 'document').replace(/[^a-zA-Z0-9._-]/g, '_');
  res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${safeFilename}"`);
  res.sendFile(resolvedPath);
});

app.delete('/api/documents/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const docId = String(req.params.id);
  const row = db
    .prepare(`SELECT name, file_path FROM documents WHERE id = ? AND user_id = ?`)
    .get(docId, uid) as { name: string; file_path: string | null } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  if (row.file_path) {
    const resolvedPath = path.resolve(UPLOADS_DIR, row.file_path);
    if (resolvedPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolvedPath)) {
      fs.unlinkSync(resolvedPath);
    }
  }

  db.prepare(`DELETE FROM documents WHERE id = ? AND user_id = ?`).run(docId, uid);
  logActivity(uid, 'document', docId, 'deleted', `Removed document: ${row.name}`);
  res.json({ ok: true });
});

// ============================================================================
// Decision Diary CRUD
// ============================================================================
app.get('/api/decisions', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM decisions WHERE user_id = ? ORDER BY decision_date DESC`)
    .all(req.user!.id) as Record<string, unknown>[];
  res.json({ decisions: rows.map(mapDecisionRow) });
});

app.post('/api/decisions', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const body = req.body ?? {};
  const cleanTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
  if (!cleanTitle) {
    res.status(400).json({ error: 'Decision title is required.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const alternatives = Array.isArray(body.alternatives)
    ? body.alternatives.map((a: unknown) => String(a).trim().slice(0, 200)).filter(Boolean).slice(0, 15)
    : [];
  const actualOutcome = typeof body.actualOutcome === 'string' ? body.actualOutcome.slice(0, 4000) : '';
  const lessonsLearned = typeof body.lessonsLearned === 'string' ? body.lessonsLearned.slice(0, 4000) : '';
  const status = actualOutcome.trim() ? 'reviewed' : 'pending_review';

  db.prepare(
    `INSERT INTO decisions (id, user_id, title, description, reason, alternatives, expected_outcome, decision_date, review_date, actual_outcome, lessons_learned, status, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    uid,
    cleanTitle,
    typeof body.description === 'string' ? body.description.slice(0, 4000) : '',
    typeof body.reason === 'string' ? body.reason.slice(0, 4000) : '',
    JSON.stringify(alternatives),
    typeof body.expectedOutcome === 'string' ? body.expectedOutcome.slice(0, 4000) : '',
    typeof body.decisionDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.decisionDate)
      ? body.decisionDate
      : now.slice(0, 10),
    typeof body.reviewDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.reviewDate) ? body.reviewDate : null,
    actualOutcome,
    lessonsLearned,
    status,
    typeof body.linkedNoteId === 'string' && body.linkedNoteId.trim() ? body.linkedNoteId.trim() : null,
    now,
    now
  );

  logActivity(uid, 'decision', id, 'created', `Logged decision: ${cleanTitle}`);
  const row = db.prepare(`SELECT * FROM decisions WHERE id = ? AND user_id = ?`).get(id, uid) as Record<string, unknown>;
  res.status(201).json({ decision: mapDecisionRow(row) });
});

app.patch('/api/decisions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const decId = String(req.params.id);
  const existing = db.prepare(`SELECT * FROM decisions WHERE id = ? AND user_id = ?`).get(decId, uid) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Decision not found.' });
    return;
  }

  const current = mapDecisionRow(existing);
  const body = req.body ?? {};
  const now = new Date().toISOString();

  const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 160) : current.title;
  const nextDesc = typeof body.description === 'string' ? body.description.slice(0, 4000) : current.description;
  const nextReason = typeof body.reason === 'string' ? body.reason.slice(0, 4000) : current.reason;
  const nextAlts = Array.isArray(body.alternatives)
    ? body.alternatives.map((a: unknown) => String(a).trim().slice(0, 200)).filter(Boolean).slice(0, 15)
    : current.alternatives;
  const nextExpected = typeof body.expectedOutcome === 'string' ? body.expectedOutcome.slice(0, 4000) : current.expectedOutcome;
  const nextReviewDate =
    body.reviewDate === null || body.reviewDate === ''
      ? null
      : typeof body.reviewDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.reviewDate)
        ? body.reviewDate
        : current.reviewDate;
  const nextActual = typeof body.actualOutcome === 'string' ? body.actualOutcome.slice(0, 4000) : current.actualOutcome;
  const nextLessons = typeof body.lessonsLearned === 'string' ? body.lessonsLearned.slice(0, 4000) : current.lessonsLearned;
  const nextStatus = body.status === 'reviewed' || nextActual.trim() ? 'reviewed' : 'pending_review';

  db.prepare(
    `UPDATE decisions
     SET title = ?, description = ?, reason = ?, alternatives = ?, expected_outcome = ?, review_date = ?, actual_outcome = ?, lessons_learned = ?, status = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    nextTitle,
    nextDesc,
    nextReason,
    JSON.stringify(nextAlts),
    nextExpected,
    nextReviewDate,
    nextActual,
    nextLessons,
    nextStatus,
    now,
    decId,
    uid
  );

  logActivity(uid, 'decision', decId, 'updated', `Updated decision: ${nextTitle}`);
  const row = db.prepare(`SELECT * FROM decisions WHERE id = ? AND user_id = ?`).get(decId, uid) as Record<string, unknown>;
  res.json({ decision: mapDecisionRow(row) });
});

app.delete('/api/decisions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const decId = String(req.params.id);
  const result = db.prepare(`DELETE FROM decisions WHERE id = ? AND user_id = ?`).run(decId, uid);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Decision not found.' });
    return;
  }
  res.json({ ok: true });
});

// ============================================================================
// Habits & Activity History
// ============================================================================
app.get('/api/habits', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM habits WHERE user_id = ? ORDER BY created_at ASC`)
    .all(req.user!.id) as Record<string, unknown>[];
  res.json({ habits: rows.map(mapHabitRow) });
});

app.post('/api/habits', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const { title, category, targetFrequency } = req.body ?? {};
  const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 120) : '';
  if (!cleanTitle) {
    res.status(400).json({ error: 'Habit title is required.' });
    return;
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO habits (id, user_id, title, category, target_frequency, completions, created_at)
     VALUES (?, ?, ?, ?, ?, '[]', ?)`
  ).run(
    id,
    uid,
    cleanTitle,
    typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : 'Wellness',
    targetFrequency === 'weekly' ? 'weekly' : 'daily',
    now
  );
  const row = db.prepare(`SELECT * FROM habits WHERE id = ? AND user_id = ?`).get(id, uid) as Record<string, unknown>;
  res.status(201).json({ habit: mapHabitRow(row) });
});

app.post('/api/habits/:id/toggle', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const habitId = String(req.params.id);
  const dateStr =
    typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
      ? req.body.date
      : new Date().toISOString().slice(0, 10);

  const row = db.prepare(`SELECT * FROM habits WHERE id = ? AND user_id = ?`).get(habitId, uid) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Habit not found.' });
    return;
  }
  const habit = mapHabitRow(row);
  const hasDate = habit.completions.includes(dateStr);
  const next = hasDate ? habit.completions.filter((d) => d !== dateStr) : [...habit.completions, dateStr].sort();

  db.prepare(`UPDATE habits SET completions = ? WHERE id = ? AND user_id = ?`).run(JSON.stringify(next), habitId, uid);
  const updated = db.prepare(`SELECT * FROM habits WHERE id = ? AND user_id = ?`).get(habitId, uid) as Record<string, unknown>;
  res.json({ habit: mapHabitRow(updated) });
});

app.delete('/api/habits/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const uid = req.user!.id;
  const result = db.prepare(`DELETE FROM habits WHERE id = ? AND user_id = ?`).run(String(req.params.id), uid);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Habit not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/activity', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(`SELECT * FROM activity_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`)
    .all(req.user!.id) as Record<string, unknown>[];
  res.json({
    activity: rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      entityType: String(r.entity_type),
      entityId: String(r.entity_id),
      action: String(r.action),
      summary: String(r.summary),
      createdAt: String(r.created_at),
    })),
  });
});

// ============================================================================
// AI-Powered Features (Smart Action Detection, Screenshot Extraction, RecallFlow)
// ============================================================================
app.post('/api/ai/detect-actions', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { title, content, forceManual } = req.body ?? {};
    const cleanTitle = typeof title === 'string' ? title : '';
    const cleanContent = typeof content === 'string' ? content : '';
    if (!cleanTitle.trim() && !cleanContent.trim()) {
      res.status(400).json({ error: 'Provide note title or content to analyze.' });
      return;
    }
    const result = await detectSmartActions(cleanTitle, cleanContent, Boolean(forceManual));
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Smart action detection failed.';
    res.status(502).json({ error: msg });
  }
});

app.post('/api/ai/extract-screenshot', requireAuth, uploadMemory.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    const textFallback = typeof req.body?.text === 'string' ? req.body.text : '';
    if (!req.file && !textFallback.trim()) {
      res.status(400).json({ error: 'Upload a screenshot/document or provide text to extract.' });
      return;
    }

    let base64Data: string | undefined;
    let mimeType: string | undefined;
    let combinedText = textFallback;

    if (req.file) {
      if (req.file.mimetype === 'text/plain') {
        combinedText = `${textFallback}\n${req.file.buffer.toString('utf8')}`.trim();
      } else {
        base64Data = req.file.buffer.toString('base64');
        mimeType = req.file.mimetype;
      }
    }

    const extraction = await extractScreenshotInfo({
      base64Data,
      mimeType,
      textFallback: combinedText,
      filename: req.file?.originalname,
    });
    res.json(extraction);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Screenshot extraction failed.';
    res.status(502).json({ error: msg });
  }
});

app.post('/api/ai/recall', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.user!.id;
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query) {
      res.status(400).json({ error: 'Enter a search query or question.' });
      return;
    }

    const notes = (db.prepare(`SELECT * FROM notes WHERE user_id = ?`).all(uid) as Record<string, unknown>[]).map(mapNoteRow);
    const tasks = (db.prepare(`SELECT * FROM tasks WHERE user_id = ?`).all(uid) as Record<string, unknown>[]).map(mapTaskRow);
    const documents = (db.prepare(`SELECT * FROM documents WHERE user_id = ?`).all(uid) as Record<string, unknown>[]).map(
      mapDocumentRow
    );
    const decisions = (db.prepare(`SELECT * FROM decisions WHERE user_id = ?`).all(uid) as Record<string, unknown>[]).map(
      mapDecisionRow
    );
    const reminders = (db.prepare(`SELECT * FROM reminders WHERE user_id = ?`).all(uid) as Record<string, unknown>[]).map(
      mapReminderRow
    );

    const result = await runRecallFlow(query, { notes, tasks, documents, decisions, reminders });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'RecallFlow search failed.';
    res.status(502).json({ error: msg });
  }
});

// Error handler for Multer & JSON errors
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : 'Server error';
  res.status(400).json({ error: message });
});

// ============================================================================
// Vite / Static Frontend Hosting
// ============================================================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LifeSync Notes running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
