import React, { useMemo, useState } from 'react';
import {
  BellPlus,
  Download,
  Eye,
  FileScan,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { api, fetchAuthorizedBlob } from '../lib/api';
import type {
  DocumentCategory,
  Note,
  Reminder,
  ScreenshotExtractionResult,
  Task,
  VaultDocument,
} from '../types';

interface DocumentsPageProps {
  documents: VaultDocument[];
  onDocumentCreated: (doc: VaultDocument) => void;
  onDocumentUpdated: (doc: VaultDocument) => void;
  onDocumentDeleted: (id: string) => void;
  onCreateNote: (payload: Partial<Note>) => Promise<void>;
  onCreateTask: (payload: Partial<Task>) => Promise<void>;
  onCreateReminder: (payload: Partial<Reminder>) => Promise<void>;
  initialUploadOpen?: boolean;
  onConsumeUploadOpen?: () => void;
}

const DOC_CATEGORIES: DocumentCategory[] = [
  'Bill',
  'Receipt',
  'Certificate',
  'Warranty',
  'Purchase Record',
  'Personal Document',
  'Screenshot',
];

export function DocumentsPage({
  documents,
  onDocumentCreated,
  onDocumentUpdated,
  onDocumentDeleted,
  onCreateNote,
  onCreateTask,
  onCreateReminder,
  initialUploadOpen,
  onConsumeUploadOpen,
}: DocumentsPageProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [warrantyFilter, setWarrantyFilter] = useState<'all' | 'expiring' | 'expired'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(documents[0]?.id || null);

  // Upload / Create form
  const [uploadOpen, setUploadOpen] = useState(Boolean(initialUploadOpen));
  const [name, setName] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('Receipt');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [warrantyExpiry, setWarrantyExpiry] = useState('');
  const [notes, setNotes] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Screenshot AI Extraction state
  const [extractorOpen, setExtractorOpen] = useState(false);
  const [extractFile, setExtractFile] = useState<File | null>(null);
  const [extractTextInput, setExtractTextInput] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extraction, setExtraction] = useState<ScreenshotExtractionResult | null>(null);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewCategory, setReviewCategory] = useState<DocumentCategory>('Screenshot');
  const [reviewAmount, setReviewAmount] = useState('');
  const [reviewDeadline, setReviewDeadline] = useState('');
  const [reviewRawText, setReviewRawText] = useState('');
  const [convertAsNote, setConvertAsNote] = useState(false);
  const [convertAsTask, setConvertAsTask] = useState(false);
  const [convertAsReminder, setConvertAsReminder] = useState(false);

  // Service history add form
  const [serviceDesc, setServiceDesc] = useState('');
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [serviceCost, setServiceCost] = useState('');
  const [serviceProvider, setServiceProvider] = useState('');

  // Preview modal
  const [previewDoc, setPreviewDoc] = useState<VaultDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialUploadOpen) {
      setUploadOpen(true);
      onConsumeUploadOpen?.();
    }
  }, [initialUploadOpen]);

  const todayMs = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00`).getTime();

  const expenseTotals = useMemo(() => {
    let purchaseTotal = 0;
    let serviceTotal = 0;
    for (const d of documents) {
      if (typeof d.amount === 'number') purchaseTotal += d.amount;
      for (const s of d.serviceHistory) serviceTotal += s.cost || 0;
    }
    return { purchaseTotal, serviceTotal, combined: purchaseTotal + serviceTotal };
  }, [documents]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (categoryFilter !== 'All' && d.category !== categoryFilter) return false;
      if (warrantyFilter !== 'all') {
        if (!d.warrantyExpiry) return false;
        const diff = Math.ceil((new Date(`${d.warrantyExpiry}T00:00:00`).getTime() - todayMs) / 86400000);
        if (warrantyFilter === 'expiring' && (diff < 0 || diff > 30)) return false;
        if (warrantyFilter === 'expired' && diff >= 0) return false;
      }
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.notes.toLowerCase().includes(q) ||
        d.extractedText.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [documents, search, categoryFilter, warrantyFilter, todayMs]);

  const selectedDoc = useMemo(
    () => documents.find((d) => d.id === selectedId) || filteredDocs[0] || null,
    [documents, selectedId, filteredDocs]
  );

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('name', name);
      fd.append('category', category);
      if (purchaseDate) fd.append('purchaseDate', purchaseDate);
      if (amount) fd.append('amount', amount);
      fd.append('currency', currency);
      if (warrantyExpiry) fd.append('warrantyExpiry', warrantyExpiry);
      fd.append('notes', notes);
      fd.append('extractedText', extractedText);
      if (file) fd.append('file', file);

      const { document } = await api.createDocument(fd);
      onDocumentCreated(document);
      setSelectedId(document.id);
      setUploadOpen(false);
      setName('');
      setAmount('');
      setWarrantyExpiry('');
      setPurchaseDate('');
      setNotes('');
      setExtractedText('');
      setFile(null);
      setNotice(`Saved "${document.name}" to ProofVault.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRunExtraction(e: React.FormEvent) {
    e.preventDefault();
    setExtracting(true);
    setError(null);
    try {
      const fd = new FormData();
      if (extractFile) fd.append('file', extractFile);
      if (extractTextInput.trim()) fd.append('text', extractTextInput.trim());

      const res = await api.extractScreenshot(fd);
      setExtraction(res);
      setReviewTitle(res.suggestedTitle);
      setReviewCategory(res.category);
      setReviewAmount(res.amount !== null ? String(res.amount) : '');
      setReviewDeadline(res.deadlines[0] && /^\d{4}-\d{2}-\d{2}$/.test(res.deadlines[0]) ? res.deadlines[0] : '');
      setReviewRawText(res.rawText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed.');
    } finally {
      setExtracting(false);
    }
  }

  async function handleConfirmExtractedSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('name', reviewTitle || 'Extracted Document');
      fd.append('category', reviewCategory);
      if (reviewAmount) fd.append('amount', reviewAmount);
      if (reviewDeadline && reviewCategory === 'Warranty') {
        fd.append('warrantyExpiry', reviewDeadline);
      }
      const metaNote = [
        extraction?.names.length ? `Names: ${extraction.names.join(', ')}` : '',
        extraction?.dates.length ? `Dates: ${extraction.dates.join(', ')}` : '',
        extraction?.deadlines.length ? `Deadlines: ${extraction.deadlines.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      fd.append('notes', metaNote);
      fd.append('extractedText', reviewRawText);
      if (extractFile) fd.append('file', extractFile);

      const { document } = await api.createDocument(fd);
      onDocumentCreated(document);
      setSelectedId(document.id);

      const createdExtras: string[] = ['ProofVault document'];
      if (convertAsNote) {
        await onCreateNote({
          title: reviewTitle,
          content: `${metaNote ? `${metaNote}\n\n` : ''}${reviewRawText}`,
          category: 'General',
          tags: ['extracted'],
          linkedDocumentIds: [document.id],
        });
        createdExtras.push('Note');
      }
      if (convertAsTask) {
        const taskTitle = extraction?.suggestedTasks[0]?.title || `Follow up: ${reviewTitle}`;
        await onCreateTask({
          title: taskTitle,
          description: metaNote || reviewRawText.slice(0, 300),
          dueDate: reviewDeadline || null,
          priority: 'high',
          category: 'General',
        });
        createdExtras.push('Task');
      }
      if (convertAsReminder) {
        const remindDate = reviewDeadline || new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
        await onCreateReminder({
          title: `Follow up: ${reviewTitle}`,
          notes: metaNote,
          sourceType: 'document',
          sourceId: document.id,
          remindAt: new Date(`${remindDate}T09:00:00`).toISOString(),
        });
        createdExtras.push('Reminder');
      }

      setExtractorOpen(false);
      setExtraction(null);
      setExtractFile(null);
      setExtractTextInput('');
      setConvertAsNote(false);
      setConvertAsTask(false);
      setConvertAsReminder(false);
      setNotice(`Confirmed & saved: ${createdExtras.join(', ')}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save extracted record.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoc) return;
    const { document } = await api.addServiceHistory(selectedDoc.id, {
      date: serviceDate,
      description: serviceDesc,
      cost: serviceCost ? Number(serviceCost) : 0,
      provider: serviceProvider,
    });
    onDocumentUpdated(document);
    setServiceDesc('');
    setServiceCost('');
    setServiceProvider('');
  }

  async function handleDeleteService(docId: string, entryId: string) {
    const { document } = await api.deleteServiceHistory(docId, entryId);
    onDocumentUpdated(document);
  }

  async function handleCreateExpirationReminder(doc: VaultDocument) {
    if (!doc.warrantyExpiry) return;
    const expiryDate = new Date(`${doc.warrantyExpiry}T09:00:00`);
    const remindDate = new Date(expiryDate.getTime() - 14 * 86400000);
    const targetDate = remindDate.getTime() > Date.now() ? remindDate : new Date(Date.now() + 3600 * 1000);
    await onCreateReminder({
      title: `Warranty expiring: ${doc.name}`,
      notes: `Expires on ${doc.warrantyExpiry}. ${doc.notes}`.trim(),
      sourceType: 'document',
      sourceId: doc.id,
      remindAt: targetDate.toISOString(),
    });
    setNotice(`Created warranty expiration reminder for "${doc.name}".`);
  }

  async function openPreview(doc: VaultDocument) {
    const blob = await fetchAuthorizedBlob(`/api/documents/${doc.id}/file`);
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    setPreviewDoc(doc);
  }

  async function downloadDocFile(doc: VaultDocument) {
    const blob = await fetchAuthorizedBlob(`/api/documents/${doc.id}/file?download=1`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.originalFilename || `${doc.name}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            ProofVault — My Documents
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Organize receipts, warranties, bills, certificates, service logs, and extract text from screenshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setExtractorOpen(true);
              setUploadOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            <FileScan className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <span>Extract Screenshot</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setUploadOpen(true);
              setExtractorOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* Expense Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tracked Purchases &amp; Bills</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            ${expenseTotals.purchaseTotal.toFixed(2)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Repair &amp; Service Costs</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            ${expenseTotals.serviceTotal.toFixed(2)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Documented Expenses</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            ${expenseTotals.combined.toFixed(2)}
          </p>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-300 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Screenshot Extraction Review Panel */}
      {extractorOpen && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Screenshot &amp; Document Information Extraction
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload a screenshot or paste text to extract dates, deadlines, names, and categories. Review and confirm before saving.
              </p>
            </div>
            <button type="button" onClick={() => setExtractorOpen(false)} className="text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleRunExtraction} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Upload Screenshot or File (PNG, JPG, WEBP, PDF, TXT)</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf,text/plain"
                  onChange={(e) => setExtractFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:text-xs file:font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Or Paste Screenshot Text / Context</label>
                <input
                  type="text"
                  value={extractTextInput}
                  onChange={(e) => setExtractTextInput(e.target.value)}
                  placeholder="Optional text if uploading a non-image or testing locally"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={extracting}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-700 text-white text-xs font-medium disabled:opacity-60"
            >
              {extracting ? 'Extracting Information...' : 'Analyze & Extract'}
            </button>
          </form>

          {extraction && (
            <form onSubmit={handleConfirmExtractedSave} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <p>
                  Engine: {extraction.engine === 'gemini' ? 'Gemini Multimodal Vision' : 'Manual Parser Fallback'}
                  {extraction.warning ? ` · ${extraction.warning}` : ''}
                </p>
                {extraction.names.length > 0 && <p>Detected Names/Entities: {extraction.names.join(', ')}</p>}
                {extraction.dates.length > 0 && <p>Detected Dates: {extraction.dates.join(', ')}</p>}
                {extraction.deadlines.length > 0 && <p>Detected Deadlines: {extraction.deadlines.join(', ')}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Review Title</label>
                  <input
                    type="text"
                    required
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={reviewCategory}
                    onChange={(e) => setReviewCategory(e.target.value as DocumentCategory)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {DOC_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Amount / Deadline</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Amount"
                      value={reviewAmount}
                      onChange={(e) => setReviewAmount(e.target.value)}
                      className="w-1/2 px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="date"
                      value={reviewDeadline}
                      onChange={(e) => setReviewDeadline(e.target.value)}
                      className="w-1/2 px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Extracted Text (editable before saving)</label>
                <textarea
                  rows={4}
                  value={reviewRawText}
                  onChange={(e) => setReviewRawText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
                <span className="font-medium">Also convert confirmed extraction into:</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={convertAsNote} onChange={(e) => setConvertAsNote(e.target.checked)} />
                  <span>Note</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={convertAsTask} onChange={(e) => setConvertAsTask(e.target.checked)} />
                  <span>Task</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={convertAsReminder} onChange={(e) => setConvertAsReminder(e.target.checked)} />
                  <span>Reminder</span>
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setExtraction(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
                >
                  {saving ? 'Saving...' : 'Confirm & Save'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Upload Document Form */}
      {uploadOpen && (
        <form
          onSubmit={handleUploadSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Add Document to ProofVault
            </h2>
            <button type="button" onClick={() => setUploadOpen(false)} className="text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Document Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Dell Monitor Purchase Warranty"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {DOC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Purchase / Issue Date</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Amount &amp; Currency</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-2/3 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <input
                  type="text"
                  maxLength={5}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  className="w-1/3 px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Warranty / Expiration Date</label>
              <input
                type="date"
                value={warrantyExpiry}
                onChange={(e) => setWarrantyExpiry(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium mb-1">Attach File (optional, up to 10MB: PNG, JPG, WEBP, PDF, TXT)</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf,text/plain"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:text-xs file:font-medium"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium mb-1">Notes</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Serial numbers, vendor details, or policy terms"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
            >
              {saving ? 'Uploading...' : 'Save Document'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by document category"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="All">All Categories</option>
            {DOC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                ['all', 'All'],
                ['expiring', 'Expiring ≤ 30d'],
                ['expired', 'Expired'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setWarrantyFilter(k)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  warrantyFilter === k
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents or extracted text..."
            className="w-full md:w-72 pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>

      {/* Document List & Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {filteredDocs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No documents found. Upload a bill, receipt, warranty, or screenshot to get started.
            </div>
          ) : (
            filteredDocs.map((doc) => {
              const diffDays = doc.warrantyExpiry
                ? Math.ceil((new Date(`${doc.warrantyExpiry}T00:00:00`).getTime() - todayMs) / 86400000)
                : null;
              const active = selectedDoc?.id === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedId(doc.id)}
                  className={`w-full text-left p-4 transition-colors block ${
                    active ? 'bg-teal-50/70 dark:bg-teal-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{doc.name}</p>
                    {doc.amount !== null && (
                      <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                        {doc.currency} {doc.amount.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{doc.category}</span>
                    {doc.warrantyExpiry && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono tabular-nums ${
                            diffDays !== null && diffDays < 0
                              ? 'text-red-600 dark:text-red-400'
                              : diffDays !== null && diffDays <= 30
                                ? 'text-amber-700 dark:text-amber-400'
                                : ''
                          }`}
                        >
                          {diffDays !== null && diffDays < 0
                            ? `Expired (${doc.warrantyExpiry})`
                            : `Warranty ${doc.warrantyExpiry}`}
                        </span>
                      </>
                    )}
                    {doc.hasFile && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>File attached</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          {selectedDoc ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">{selectedDoc.name}</h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {selectedDoc.category} · Uploaded {selectedDoc.uploadDate.slice(0, 10)}
                    {selectedDoc.purchaseDate ? ` · Purchased ${selectedDoc.purchaseDate}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedDoc.hasFile && (
                    <>
                      <button
                        type="button"
                        onClick={() => openPreview(selectedDoc)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadDocFile(selectedDoc)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    </>
                  )}
                  {selectedDoc.warrantyExpiry && (
                    <button
                      type="button"
                      onClick={() => handleCreateExpirationReminder(selectedDoc)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-700 text-white text-xs font-medium"
                    >
                      <BellPlus className="w-3.5 h-3.5" />
                      <span>Expiration Reminder</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteDocument(selectedDoc.id);
                      onDocumentDeleted(selectedDoc.id);
                    }}
                    aria-label="Delete document"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Amount</span>
                  <p className="mt-0.5 font-mono tabular-nums text-sm font-medium text-slate-900 dark:text-white">
                    {selectedDoc.amount !== null ? `${selectedDoc.currency} ${selectedDoc.amount.toFixed(2)}` : '—'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Warranty Expiry</span>
                  <p className="mt-0.5 font-mono tabular-nums text-sm font-medium text-slate-900 dark:text-white flex items-center gap-1">
                    {selectedDoc.warrantyExpiry ? (
                      <>
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                        <span>{selectedDoc.warrantyExpiry}</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Attachment</span>
                  <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-white truncate">
                    {selectedDoc.originalFilename || 'Metadata only'}
                  </p>
                </div>
              </div>

              {selectedDoc.notes && (
                <div>
                  <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Notes</h3>
                  <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{selectedDoc.notes}</p>
                </div>
              )}

              {selectedDoc.extractedText && (
                <div>
                  <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Extracted / Indexed Text</h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 whitespace-pre-wrap">
                    {selectedDoc.extractedText}
                  </p>
                </div>
              )}

              {/* Service & Repair History */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-slate-500" />
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Repair &amp; Service History
                  </h3>
                </div>

                <form onSubmit={handleAddService} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="date"
                    value={serviceDate}
                    onChange={(e) => setServiceDate(e.target.value)}
                    className="sm:col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    required
                    value={serviceDesc}
                    onChange={(e) => setServiceDesc(e.target.value)}
                    placeholder="Service or repair details"
                    className="sm:col-span-4 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={serviceProvider}
                    onChange={(e) => setServiceProvider(e.target.value)}
                    placeholder="Provider"
                    className="sm:col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={serviceCost}
                    onChange={(e) => setServiceCost(e.target.value)}
                    placeholder="Cost $"
                    className="sm:col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    aria-label="Add service entry"
                    className="sm:col-span-1 px-2.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>

                {selectedDoc.serviceHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">No repair or service logs recorded.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedDoc.serviceHistory.map((entry) => (
                      <li key={entry.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white">{entry.description}</p>
                          <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {entry.date}
                            {entry.provider ? ` · ${entry.provider}` : ''} · ${entry.cost.toFixed(2)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteService(selectedDoc.id, entry.id)}
                          className="text-red-600 p-1 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
              Select a document to view details, warranty tracking, and service logs.
            </div>
          )}
        </div>
      </div>

      {/* Inline File Preview Modal */}
      {previewDoc && previewUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-semibold truncate">{previewDoc.originalFilename || previewDoc.name}</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewUrl);
                  setPreviewUrl(null);
                  setPreviewDoc(null);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
              {previewDoc.mimeType?.startsWith('image/') ? (
                <img src={previewUrl} alt={previewDoc.name} className="max-h-[72vh] object-contain rounded" />
              ) : (
                <iframe src={previewUrl} title={previewDoc.name} className="w-full h-[72vh] rounded bg-white" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
