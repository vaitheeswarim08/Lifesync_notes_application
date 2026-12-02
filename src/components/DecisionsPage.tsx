import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Edit3, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import type { Decision, Note } from '../types';

interface DecisionsPageProps {
  decisions: Decision[];
  notes: Note[];
  onDecisionCreated: (dec: Decision) => void;
  onDecisionUpdated: (dec: Decision) => void;
  onDecisionDeleted: (id: string) => void;
}

export function DecisionsPage({
  decisions,
  notes,
  onDecisionCreated,
  onDecisionUpdated,
  onDecisionDeleted,
}: DecisionsPageProps) {
  const [filter, setFilter] = useState<'all' | 'pending_review' | 'reviewed'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(decisions[0]?.id || null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reason, setReason] = useState('');
  const [alternativesText, setAlternativesText] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [decisionDate, setDecisionDate] = useState(new Date().toISOString().slice(0, 10));
  const [reviewDate, setReviewDate] = useState('');
  const [actualOutcome, setActualOutcome] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [linkedNoteId, setLinkedNoteId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return decisions;
    return decisions.filter((d) => d.status === filter);
  }, [decisions, filter]);

  const selected = useMemo(
    () => decisions.find((d) => d.id === selectedId) || filtered[0] || null,
    [decisions, selectedId, filtered]
  );

  function openCreate() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setReason('');
    setAlternativesText('');
    setExpectedOutcome('');
    setDecisionDate(new Date().toISOString().slice(0, 10));
    setReviewDate('');
    setActualOutcome('');
    setLessonsLearned('');
    setLinkedNoteId('');
    setError(null);
    setFormOpen(true);
  }

  function openEdit(dec: Decision) {
    setEditingId(dec.id);
    setTitle(dec.title);
    setDescription(dec.description);
    setReason(dec.reason);
    setAlternativesText(dec.alternatives.join('\n'));
    setExpectedOutcome(dec.expectedOutcome);
    setDecisionDate(dec.decisionDate);
    setReviewDate(dec.reviewDate || '');
    setActualOutcome(dec.actualOutcome);
    setLessonsLearned(dec.lessonsLearned);
    setLinkedNoteId(dec.linkedNoteId || '');
    setError(null);
    setFormOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const alternatives = alternativesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const payload = {
        title,
        description,
        reason,
        alternatives,
        expectedOutcome,
        decisionDate,
        reviewDate: reviewDate || null,
        actualOutcome,
        lessonsLearned,
        linkedNoteId: linkedNoteId || null,
      };
      if (editingId) {
        const { decision } = await api.updateDecision(editingId, payload);
        onDecisionUpdated(decision);
        setSelectedId(decision.id);
      } else {
        const { decision } = await api.createDecision(payload);
        onDecisionCreated(decision);
        setSelectedId(decision.id);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save decision.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Decision Diary</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Record why important choices were made, compare expected vs. actual outcomes, and capture lessons learned.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Log Decision</span>
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start w-fit">
        {(
          [
            ['all', 'All Decisions'],
            ['pending_review', 'Pending Review'],
            ['reviewed', 'Reviewed'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              filter === val
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {editingId ? 'Review or Edit Decision' : 'Record New Decision'}
            </h2>
            <button type="button" onClick={() => setFormOpen(false)} className="text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Decision Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Choose project architecture stack"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What did you decide?"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Reason for Decision</label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Core rationale and constraints"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Available Alternatives (one per line)</label>
              <textarea
                rows={3}
                value={alternativesText}
                onChange={(e) => setAlternativesText(e.target.value)}
                placeholder="Option A&#10;Option B"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Expected Outcome</label>
              <textarea
                rows={2}
                value={expectedOutcome}
                onChange={(e) => setExpectedOutcome(e.target.value)}
                placeholder="What result do you anticipate?"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Decision Date</label>
                <input
                  type="date"
                  value={decisionDate}
                  onChange={(e) => setDecisionDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Review Date</label>
                <input
                  type="date"
                  value={reviewDate}
                  onChange={(e) => setReviewDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium mb-1">Link to Note (optional)</label>
                <select
                  value={linkedNoteId}
                  onChange={(e) => setLinkedNoteId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">None</option>
                  {notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Actual Outcome (fill when reviewing)</label>
              <textarea
                rows={2}
                value={actualOutcome}
                onChange={(e) => setActualOutcome(e.target.value)}
                placeholder="What actually happened?"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Lessons Learned</label>
              <textarea
                rows={2}
                value={lessonsLearned}
                onChange={(e) => setLessonsLearned(e.target.value)}
                placeholder="What would you repeat or change next time?"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
            >
              {saving ? 'Saving...' : 'Save Decision'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="p-8 text-center">
              <BookOpen className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No decisions logged yet. Record your first decision to track outcomes over time.
              </p>
            </div>
          ) : (
            filtered.map((dec) => {
              const active = selected?.id === dec.id;
              return (
                <button
                  key={dec.id}
                  type="button"
                  onClick={() => setSelectedId(dec.id)}
                  className={`w-full text-left p-4 transition-colors block ${
                    active ? 'bg-teal-50/70 dark:bg-teal-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">{dec.title}</h3>
                    {dec.status === 'reviewed' ? (
                      <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{dec.reason || dec.description}</p>
                  <p className="mt-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Decided {dec.decisionDate}
                    {dec.reviewDate ? ` · Review ${dec.reviewDate}` : ''}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          {selected ? (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">{selected.title}</h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Decision Date {selected.decisionDate}
                    {selected.reviewDate ? ` · Review Date ${selected.reviewDate}` : ''} ·{' '}
                    {selected.status === 'reviewed' ? 'Reviewed' : 'Pending Review'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(selected)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{selected.status === 'reviewed' ? 'Edit' : 'Add Review'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteDecision(selected.id);
                      onDecisionDeleted(selected.id);
                    }}
                    aria-label="Delete decision"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {selected.description && (
                <div>
                  <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Decision Summary</h3>
                  <p className="text-sm text-slate-800 dark:text-slate-200">{selected.description}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Reason for Decision</h3>
                  <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                    {selected.reason || '—'}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Alternatives Considered</h3>
                  {selected.alternatives.length === 0 ? (
                    <p className="text-sm text-slate-500">—</p>
                  ) : (
                    <ul className="list-disc pl-4 text-sm text-slate-800 dark:text-slate-200 space-y-1">
                      {selected.alternatives.map((alt, i) => (
                        <li key={i}>{alt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Expected vs Actual Comparison */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Expected Outcome</h3>
                  <p className="mt-2 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                    {selected.expectedOutcome || 'Not specified'}
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-teal-800 dark:text-teal-300">Actual Outcome</h3>
                  <p className="mt-2 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                    {selected.actualOutcome || 'Pending post-decision review.'}
                  </p>
                </div>
              </div>

              {selected.lessonsLearned && (
                <div>
                  <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Lessons Learned</h3>
                  <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                    {selected.lessonsLearned}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
              Select a decision to compare expected and actual outcomes.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
