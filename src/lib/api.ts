import type {
  ActivityItem,
  Decision,
  Habit,
  Note,
  RecallResponse,
  Reminder,
  ScreenshotExtractionResult,
  SmartDetectionResult,
  SystemCapabilities,
  Task,
  UserProfile,
  VaultDocument,
} from '../types';

let inMemoryToken: string | null = null;

export function setMemoryToken(token: string | null): void {
  inMemoryToken = token;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'LifeSyncClient');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errData = (await res.json()) as { error?: string };
      if (errData?.error) message = errData.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export async function fetchAuthorizedBlob(url: string): Promise<Blob> {
  const headers = new Headers();
  headers.set('X-Requested-With', 'LifeSyncClient');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await fetch(url, { headers, credentials: 'include' });
  if (!res.ok) {
    throw new Error('Unable to load file');
  }
  return await res.blob();
}

export const api = {
  getCapabilities: () => apiFetch<SystemCapabilities>('/api/capabilities'),
  me: () => apiFetch<{ user: UserProfile }>('/api/auth/me'),
  login: async (email: string, password: string) => {
    const data = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setMemoryToken(data.token);
    return data.user;
  },
  register: async (name: string, email: string, password: string, timezone: string) => {
    const data = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, timezone }),
    });
    setMemoryToken(data.token);
    return data.user;
  },
  loginDemo: async () => {
    const data = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/demo', {
      method: 'POST',
    });
    setMemoryToken(data.token);
    return data.user;
  },
  logout: async () => {
    await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    setMemoryToken(null);
  },
  updateProfile: (payload: Partial<Pick<UserProfile, 'name' | 'timezone' | 'theme' | 'dailyTaskGoal'>>) =>
    apiFetch<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiFetch<{ ok: boolean }>('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  resetDemo: () => apiFetch<{ ok: boolean }>('/api/auth/demo-reset', { method: 'POST' }),
  exportData: () => apiFetch<Record<string, unknown>>('/api/export'),

  // Notes
  getNotes: () => apiFetch<{ notes: Note[] }>('/api/notes'),
  createNote: (payload: Partial<Note>) =>
    apiFetch<{ note: Note }>('/api/notes', { method: 'POST', body: JSON.stringify(payload) }),
  updateNote: (id: string, payload: Partial<Note>) =>
    apiFetch<{ note: Note }>(`/api/notes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteNote: (id: string) => apiFetch<{ ok: boolean }>(`/api/notes/${id}`, { method: 'DELETE' }),

  // Tasks
  getTasks: () => apiFetch<{ tasks: Task[] }>('/api/tasks'),
  createTask: (payload: Partial<Task>) =>
    apiFetch<{ task: Task }>('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (id: string, payload: Partial<Task> & { rescheduled?: boolean }) =>
    apiFetch<{ task: Task; spawnedTask: Task | null }>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  carryForwardTasks: () =>
    apiFetch<{ carriedCount: number; tasks: Task[] }>('/api/tasks/carry-forward', { method: 'POST' }),
  deleteTask: (id: string) => apiFetch<{ ok: boolean }>(`/api/tasks/${id}`, { method: 'DELETE' }),

  // Reminders
  getReminders: () => apiFetch<{ reminders: Reminder[] }>('/api/reminders'),
  createReminder: (payload: Partial<Reminder>) =>
    apiFetch<{ reminder: Reminder }>('/api/reminders', { method: 'POST', body: JSON.stringify(payload) }),
  updateReminder: (id: string, payload: Partial<Reminder>) =>
    apiFetch<{ reminder: Reminder }>(`/api/reminders/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  confirmReminderDelivery: (id: string, channel: 'browser' | 'in_app' | 'permission_denied') =>
    apiFetch<{ reminder: Reminder }>(`/api/reminders/${id}/confirm-delivery`, {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),
  deleteReminder: (id: string) => apiFetch<{ ok: boolean }>(`/api/reminders/${id}`, { method: 'DELETE' }),

  // Documents (ProofVault)
  getDocuments: () => apiFetch<{ documents: VaultDocument[] }>('/api/documents'),
  createDocument: (formData: FormData) =>
    apiFetch<{ document: VaultDocument }>('/api/documents', { method: 'POST', body: formData }),
  updateDocument: (id: string, payload: Partial<VaultDocument>) =>
    apiFetch<{ document: VaultDocument }>(`/api/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  addServiceHistory: (id: string, payload: { date: string; description: string; cost: number; provider: string }) =>
    apiFetch<{ document: VaultDocument }>(`/api/documents/${id}/service-history`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteServiceHistory: (id: string, entryId: string) =>
    apiFetch<{ document: VaultDocument }>(`/api/documents/${id}/service-history/${entryId}`, { method: 'DELETE' }),
  deleteDocument: (id: string) => apiFetch<{ ok: boolean }>(`/api/documents/${id}`, { method: 'DELETE' }),

  // Decisions
  getDecisions: () => apiFetch<{ decisions: Decision[] }>('/api/decisions'),
  createDecision: (payload: Partial<Decision>) =>
    apiFetch<{ decision: Decision }>('/api/decisions', { method: 'POST', body: JSON.stringify(payload) }),
  updateDecision: (id: string, payload: Partial<Decision>) =>
    apiFetch<{ decision: Decision }>(`/api/decisions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteDecision: (id: string) => apiFetch<{ ok: boolean }>(`/api/decisions/${id}`, { method: 'DELETE' }),

  // Habits & Activity
  getHabits: () => apiFetch<{ habits: Habit[] }>('/api/habits'),
  createHabit: (payload: { title: string; category: string; targetFrequency: 'daily' | 'weekly' }) =>
    apiFetch<{ habit: Habit }>('/api/habits', { method: 'POST', body: JSON.stringify(payload) }),
  toggleHabit: (id: string, date: string) =>
    apiFetch<{ habit: Habit }>(`/api/habits/${id}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    }),
  deleteHabit: (id: string) => apiFetch<{ ok: boolean }>(`/api/habits/${id}`, { method: 'DELETE' }),
  getActivity: () => apiFetch<{ activity: ActivityItem[] }>('/api/activity'),

  // AI Endpoints
  detectActions: (title: string, content: string, forceManual = false) =>
    apiFetch<SmartDetectionResult>('/api/ai/detect-actions', {
      method: 'POST',
      body: JSON.stringify({ title, content, forceManual }),
    }),
  extractScreenshot: (formData: FormData) =>
    apiFetch<ScreenshotExtractionResult>('/api/ai/extract-screenshot', { method: 'POST', body: formData }),
  recall: (query: string) =>
    apiFetch<RecallResponse>('/api/ai/recall', { method: 'POST', body: JSON.stringify({ query }) }),
};
