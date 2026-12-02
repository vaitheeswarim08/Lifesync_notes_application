import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Edit3,
  Link2,
  Pin,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  ActionSuggestion,
  Decision,
  Note,
  SmartDetectionResult,
  Task,
  VaultDocument,
} from '../types';

interface NotesPageProps {
  notes: Note[];
  tasks: Task[];
  documents: VaultDocument[];
  decisions: Decision[];
  onNoteCreated: (note: Note) => void;
  onNoteUpdated: (note: Note) => void;
  onNoteDeleted: (id: string) => void;
  onCreateTaskFromSuggestion: (payload: {
    title: string;
    dueDate: string | null;
    dueTime: string | null;
    priority: Task['priority'];
    reminderAt: string | null;
    linkedNoteId: string;
  }) => Promise<void>;
  onCreateReminderFromSuggestion: (payload: {
    title: string;
    remindAt: string;
    sourceType: 'note';
    sourceId: string;
  }) => Promise<void>;
  initialComposeOpen?: boolean;
  onConsumeComposeOpen?: () => void;
}

const NOTE_CATEGORIES = ['Personal', 'Career', 'Projects', 'Learning', 'Finance', 'Health', 'General'];

export function NotesPage({
  notes,
  tasks,
  documents,
  decisions,
  onNoteCreated,
  onNoteUpdated,
  onNoteDeleted,
  onCreateTaskFromSuggestion,
  onCreateReminderFromSuggestion,
  initialComposeOpen,
  onConsumeComposeOpen,
}: NotesPageProps) {
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'pinned' | 'favorites' | 'archived'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id || null);

  const [isEditing, setIsEditing] = useState(Boolean(initialComposeOpen));
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Personal');
  const [tagsInput, setTagsInput] = useState('');
  const [linkedTaskIds, setLinkedTaskIds] = useState<string[]>([]);
  const [linkedDocumentIds, setLinkedDocumentIds] = useState<string[]>([]);
  const [linkedDecisionIds, setLinkedDecisionIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Smart Action Detection state
  const [detecting, setDetecting] = useState(false);
  const [detectionResult, setDetectionResult] = useState<SmartDetectionResult | null>(null);
  const [detectionNoteId, setDetectionNoteId] = useState<string | null>(null);
  const [editingSuggestionId, setEditingSuggestionId] = useState<string | null>(null);
  const [suggestionDraftTitle, setSuggestionDraftTitle] = useState('');
  const [suggestionDraftDate, setSuggestionDraftDate] = useState('');

  React.useEffect(() => {
    if (initialComposeOpen) {
      startCreate();
      onConsumeComposeOpen?.();
    }
  }, [initialComposeOpen]);

  const categories = useMemo(() => {
    const set = new Set<string>(['All', ...NOTE_CATEGORIES]);
    notes.forEach((n) => set.add(n.category));
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (filterTab === 'archived' && !n.isArchived) return false;
      if (filterTab !== 'archived' && n.isArchived) return false;
      if (filterTab === 'pinned' && !n.isPinned) return false;
      if (filterTab === 'favorites' && !n.isFavorite) return false;
      if (categoryFilter !== 'All' && n.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, search, filterTab, categoryFilter]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) || filteredNotes[0] || null,
    [notes, selectedId, filteredNotes]
  );

  function startCreate() {
    setEditingNoteId(null);
    setTitle('');
    setContent('');
    setCategory('Personal');
    setTagsInput('');
    setLinkedTaskIds([]);
    setLinkedDocumentIds([]);
    setLinkedDecisionIds([]);
    setError(null);
    setIsEditing(true);
  }

  function startEdit(note: Note) {
    setEditingNoteId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
    setTagsInput(note.tags.join(', '));
    setLinkedTaskIds(note.linkedTaskIds);
    setLinkedDocumentIds(note.linkedDocumentIds);
    setLinkedDecisionIds(note.linkedDecisionIds);
    setError(null);
    setIsEditing(true);
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const payload = {
        title,
        content,
        category,
        tags,
        linkedTaskIds,
        linkedDocumentIds,
        linkedDecisionIds,
      };
      if (editingNoteId) {
        const { note } = await api.updateNote(editingNoteId, payload);
        onNoteUpdated(note);
        setSelectedId(note.id);
      } else {
        const { note } = await api.createNote(payload);
        onNoteCreated(note);
        setSelectedId(note.id);
      }
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleFlag(note: Note, field: 'isPinned' | 'isFavorite' | 'isArchived') {
    const { note: updated } = await api.updateNote(note.id, { [field]: !note[field] });
    onNoteUpdated(updated);
  }

  async function handleDelete(note: Note) {
    await api.deleteNote(note.id);
    onNoteDeleted(note.id);
    if (selectedId === note.id) {
      setSelectedId(null);
    }
  }

  async function handleDetectActions(note: Note, forceManual = false) {
    setDetecting(true);
    setDetectionResult(null);
    setDetectionNoteId(note.id);
    setError(null);
    try {
      const result = await api.detectActions(note.title, note.content, forceManual);
      setDetectionResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Smart action detection failed.');
    } finally {
      setDetecting(false);
    }
  }

  async function confirmSuggestionAsTask(s: ActionSuggestion) {
    if (!detectionNoteId) return;
    await onCreateTaskFromSuggestion({
      title: s.title,
      dueDate: s.dueDate,
      dueTime: s.dueTime,
      priority: s.priority,
      reminderAt: s.remindAt,
      linkedNoteId: detectionNoteId,
    });
    setDetectionResult((prev) =>
      prev ? { ...prev, suggestions: prev.suggestions.filter((item) => item.id !== s.id) } : null
    );
  }

  async function confirmSuggestionAsReminder(s: ActionSuggestion) {
    if (!detectionNoteId) return;
    const remindAt =
      s.remindAt ||
      (s.dueDate ? `${s.dueDate}T09:00:00.000Z` : new Date(Date.now() + 24 * 3600 * 1000).toISOString());
    await onCreateReminderFromSuggestion({
      title: s.title,
      remindAt,
      sourceType: 'note',
      sourceId: detectionNoteId,
    });
    setDetectionResult((prev) =>
      prev ? { ...prev, suggestions: prev.suggestions.filter((item) => item.id !== s.id) } : null
    );
  }

  function rejectSuggestion(id: string) {
    setDetectionResult((prev) =>
      prev ? { ...prev, suggestions: prev.suggestions.filter((item) => item.id !== id) } : null
    );
  }

  function toggleSelection(list: string[], id: string, setter: (v: string[]) => void) {
    setter(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">My Notes</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Organize notes, link related tasks and documents, and detect actionable deadlines.
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          {(['all', 'pinned', 'favorites', 'archived'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterTab(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                filterTab === tab
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab === 'all' ? 'Active Notes' : tab}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, content, or tags..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter notes by category"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Split View: List + Detail/Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Note List */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {filteredNotes.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No matching notes</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create a note or adjust your search and filter settings.
              </p>
            </div>
          ) : (
            filteredNotes.map((note) => {
              const active = !isEditing && selectedNote?.id === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setSelectedId(note.id);
                  }}
                  className={`w-full text-left p-4 transition-colors block ${
                    active ? 'bg-teal-50/70 dark:bg-teal-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                      {note.title}
                    </h3>
                    <div className="flex items-center gap-1.5 shrink-0 text-slate-400">
                      {note.isPinned && <Pin className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />}
                      {note.isFavorite && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {note.content || 'No content'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{note.category}</span>
                    {note.tags.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{note.tags.slice(0, 3).map((t) => `#${t}`).join(' ')}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{note.updatedAt.slice(0, 10)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Detail or Editor Pane */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          {isEditing ? (
            <form onSubmit={handleSaveNote} className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {editingNoteId ? 'Edit Note' : 'Create Note'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Q4 Project Milestones & Deliverables"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    {NOTE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="deadline, report, university"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Note Content
                </label>
                <textarea
                  rows={8}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write details, meeting notes, or deadlines (e.g., Submit the project report on December 10)..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              {/* Link to Tasks, Documents, Decisions */}
              {(tasks.length > 0 || documents.length > 0 || decisions.length > 0) && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Link Related Records
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="space-y-1 max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                      <p className="font-medium text-slate-500">Tasks</p>
                      {tasks.length === 0 ? (
                        <p className="text-slate-400">None</p>
                      ) : (
                        tasks.slice(0, 10).map((t) => (
                          <label key={t.id} className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={linkedTaskIds.includes(t.id)}
                              onChange={() => toggleSelection(linkedTaskIds, t.id, setLinkedTaskIds)}
                            />
                            <span className="truncate">{t.title}</span>
                          </label>
                        ))
                      )}
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                      <p className="font-medium text-slate-500">Documents</p>
                      {documents.length === 0 ? (
                        <p className="text-slate-400">None</p>
                      ) : (
                        documents.slice(0, 10).map((d) => (
                          <label key={d.id} className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={linkedDocumentIds.includes(d.id)}
                              onChange={() => toggleSelection(linkedDocumentIds, d.id, setLinkedDocumentIds)}
                            />
                            <span className="truncate">{d.name}</span>
                          </label>
                        ))
                      )}
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                      <p className="font-medium text-slate-500">Decisions</p>
                      {decisions.length === 0 ? (
                        <p className="text-slate-400">None</p>
                      ) : (
                        decisions.slice(0, 10).map((dec) => (
                          <label key={dec.id} className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={linkedDecisionIds.includes(dec.id)}
                              onChange={() => toggleSelection(linkedDecisionIds, dec.id, setLinkedDecisionIds)}
                            />
                            <span className="truncate">{dec.title}</span>
                          </label>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-medium"
                >
                  {saving ? 'Saving...' : editingNoteId ? 'Save Changes' : 'Create Note'}
                </button>
              </div>
            </form>
          ) : selectedNote ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {selectedNote.title}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{selectedNote.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Created {selectedNote.createdAt.slice(0, 10)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Modified {selectedNote.updatedAt.slice(0, 10)}</span>
                    {selectedNote.tags.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{selectedNote.tags.map((t) => `#${t}`).join(' ')}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFlag(selectedNote, 'isPinned')}
                    title={selectedNote.isPinned ? 'Unpin note' : 'Pin note'}
                    className={`p-2 rounded-lg border text-xs transition-colors ${
                      selectedNote.isPinned
                        ? 'border-teal-600 text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlag(selectedNote, 'isFavorite')}
                    title={selectedNote.isFavorite ? 'Remove favorite' : 'Favorite note'}
                    className={`p-2 rounded-lg border text-xs transition-colors ${
                      selectedNote.isFavorite
                        ? 'border-amber-500 text-amber-600 bg-amber-50 dark:bg-amber-950/40'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Star className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlag(selectedNote, 'isArchived')}
                    title={selectedNote.isArchived ? 'Unarchive note' : 'Archive note'}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(selectedNote)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedNote)}
                    aria-label="Delete note"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {selectedNote.content || 'This note has no body text yet.'}
              </div>

              {/* Linked Entities Summary */}
              {(selectedNote.linkedTaskIds.length > 0 ||
                selectedNote.linkedDocumentIds.length > 0 ||
                selectedNote.linkedDecisionIds.length > 0) && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Linked Records</span>
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
                    {selectedNote.linkedTaskIds.map((tid) => {
                      const t = tasks.find((item) => item.id === tid);
                      return t ? <p key={tid}>Task: {t.title} ({t.status})</p> : null;
                    })}
                    {selectedNote.linkedDocumentIds.map((did) => {
                      const d = documents.find((item) => item.id === did);
                      return d ? <p key={did}>Document: {d.name} ({d.category})</p> : null;
                    })}
                    {selectedNote.linkedDecisionIds.map((decId) => {
                      const dec = decisions.find((item) => item.id === decId);
                      return dec ? <p key={decId}>Decision: {dec.title}</p> : null;
                    })}
                  </div>
                </div>
              )}

              {/* Smart Action Detection Panel */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Smart Action Detection
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Detect tasks, deadlines, and reminders from this note. Nothing is added until you confirm.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={detecting}
                      onClick={() => handleDetectActions(selectedNote, true)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                    >
                      Manual Rule Scan
                    </button>
                    <button
                      type="button"
                      disabled={detecting}
                      onClick={() => handleDetectActions(selectedNote, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-800 text-white text-xs font-medium disabled:opacity-60 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{detecting ? 'Analyzing...' : 'Detect Actions (AI)'}</span>
                    </button>
                  </div>
                </div>

                {detectionResult && detectionNoteId === selectedNote.id && (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Source: {detectionResult.engine === 'gemini' ? 'Gemini AI Analysis' : 'Manual Rule Parser'}
                      {detectionResult.note ? ` · ${detectionResult.note}` : ''}
                    </p>

                    {detectionResult.suggestions.length === 0 ? (
                      <p className="text-xs text-slate-600 dark:text-slate-400 py-2">
                        No actionable deadlines or task items were detected in this note.
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {detectionResult.suggestions.map((s) => (
                          <li
                            key={s.id}
                            className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 space-y-2"
                          >
                            {editingSuggestionId === s.id ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={suggestionDraftTitle}
                                  onChange={(e) => setSuggestionDraftTitle(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                />
                                <div className="flex items-center gap-2">
                                  <input
                                    type="date"
                                    value={suggestionDraftDate}
                                    onChange={(e) => setSuggestionDraftDate(e.target.value)}
                                    className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDetectionResult((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              suggestions: prev.suggestions.map((item) =>
                                                item.id === s.id
                                                  ? {
                                                      ...item,
                                                      title: suggestionDraftTitle || item.title,
                                                      dueDate: suggestionDraftDate || null,
                                                    }
                                                  : item
                                              ),
                                            }
                                          : null
                                      );
                                      setEditingSuggestionId(null);
                                    }}
                                    className="px-2.5 py-1.5 rounded bg-teal-700 text-white text-xs font-medium"
                                  >
                                    Apply Edit
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-medium text-slate-900 dark:text-white">{s.title}</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                      {s.dueDate ? `Due ${s.dueDate}` : 'No explicit date'} · {s.priority} priority
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-1 italic">
                                      From: &ldquo;{s.sourceSentence}&rdquo;
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => confirmSuggestionAsTask(s)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>Confirm Task</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => confirmSuggestionAsReminder(s)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                                  >
                                    <span>Confirm Reminder</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingSuggestionId(s.id);
                                      setSuggestionDraftTitle(s.title);
                                      setSuggestionDraftDate(s.dueDate || '');
                                    }}
                                    className="px-2.5 py-1.5 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:underline"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => rejectSuggestion(s.id)}
                                    className="px-2.5 py-1.5 rounded-md text-xs text-red-600 hover:underline"
                                  >
                                    Reject
                                  </button>
                                </div>
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-16 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Select a note or create a new one</p>
              <button
                type="button"
                onClick={startCreate}
                className="mt-4 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
              >
                Create First Note
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
