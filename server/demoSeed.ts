import crypto from 'crypto';
import { db } from './db.ts';
import { hashPassword } from './auth.ts';

function isoDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoDateTimeOffset(days: number, hours = 10, minutes = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

export function ensureDemoUser(): string {
  const demoEmail = 'demo@lifesync.local';
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(demoEmail) as
    | { id: string }
    | undefined;

  if (existing) {
    return existing.id;
  }

  const userId = 'demo-user-lifesync';
  const now = new Date().toISOString();
  const pwHash = hashPassword(crypto.randomBytes(24).toString('hex'));

  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, timezone, theme, daily_task_goal, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(userId, 'Alex Morgan (Demo)', demoEmail, pwHash, 'America/Los_Angeles', 'light', 5, now);

  seedDemoDataForUser(userId);
  return userId;
}

export function seedDemoDataForUser(userId: string): void {
  const now = new Date().toISOString();
  const clearTables = [
    'activity_history',
    'habits',
    'decisions',
    'documents',
    'reminders',
    'tasks',
    'notes',
  ];
  for (const table of clearTables) {
    db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
  }

  const note1Id = crypto.randomUUID();
  const note2Id = crypto.randomUUID();
  const note3Id = crypto.randomUUID();
  const note4Id = crypto.randomUUID();

  const task1Id = crypto.randomUUID();
  const task2Id = crypto.randomUUID();
  const task3Id = crypto.randomUUID();
  const task4Id = crypto.randomUUID();
  const task5Id = crypto.randomUUID();

  const doc1Id = crypto.randomUUID();
  const doc2Id = crypto.randomUUID();
  const doc3Id = crypto.randomUUID();

  const dec1Id = crypto.randomUUID();
  const dec2Id = crypto.randomUUID();

  // Notes
  db.prepare(
    `INSERT INTO notes (id, user_id, title, content, category, tags, is_pinned, is_favorite, is_archived, linked_task_ids, linked_document_ids, linked_decision_ids, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    note1Id,
    userId,
    'Summer Software Engineering Internship Details',
    'Offer confirmed with Meridian Cloud Systems.\nStart Date: June 15, 2027 · Hybrid (3 days/week in San Francisco).\nManager: Priya Nair (priya.nair@meridian.example).\nOnboarding portal credentials and tax W-4 packet due 14 days before start.\nSubmit the project report on December 10 to finalize university credit.',
    'Career',
    JSON.stringify(['internship', 'career', 'onboarding']),
    1,
    1,
    0,
    JSON.stringify([task1Id]),
    JSON.stringify([doc3Id]),
    JSON.stringify([dec1Id]),
    isoDateTimeOffset(-12),
    isoDateTimeOffset(-1)
  );

  db.prepare(
    `INSERT INTO notes (id, user_id, title, content, category, tags, is_pinned, is_favorite, is_archived, linked_task_ids, linked_document_ids, linked_decision_ids, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    note2Id,
    userId,
    'Capstone Architecture & Smart Action Notes',
    'Key goals for this week:\n- Finalize PostgreSQL vs SQLite schema notes.\n- Pay fiber internet bill by December 5.\n- Renew cloud backup subscription before December 18.\n- Review MacBook Pro AppleCare+ warranty coverage before travel.',
    'Projects',
    JSON.stringify(['architecture', 'billing', 'planning']),
    1,
    0,
    0,
    JSON.stringify([task2Id, task3Id]),
    JSON.stringify([doc1Id, doc2Id]),
    JSON.stringify([]),
    isoDateTimeOffset(-6),
    now
  );

  db.prepare(
    `INSERT INTO notes (id, user_id, title, content, category, tags, is_pinned, is_favorite, is_archived, linked_task_ids, linked_document_ids, linked_decision_ids, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    note3Id,
    userId,
    'Weekly Reading & Research Digest',
    'Read chapters 4 and 5 on distributed consensus and local-first software architecture.\nDraft outline for personal knowledge management workflows.',
    'Learning',
    JSON.stringify(['reading', 'research']),
    0,
    1,
    0,
    JSON.stringify([]),
    JSON.stringify([]),
    JSON.stringify([]),
    isoDateTimeOffset(-9),
    isoDateTimeOffset(-3)
  );

  db.prepare(
    `INSERT INTO notes (id, user_id, title, content, category, tags, is_pinned, is_favorite, is_archived, linked_task_ids, linked_document_ids, linked_decision_ids, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    note4Id,
    userId,
    '2025 Apartment Lease Archive Summary',
    'Archived reference note for previous lease deposit refund receipt and move-out inspection.',
    'Personal',
    JSON.stringify(['housing', 'archive']),
    0,
    0,
    1,
    JSON.stringify([]),
    JSON.stringify([]),
    JSON.stringify([]),
    isoDateTimeOffset(-45),
    isoDateTimeOffset(-30)
  );

  // Tasks
  db.prepare(
    `INSERT INTO tasks (id, user_id, title, description, due_date, due_time, priority, category, status, postpone_count, recurrence, reminder_at, completed_at, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    task1Id,
    userId,
    'Submit internship academic credit project report',
    'Upload final signed evaluation and architecture summary to university portal.',
    isoDateOffset(8),
    '17:00',
    'high',
    'Career',
    'pending',
    0,
    'none',
    isoDateTimeOffset(7, 9, 0),
    null,
    note1Id,
    isoDateTimeOffset(-5),
    now
  );

  db.prepare(
    `INSERT INTO tasks (id, user_id, title, description, due_date, due_time, priority, category, status, postpone_count, recurrence, reminder_at, completed_at, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    task2Id,
    userId,
    'Review weekly task backlog and carry forward priorities',
    'Clear inbox items and schedule deep work blocks.',
    isoDateOffset(0),
    '11:00',
    'medium',
    'Productivity',
    'completed',
    0,
    'weekly',
    null,
    now,
    note2Id,
    isoDateTimeOffset(-2),
    now
  );

  db.prepare(
    `INSERT INTO tasks (id, user_id, title, description, due_date, due_time, priority, category, status, postpone_count, recurrence, reminder_at, completed_at, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    task3Id,
    userId,
    'Pay monthly fiber internet invoice',
    'Auto-pay check for Sonic Fiber 1Gbps account.',
    isoDateOffset(0),
    '18:00',
    'high',
    'Finance',
    'in_progress',
    1,
    'monthly',
    isoDateTimeOffset(0, 16, 0),
    null,
    note2Id,
    isoDateTimeOffset(-3),
    now
  );

  db.prepare(
    `INSERT INTO tasks (id, user_id, title, description, due_date, due_time, priority, category, status, postpone_count, recurrence, reminder_at, completed_at, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    task4Id,
    userId,
    'Reorganize tax receipts folder for Q4 filing',
    'Consolidate hardware and software receipts inside ProofVault.',
    isoDateOffset(-2),
    '15:00',
    'urgent',
    'Finance',
    'overdue',
    3,
    'none',
    null,
    null,
    null,
    isoDateTimeOffset(-10),
    isoDateTimeOffset(-2)
  );

  db.prepare(
    `INSERT INTO tasks (id, user_id, title, description, due_date, due_time, priority, category, status, postpone_count, recurrence, reminder_at, completed_at, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    task5Id,
    userId,
    'Backup MacBook Pro photos to encrypted drive',
    'Verify Time Machine snapshot completed without errors.',
    isoDateOffset(-1),
    '20:00',
    'low',
    'Maintenance',
    'overdue',
    2,
    'weekly',
    null,
    null,
    null,
    isoDateTimeOffset(-8),
    isoDateTimeOffset(-1)
  );

  // Documents (ProofVault)
  db.prepare(
    `INSERT INTO documents (id, user_id, name, category, purchase_date, amount, currency, warranty_expiry, notes, file_path, original_filename, mime_type, file_size, extracted_text, service_history, upload_date, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    doc1Id,
    userId,
    'MacBook Pro 14-inch Laptop Warranty',
    'Warranty',
    '2024-01-15',
    2199.0,
    'USD',
    isoDateOffset(22),
    'AppleCare+ coverage serial #C02YN123LVDL. Purchased at San Francisco Union Square store.',
    null,
    null,
    null,
    null,
    'AppleCare+ Protection Plan · Serial C02YN123LVDL · Laptop warranty expires in 22 days.',
    JSON.stringify([
      {
        id: crypto.randomUUID(),
        date: '2025-07-18',
        description: 'Battery health inspection and thermal fan cleaning',
        cost: 0,
        provider: 'Apple Store Genius Bar',
      },
    ]),
    isoDateTimeOffset(-60),
    isoDateTimeOffset(-15)
  );

  db.prepare(
    `INSERT INTO documents (id, user_id, name, category, purchase_date, amount, currency, warranty_expiry, notes, file_path, original_filename, mime_type, file_size, extracted_text, service_history, upload_date, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    doc2Id,
    userId,
    'Fiber Internet Monthly Bill - November',
    'Bill',
    isoDateOffset(-12),
    69.99,
    'USD',
    null,
    'Account #SF-90412 · Monthly fiber broadband statement.',
    null,
    null,
    null,
    null,
    'Sonic Fiber Broadband Statement $69.99 Due Dec 5.',
    JSON.stringify([]),
    isoDateTimeOffset(-10),
    isoDateTimeOffset(-10)
  );

  db.prepare(
    `INSERT INTO documents (id, user_id, name, category, purchase_date, amount, currency, warranty_expiry, notes, file_path, original_filename, mime_type, file_size, extracted_text, service_history, upload_date, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    doc3Id,
    userId,
    'AWS Solutions Architect Certification',
    'Certificate',
    '2026-04-10',
    150.0,
    'USD',
    '2029-04-10',
    'Credential ID AWS-ASA-88241. Referenced in internship resume.',
    null,
    null,
    null,
    null,
    'Amazon Web Services Certified Solutions Architect Associate valid through April 2029.',
    JSON.stringify([]),
    isoDateTimeOffset(-30),
    isoDateTimeOffset(-30)
  );

  // Reminders
  db.prepare(
    `INSERT INTO reminders (id, user_id, title, notes, source_type, source_id, remind_at, recurrence, status, delivery_status, delivered_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    userId,
    'Laptop AppleCare+ Warranty Renewal Check',
    'Inspect laptop battery and extend warranty before expiration date.',
    'document',
    doc1Id,
    isoDateTimeOffset(7, 10, 0),
    'none',
    'scheduled',
    'pending',
    null,
    now
  );

  db.prepare(
    `INSERT INTO reminders (id, user_id, title, notes, source_type, source_id, remind_at, recurrence, status, delivery_status, delivered_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    userId,
    'Internship Advisor Sync Meeting',
    'Review project milestones and evaluation rubric.',
    'meeting',
    note1Id,
    isoDateTimeOffset(2, 14, 30),
    'none',
    'scheduled',
    'pending',
    null,
    now
  );

  // Decisions
  db.prepare(
    `INSERT INTO decisions (id, user_id, title, description, reason, alternatives, expected_outcome, decision_date, review_date, actual_outcome, lessons_learned, status, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    dec1Id,
    userId,
    'Choose Local-First Personal Knowledge Project Idea',
    'Selected LifeSync Notes smart personal productivity system as senior capstone project.',
    'Solved my own daily pain of scattered notes, forgotten warranty expirations, and postponed tasks.',
    JSON.stringify([
      'Generic e-commerce storefront clone',
      'Simple static markdown blog',
      'Automated stock trading dashboard',
    ]),
    'Deliver an interconnected workflow linking notes, tasks, document receipts, and decision tracking with measurable daily completion gains.',
    isoDateOffset(-35),
    isoDateOffset(14),
    'Core architecture and retrieval workflows unified cleanly; users find warranty and internship retrieval significantly faster.',
    'Start with concrete personal pain points and link entities early instead of keeping isolated lists.',
    'reviewed',
    note1Id,
    isoDateTimeOffset(-35),
    isoDateTimeOffset(-2)
  );

  db.prepare(
    `INSERT INTO decisions (id, user_id, title, description, reason, alternatives, expected_outcome, decision_date, review_date, actual_outcome, lessons_learned, status, linked_note_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    dec2Id,
    userId,
    'Adopt Hybrid Cloud + Local Backup Strategy',
    'Keep primary encrypted SSD backups locally while syncing active receipts to cloud storage.',
    'Avoid vendor lock-in while ensuring warranty and tax documents remain recoverable anywhere.',
    JSON.stringify(['Cloud-only storage', 'Manual USB drive copy once a quarter']),
    'Zero lost receipts during tax season and under 5 seconds to retrieve any warranty PDF.',
    isoDateOffset(-14),
    isoDateOffset(16),
    '',
    '',
    'pending_review',
    note2Id,
    isoDateTimeOffset(-14),
    isoDateTimeOffset(-14)
  );

  // Habits
  db.prepare(
    `INSERT INTO habits (id, user_id, title, category, target_frequency, completions, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    userId,
    'Morning 10-minute daily plan review',
    'Productivity',
    'daily',
    JSON.stringify([isoDateOffset(-4), isoDateOffset(-3), isoDateOffset(-2), isoDateOffset(-1), isoDateOffset(0)]),
    isoDateTimeOffset(-20)
  );

  db.prepare(
    `INSERT INTO habits (id, user_id, title, category, target_frequency, completions, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    userId,
    'Deep work focus block (60 mins)',
    'Focus',
    'daily',
    JSON.stringify([isoDateOffset(-3), isoDateOffset(-1)]),
    isoDateTimeOffset(-15)
  );

  // Activity History
  const activities: Array<[string, string, string, string, string]> = [
    ['note', note1Id, 'updated', 'Updated note: Summer Software Engineering Internship Details', isoDateTimeOffset(-1)],
    ['task', task2Id, 'completed', 'Completed task: Review weekly task backlog and carry forward priorities', now],
    ['document', doc1Id, 'updated', 'Tracked warranty expiration for MacBook Pro 14-inch Laptop Warranty', isoDateTimeOffset(-2)],
    ['decision', dec1Id, 'reviewed', 'Reviewed decision outcome: Choose Local-First Personal Knowledge Project Idea', isoDateTimeOffset(-2)],
  ];
  for (const [eType, eId, act, sum, ts] of activities) {
    db.prepare(
      `INSERT INTO activity_history (id, user_id, entity_type, entity_id, action, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), userId, eType, eId, act, sum, ts);
  }
}
