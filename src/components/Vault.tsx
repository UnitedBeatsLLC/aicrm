'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import {
  Key, Link2, Lock, FileText, Box, Plus, Trash2, Eye, EyeOff,
  Copy, Check, X, ShieldCheck,
} from 'lucide-react';

interface Secret {
  id: string;
  category: string;
  label: string;
  metadata: Record<string, string> | null;
  createdAt: string;
  updatedAt: string;
}

interface SecretsResponse {
  secrets: Secret[];
  categories: { value: string; label: string; icon: string }[];
}

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((body as { error?: string })?.error || 'Failed to load vault secrets');
  }
  return body as SecretsResponse;
};

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  api_key: <Key className="w-5 h-5" />,
  oauth: <Link2 className="w-5 h-5" />,
  password: <Lock className="w-5 h-5" />,
  note: <FileText className="w-5 h-5" />,
  other: <Box className="w-5 h-5" />,
};

const CATEGORY_COLORS: Record<string, string> = {
  api_key: 'text-blue-600 bg-blue-50 border-blue-200',
  oauth: 'text-purple-600 bg-purple-50 border-purple-200',
  password: 'text-red-600 bg-red-50 border-red-200',
  note: 'text-green-600 bg-green-50 border-green-200',
  other: 'text-gray-600 bg-gray-50 border-gray-200',
};

