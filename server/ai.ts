import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ActionSuggestion,
  DocumentCategory,
  RecallMatch,
  RecallResponse,
  ScreenshotExtractionResult,
  SmartDetectionResult,
  TaskPriority,
} from '../src/types.ts';

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; code?: number } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // not JSON
  }
  return raw;
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1, timeoutMs = 15000): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('AI request timed out. Please try again.')), timeoutMs)
      );
      return await Promise.race([fn(), timeoutPromise]);
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      if (!isTransient || attempt === retries) break;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  throw new Error(formatAiError(lastErr));
}

export function isGeminiConfigured(): boolean {
  return getGeminiClient() !== null;
}

const MONTH_MAP: Record<string, number> = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

function parseRelativeOrMonthDate(text: string): string | null {
  const lower = text.toLowerCase();
  const now = new Date();
  if (/\btomorrow\b/.test(lower)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  if (/\btoday\b/.test(lower)) {
    return now.toISOString().slice(0, 10);
  }
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const monthRegex =
    /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{1,2})(?:,?\s+(20\d{2}))?\b/i;
  const m = text.match(monthRegex);
  if (m) {
    const month = MONTH_MAP[m[1].toLowerCase()];
    const day = Number(m[2]);
    let year = m[3] ? Number(m[3]) : now.getFullYear();
    if (!m[3]) {
      const candidate = new Date(year, month - 1, day);
      if (candidate.getTime() < now.getTime() - 24 * 60 * 60 * 1000) {
        year += 1;
      }
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return null;
}

function manualDetectActionsFromText(title: string, content: string): SmartDetectionResult {
  const combined = `${title}\n${content}`;
  const sentences = combined
    .split(/[\n.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const actionVerbRegex =
    /\b(submit|pay|renew|complete|finish|send|call|email|schedule|review|prepare|upload|check|buy|book|meet|finalize|deliver|apply|backup)\b/i;

  const suggestions: ActionSuggestion[] = [];
  const seen = new Set<string>();

  for (const sentence of sentences) {
    const dueDate = parseRelativeOrMonthDate(sentence);
    const hasActionVerb = actionVerbRegex.test(sentence);
    if (!hasActionVerb && !dueDate) continue;

    const cleanTitle = sentence
      .replace(/^[-*•\d.)\s]+/, '')
      .replace(/\s+/g, ' ')
      .slice(0, 100);
    const key = cleanTitle.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const priority: TaskPriority = /\b(urgent|asap|immediately|critical|overdue)\b/i.test(sentence)
      ? 'urgent'
      : dueDate
        ? 'high'
        : 'medium';

    const remindAt = dueDate ? `${dueDate}T09:00:00.000Z` : null;

    suggestions.push({
      id: crypto.randomUUID(),
      type: 'task',
      title: cleanTitle,
      dueDate,
      dueTime: dueDate ? '17:00' : null,
      priority,
      remindAt,
      sourceSentence: sentence.slice(0, 180),
    });

    if (suggestions.length >= 6) break;
  }

  return {
    engine: 'manual_fallback',
    note: 'Analyzed locally using rule-based date and action-verb detection.',
    suggestions,
  };
}

export async function detectSmartActions(
  title: string,
  content: string,
  forceManual = false
): Promise<SmartDetectionResult> {
  const ai = forceManual ? null : getGeminiClient();
  if (!ai) {
    return manualDetectActionsFromText(title, content);
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const prompt = `Today's date is ${todayStr}.
Analyze the following personal note and extract concrete, actionable tasks, deadlines, and reminder suggestions.
Only extract actions actually implied or stated in the text. Never invent unrelated items.

Title: ${title}
Content:
${content}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You extract concise, accurate action items, due dates (YYYY-MM-DD), due times (HH:MM 24h), and reminder ISO timestamps from personal notes.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: 'Either "task" or "reminder"' },
              title: { type: Type.STRING, description: 'Clear concise action title' },
              dueDate: { type: Type.STRING, description: 'YYYY-MM-DD or empty string if none' },
              dueTime: { type: Type.STRING, description: 'HH:MM 24-hour or empty string if none' },
              priority: { type: Type.STRING, description: 'low, medium, high, or urgent' },
              remindAt: { type: Type.STRING, description: 'ISO 8601 datetime string or empty string if none' },
              sourceSentence: { type: Type.STRING, description: 'Exact excerpt from note' },
            },
            required: ['type', 'title', 'priority', 'sourceSentence'],
          },
        },
      },
    })
  );

  const raw = (response.text ?? '[]').trim();
  const parsed = JSON.parse(raw) as Array<{
    type?: string;
    title?: string;
    dueDate?: string;
    dueTime?: string;
    priority?: string;
    remindAt?: string;
    sourceSentence?: string;
  }>;

  const suggestions: ActionSuggestion[] = parsed.slice(0, 8).map((item) => {
    const validPriority: TaskPriority =
      item.priority === 'low' || item.priority === 'medium' || item.priority === 'high' || item.priority === 'urgent'
        ? item.priority
        : 'medium';
    return {
      id: crypto.randomUUID(),
      type: item.type === 'reminder' ? 'reminder' : 'task',
      title: String(item.title || '').slice(0, 140),
      dueDate: item.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) ? item.dueDate : null,
      dueTime: item.dueTime && /^\d{2}:\d{2}$/.test(item.dueTime) ? item.dueTime : null,
      priority: validPriority,
      remindAt: item.remindAt && item.remindAt.length >= 10 ? item.remindAt : null,
      sourceSentence: String(item.sourceSentence || '').slice(0, 200),
    };
  });

  return {
    engine: 'gemini',
    suggestions,
  };
}

const VALID_DOC_CATEGORIES: DocumentCategory[] = [
  'Bill',
  'Receipt',
  'Certificate',
  'Warranty',
  'Purchase Record',
  'Personal Document',
  'Screenshot',
];

export async function extractScreenshotInfo(params: {
  base64Data?: string;
  mimeType?: string;
  textFallback?: string;
  filename?: string;
}): Promise<ScreenshotExtractionResult> {
  const ai = getGeminiClient();

  if (!ai) {
    const rawText = (params.textFallback || '').trim();
    const dates: string[] = [];
    const dateMatches = rawText.match(/\b(20\d{2}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/20\d{2})\b/g);
    if (dateMatches) dates.push(...dateMatches.slice(0, 5));
    const parsedMonthDate = parseRelativeOrMonthDate(rawText);
    if (parsedMonthDate && !dates.includes(parsedMonthDate)) dates.push(parsedMonthDate);

    const amountMatch = rawText.match(/\$\s?(\d+(?:,\d{3})*(?:\.\d{2})?)/);
    const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : null;

    return {
      engine: 'manual_fallback',
      rawText:
        rawText ||
        `Uploaded file: ${params.filename || 'screenshot'}. Configure GEMINI_API_KEY in Settings > Secrets for automatic OCR & visual extraction, or review and enter extracted fields below.`,
      suggestedTitle: params.filename?.replace(/\.[^.]+$/, '') || 'Uploaded Screenshot',
      category: 'Screenshot',
      dates,
      deadlines: dates.slice(0, 2),
      names: [],
      amount,
      suggestedTasks: rawText
        ? manualDetectActionsFromText(params.filename || 'Screenshot', rawText).suggestions.map((s) => ({
            title: s.title,
            dueDate: s.dueDate,
            priority: s.priority,
          }))
        : [],
      warning: 'GEMINI_API_KEY is not configured; using manual metadata & text parsing.',
    };
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];

  if (params.base64Data && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.base64Data,
      },
    });
  }

  parts.push({
    text: `Today is ${todayStr}. Extract structured information from this uploaded screenshot or document${
      params.textFallback ? ` and accompanying text:\n${params.textFallback}` : ''
    }.
Identify all visible text, dates, deadlines (YYYY-MM-DD if determinable), people/organization names, monetary amount if any, the best matching document category (${VALID_DOC_CATEGORIES.join(', ')}), and any actionable tasks implied. Only extract information actually present in the document.`,
  });

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rawText: { type: Type.STRING },
            suggestedTitle: { type: Type.STRING },
            category: { type: Type.STRING },
            dates: { type: Type.ARRAY, items: { type: Type.STRING } },
            deadlines: { type: Type.ARRAY, items: { type: Type.STRING } },
            names: { type: Type.ARRAY, items: { type: Type.STRING } },
            amount: { type: Type.NUMBER },
            suggestedTasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  dueDate: { type: Type.STRING },
                  priority: { type: Type.STRING },
                },
                required: ['title', 'priority'],
              },
            },
          },
          required: ['rawText', 'suggestedTitle', 'category', 'dates', 'deadlines', 'names', 'suggestedTasks'],
        },
      },
    })
  );

  const data = JSON.parse((response.text ?? '{}').trim()) as {
    rawText?: string;
    suggestedTitle?: string;
    category?: string;
    dates?: string[];
    deadlines?: string[];
    names?: string[];
    amount?: number | null;
    suggestedTasks?: Array<{ title?: string; dueDate?: string; priority?: string }>;
  };

  const category = VALID_DOC_CATEGORIES.includes(data.category as DocumentCategory)
    ? (data.category as DocumentCategory)
    : 'Screenshot';

  return {
    engine: 'gemini',
    rawText: String(data.rawText || ''),
    suggestedTitle: String(data.suggestedTitle || params.filename || 'Extracted Document').slice(0, 120),
    category,
    dates: Array.isArray(data.dates) ? data.dates.slice(0, 10) : [],
    deadlines: Array.isArray(data.deadlines) ? data.deadlines.slice(0, 10) : [],
    names: Array.isArray(data.names) ? data.names.slice(0, 10) : [],
    amount: typeof data.amount === 'number' && !Number.isNaN(data.amount) && data.amount > 0 ? data.amount : null,
    suggestedTasks: Array.isArray(data.suggestedTasks)
      ? data.suggestedTasks.slice(0, 5).map((t) => ({
          title: String(t.title || '').slice(0, 140),
          dueDate: t.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate) ? t.dueDate : null,
          priority:
            t.priority === 'low' || t.priority === 'medium' || t.priority === 'high' || t.priority === 'urgent'
              ? t.priority
              : 'medium',
        }))
      : [],
  };
}

export async function runRecallFlow(
  query: string,
  userRecords: {
    notes: Array<{ id: string; title: string; content: string; category: string; tags: string[]; updatedAt: string }>;
    tasks: Array<{
      id: string;
      title: string;
      description: string;
      status: string;
      dueDate: string | null;
      postponeCount: number;
      category: string;
    }>;
    documents: Array<{
      id: string;
      name: string;
      category: string;
      purchaseDate: string | null;
      amount: number | null;
      currency: string;
      warrantyExpiry: string | null;
      notes: string;
      extractedText: string;
    }>;
    decisions: Array<{
      id: string;
      title: string;
      description: string;
      reason: string;
      expectedOutcome: string;
      actualOutcome: string;
      lessonsLearned: string;
      decisionDate: string;
    }>;
    reminders: Array<{ id: string; title: string; notes: string; remindAt: string; sourceType: string }>;
  }
): Promise<RecallResponse> {
  const stopWords = new Set([
    'where', 'did', 'i', 'save', 'my', 'when', 'does', 'what', 'which', 'why', 'how',
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'to', 'of', 'in', 'on', 'for', 'this', 'that', 'about',
  ]);
  const tokens = query
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const matches: RecallMatch[] = [];

  const scoreText = (haystack: string): number => {
    const lower = haystack.toLowerCase();
    let score = 0;
    if (lower.includes(query.toLowerCase().trim()) && query.trim().length > 3) {
      score += 5;
    }
    for (const token of tokens) {
      if (lower.includes(token)) score += 2;
    }
    return score;
  };

  for (const n of userRecords.notes) {
    const text = `${n.title} ${n.content} ${n.category} ${n.tags.join(' ')}`;
    const score = scoreText(text);
    if (score > 0 || tokens.length === 0) {
      matches.push({
        entityType: 'note',
        id: n.id,
        title: n.title,
        snippet: n.content.slice(0, 220),
        meta: `Note · ${n.category} · Updated ${n.updatedAt.slice(0, 10)}`,
        score,
      });
    }
  }

  for (const t of userRecords.tasks) {
    const text = `${t.title} ${t.description} ${t.category} ${t.status} ${t.postponeCount > 0 ? 'postpone postponed rescheduled' : ''}`;
    let score = scoreText(text);
    if (/postpone|postponed|delayed|reschedule/i.test(query) && t.postponeCount > 0) {
      score += 4;
    }
    if (/overdue|late|missed/i.test(query) && t.status === 'overdue') {
      score += 4;
    }
    if (score > 0) {
      matches.push({
        entityType: 'task',
        id: t.id,
        title: t.title,
        snippet: t.description || `Status: ${t.status}${t.postponeCount ? ` · Postponed ${t.postponeCount}×` : ''}`,
        meta: `Task · ${t.status}${t.dueDate ? ` · Due ${t.dueDate}` : ''}${t.postponeCount ? ` · Postponed ${t.postponeCount}×` : ''}`,
        score,
      });
    }
  }

  for (const d of userRecords.documents) {
    const text = `${d.name} ${d.category} ${d.notes} ${d.extractedText} ${d.warrantyExpiry ? 'warranty expire expires expiration' : ''}`;
    let score = scoreText(text);
    if (/warranty|expire|expiration/i.test(query) && d.warrantyExpiry) {
      score += 3;
    }
    if (score > 0) {
      matches.push({
        entityType: 'document',
        id: d.id,
        title: d.name,
        snippet: d.notes || d.extractedText.slice(0, 220) || `${d.category} document`,
        meta: `ProofVault · ${d.category}${d.warrantyExpiry ? ` · Warranty expires ${d.warrantyExpiry}` : ''}${d.amount != null ? ` · ${d.currency} ${d.amount}` : ''}`,
        score,
      });
    }
  }

  for (const dec of userRecords.decisions) {
    const text = `${dec.title} ${dec.description} ${dec.reason} ${dec.expectedOutcome} ${dec.actualOutcome} ${dec.lessonsLearned} choose choice why decision`;
    let score = scoreText(text);
    if (/why|choose|chose|decision/i.test(query)) {
      score += 2;
    }
    if (score > 0) {
      matches.push({
        entityType: 'decision',
        id: dec.id,
        title: dec.title,
        snippet: dec.reason || dec.description.slice(0, 220),
        meta: `Decision · ${dec.decisionDate}`,
        score,
      });
    }
  }

  for (const r of userRecords.reminders) {
    const text = `${r.title} ${r.notes} ${r.sourceType}`;
    const score = scoreText(text);
    if (score > 0) {
      matches.push({
        entityType: 'reminder',
        id: r.id,
        title: r.title,
        snippet: r.notes || `Scheduled for ${r.remindAt.slice(0, 16).replace('T', ' ')}`,
        meta: `Reminder · ${r.sourceType} · ${r.remindAt.slice(0, 10)}`,
        score,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);
  const topMatches = matches.slice(0, 15);

  const ai = getGeminiClient();
  if (!ai) {
    return {
      query,
      engine: 'keyword_only',
      aiAnswer: null,
      aiNotice:
        'Keyword search completed across your saved records. Configure GEMINI_API_KEY in Settings > Secrets to enable natural-language grounded synthesis.',
      matches: topMatches,
    };
  }

  if (
    userRecords.notes.length === 0 &&
    userRecords.tasks.length === 0 &&
    userRecords.documents.length === 0 &&
    userRecords.decisions.length === 0 &&
    userRecords.reminders.length === 0
  ) {
    return {
      query,
      engine: 'gemini_grounded',
      aiAnswer: 'You do not have any saved notes, tasks, documents, reminders, or decisions yet.',
      aiNotice: null,
      matches: [],
    };
  }

  // Provide strictly the user's top retrieved records (plus compact summaries if few keyword hits)
  const contextPayload = {
    notes: userRecords.notes.slice(0, 20),
    tasks: userRecords.tasks.slice(0, 25),
    documents: userRecords.documents.slice(0, 20),
    decisions: userRecords.decisions.slice(0, 15),
    reminders: userRecords.reminders.slice(0, 15),
  };

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: `User question: "${query}"

Authenticated user's saved records (ONLY source of truth):
${JSON.stringify(contextPayload)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are RecallFlow, a strict personal information recovery assistant. Answer the user query using ONLY the provided authenticated user records. NEVER invent, guess, or extrapolate facts not explicitly present in the records. If the answer is not in the saved records, state clearly: "I could not find that in your saved LifeSync Notes records." Cite the exact record title and module (Note, Task, ProofVault Document, Decision, or Reminder) for every fact you state. Keep the answer concise and direct.',
        },
      })
    );

    return {
      query,
      engine: 'gemini_grounded',
      aiAnswer: (response.text ?? '').trim() || 'No matching information found in your saved records.',
      aiNotice: null,
      matches: topMatches,
    };
  } catch (err) {
    const msg = formatAiError(err);
    return {
      query,
      engine: 'keyword_only',
      aiAnswer: null,
      aiNotice: `AI synthesis temporarily unavailable (${msg}). Showing verified keyword matches across your saved records.`,
      matches: topMatches,
    };
  }
}
