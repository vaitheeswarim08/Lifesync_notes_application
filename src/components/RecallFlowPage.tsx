import React, { useState } from 'react';
import { ArrowRight, Compass, Database, Search, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import type { AppPage, RecallMatch, RecallResponse } from '../types';

interface RecallFlowPageProps {
  onNavigate: (page: AppPage) => void;
}

const SAMPLE_QUESTIONS = [
  'Where did I save my internship details?',
  'When does my laptop warranty expire?',
  'What tasks did I postpone last week?',
  'Why did I choose this project idea?',
];

export function RecallFlowPage({ onNavigate }: RecallFlowPageProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RecallResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runSearch(q: string) {
    const trimmed = q.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setLoading(true);
    setError(null);
    try {
      const res = await api.recall(trimmed);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'RecallFlow search failed.');
    } finally {
      setLoading(false);
    }
  }

  const targetPageForEntity = (entityType: RecallMatch['entityType']): AppPage => {
    if (entityType === 'note') return 'notes';
    if (entityType === 'task') return 'tasks';
    if (entityType === 'document') return 'documents';
    if (entityType === 'decision') return 'decisions';
    return 'calendar';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          RecallFlow — Information Recovery
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Search across your private notes, tasks, ProofVault documents, extracted screenshots, and Decision Diary.
          Answers are strictly grounded in your saved records.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(query);
        }}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask a natural-language question or enter keywords..."
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap"
        >
          <Compass className="w-4 h-4" />
          <span>{loading ? 'Searching...' : 'Search RecallFlow'}</span>
        </button>
      </form>

      {/* Quick Query Prompts */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">Try asking:</span>
        {SAMPLE_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => runSearch(q)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          {/* AI Synthesis Section — clearly distinguished from raw retrieved records */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-800 dark:text-teal-300">
              <Sparkles className="w-4 h-4" />
              <span>
                {result.engine === 'gemini_grounded'
                  ? 'AI Grounded Synthesis (From Your Saved Records Only)'
                  : 'Keyword Retrieval Mode'}
              </span>
            </div>
            {result.aiAnswer ? (
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {result.aiAnswer}
              </p>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">{result.aiNotice}</p>
            )}
          </section>

          {/* Retrieved Source Records */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-slate-500" />
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Retrieved Source Records ({result.matches.length})
                </h2>
              </div>
            </div>

            {result.matches.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No matching records were found in your private archive for &ldquo;{result.query}&rdquo;.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.matches.map((match) => (
                  <li key={`${match.entityType}-${match.id}`} className="p-5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400">{match.meta}</p>
                      <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{match.title}</h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-3">{match.snippet}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(targetPageForEntity(match.entityType))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