export default function Vault() {
  const { data, error, isLoading, mutate } = useSWR<SecretsResponse>('/api/secrets', fetcher);
  const [activeCategory, setActiveCategory] = useState('api_key');
  const [showAdd, setShowAdd] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [revealedValue, setRevealedValue] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    label: '', value: '', url: '', username: '', description: '',
  });

  const secrets = (data?.secrets ?? []).filter((s) => s.category === activeCategory);
  const categories = data?.categories ?? [];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const metadata: Record<string, string> = {};
      if (form.url.trim()) metadata.url = form.url.trim();
      if (form.username.trim()) metadata.username = form.username.trim();
      if (form.description.trim()) metadata.description = form.description.trim();

      const res = await fetch('/api/secrets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: activeCategory,
          label: form.label,
          value: form.value,
          metadata: Object.keys(metadata).length > 0 ? metadata : null,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError((body as { error?: string })?.error || 'Failed to store secret.');
        return;
      }
      setShowAdd(false);
      setForm({ label: '', value: '', url: '', username: '', description: '' });
      mutate();
    } catch {
      setFormError('Network error while saving secret.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReveal = async (secret: Secret) => {
    if (revealed === secret.id) {
      setRevealed(null);
      setRevealedValue('');
      return;
    }
    setActionError(null);
    try {
      const res = await fetch(`/api/secrets/${encodeURIComponent(secret.id)}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError((body as { error?: string })?.error || 'Failed to reveal secret value.');
        return;
      }
      if (typeof body.value !== 'string') {
        setActionError('Secret value unavailable.');
        return;
      }
      setRevealed(secret.id);
      setRevealedValue(body.value);
    } catch {
      setActionError('Network error while revealing secret.');
    }
  };

  const handleCopy = async (secretId: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(secretId);
      setTimeout(() => setCopiedId((prev) => (prev === secretId ? null : prev)), 1500);
    } catch {
      setActionError('Clipboard unavailable in this browser.');
    }
  };

  const handleDelete = async (id: string) => {
    setActionError(null);
    setDeletingId(id);
    try {
      const res = await fetch(`/api/secrets/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError((body as { error?: string })?.error || 'Failed to delete secret.');
        return;
      }
      if (revealed === id) {
        setRevealed(null);
        setRevealedValue('');
      }
      setConfirmDeleteId(null);
      mutate();
    } catch {
      setActionError('Network error while deleting secret.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-emerald-600" />
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Secure Vault</h2>
            <p className="text-xs text-gray-500">
              AES-256-GCM encrypted · keys, OAuth, passwords & notes · values never shown in lists
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowAdd(true);
          }}
          className="flex items-center gap-1 px-3 py-2 bg-emerald-600 text-white rounded-lg text-sm hover:bg-emerald-700"
        >
          <Plus className="w-4 h-4" /> Add Secret
        </button>
      </div>

      {actionError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-medium underline hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => setActiveCategory(cat.value)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm border transition ${
              activeCategory === cat.value
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700 font-medium'
                : 'border-gray-200 bg-surface text-gray-600 hover:bg-gray-50'
            }`}
          >
            {CATEGORY_ICONS[cat.value]}
            {cat.label}
            <span className="text-xs text-gray-400">
              {(data?.secrets ?? []).filter((s) => s.category === cat.value).length}
            </span>
          </button>
        ))}
      </div>

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-add-title"
            className="bg-surface rounded-xl shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 id="vault-add-title" className="font-bold text-lg">
                Add to {categories.find((c) => c.value === activeCategory)?.label || 'Vault'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                title="Close"
                aria-label="Close add secret dialog"
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3">
              <input
                type="text"
                placeholder="Label (e.g., 'Google Gemini', 'Facebook Page', 'Gmail')"
                aria-label="Secret label"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                required
                autoFocus
              />
              <textarea
                placeholder="Secret value (key, token, password, or note)"
                aria-label="Secret value"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                rows={3}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="URL (optional)"
                  aria-label="URL (optional)"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
                <input
                  type="text"
                  placeholder="Username (optional)"
                  aria-label="Username (optional)"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Description (optional)"
                aria-label="Description (optional)"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
              {formError && (
                <p role="alert" className="text-sm text-red-600">{formError}</p>
              )}
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Store Securely'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Secret list */}
      {isLoading ? (
        <div className="text-center text-gray-400 py-8">Loading vault...</div>
      ) : error ? (
        <div role="alert" className="text-center py-8 space-y-2">
          <p className="text-red-600 text-sm">{(error as Error).message}</p>
          <button
            type="button"
            onClick={() => mutate()}
            className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Retry
          </button>
        </div>
      ) : secrets.length === 0 ? (
        <div className="bg-surface border border-gray-200 rounded-xl p-8 text-center text-gray-400 text-sm">
          No secrets in this section. Click &quot;Add Secret&quot; to store one securely.
        </div>
      ) : (
        <div className="space-y-2">
          {secrets.map((secret) => (
            <div
              key={secret.id}
              className="bg-surface border border-gray-200 rounded-xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`p-2 rounded-lg border ${CATEGORY_COLORS[secret.category] || CATEGORY_COLORS.other}`}>
                  {CATEGORY_ICONS[secret.category] || <Box className="w-5 h-5" />}
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-sm text-gray-900 truncate">{secret.label}</p>
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    {secret.metadata?.username && <span>{secret.metadata.username}</span>}
                    {secret.metadata?.url && <span className="truncate">{secret.metadata.url}</span>}
                    <span>· {new Date(secret.updatedAt).toLocaleDateString()}</span>
                  </div>
                  {revealed === secret.id ? (
                    <div className="mt-2 flex items-center gap-2 bg-gray-50 rounded-lg p-2">
                      <code className="text-xs text-gray-700 break-all flex-1">
                        {revealedValue || '••••••••••••'}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(secret.id, revealedValue)}
                        className="p-1 text-gray-400 hover:text-gray-600"
                        title={copiedId === secret.id ? 'Copied' : 'Copy secret value'}
                        aria-label={`Copy ${secret.label}`}
                      >
                        {copiedId === secret.id ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 mt-1">••••••••••••••••</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => handleReveal(secret)}
                  className="p-2 text-gray-400 hover:text-gray-600"
                  title={revealed === secret.id ? 'Hide' : 'Reveal'}
                  aria-label={`${revealed === secret.id ? 'Hide' : 'Reveal'} ${secret.label}`}
                >
                  {revealed === secret.id ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                {confirmDeleteId === secret.id ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={deletingId === secret.id}
                      onClick={() => handleDelete(secret.id)}
                      className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                    >
                      {deletingId === secret.id ? 'Deleting...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === secret.id}
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 text-xs border border-gray-300 rounded hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setConfirmDeleteId(secret.id);
                    }}
                    className="p-2 text-gray-400 hover:text-red-500"
                    title="Delete"
                    aria-label={`Delete ${secret.label}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
