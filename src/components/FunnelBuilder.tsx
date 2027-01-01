"use client";

import { useCallback, useEffect, useState } from "react";
import useSWR from "swr";
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { can } from "@/lib/auth/permissions";
import { withBasePath } from "@/lib/base-path";
import {
  buildLandingPageTemplate,
  LANDING_PAGE_TEMPLATES,
  LANDING_PAGE_TEMPLATE_KEYS,
  normalizePageSlug,
  type LandingPageContent,
  type LandingPageTemplateKey,
} from "@/lib/funnels/landing-page";

type LandingPageItem = {
  id: string;
  name: string;
  slug: string;
  published: boolean;
  content: LandingPageContent;
};

type FunnelStats = {
  totalPages: number;
  publishedPages: number;
  capturedLeads: number;
};

type FunnelItem = {
  id: string;
  name: string;
  domain: string | null;
  pages: LandingPageItem[];
  stats?: FunnelStats;
};

type FunnelSummary = {
  totalFunnels: number;
  totalPages: number;
  publishedPages: number;
  capturedLeads: number;
};

type SessionUser = {
  role?: string;
};

interface PageFormState {
  template: LandingPageTemplateKey;
  name: string;
  slug: string;
  headline: string;
  subheadline: string;
  body: string;
  propertyAddress: string;
  price: string;
  imageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  leadCaptureEnabled: boolean;
  published: boolean;
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.error === "string" && body.error.trim()) return body.error;
  } catch {
    // Non-JSON error response
  }
  return fallback;
}

const sessionFetcher = async (url: string): Promise<SessionUser> => {
  const res = await fetch(url);
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as SessionUser;
};

function defaultPageForm(template: LandingPageTemplateKey = "single-property"): PageFormState {
  const preset = LANDING_PAGE_TEMPLATES[template];
  const content = buildLandingPageTemplate(template);
  return {
    template,
    name: preset.defaultName,
    slug: preset.defaultSlug,
    headline: content.headline,
    subheadline: content.subheadline,
    body: content.body,
    propertyAddress: content.propertyAddress ?? "",
    price: content.price ?? "",
    imageUrl: content.imageUrl ?? "",
    ctaLabel: content.ctaLabel,
    ctaUrl: content.ctaUrl ?? "",
    leadCaptureEnabled: content.leadCaptureEnabled,
    published: false,
  };
}

function pageToForm(page: LandingPageItem): PageFormState {
  const c = page.content;
  return {
    template: "custom",
    name: page.name,
    slug: normalizePageSlug(page.slug) || page.slug,
    headline: c.headline,
    subheadline: c.subheadline,
    body: c.body,
    propertyAddress: c.propertyAddress ?? "",
    price: c.price ?? "",
    imageUrl: c.imageUrl ?? "",
    ctaLabel: c.ctaLabel,
    ctaUrl: c.ctaUrl ?? "",
    leadCaptureEnabled: c.leadCaptureEnabled,
    published: page.published,
  };
}

export default function FunnelBuilder({ tenantId }: { tenantId: string }) {
  const { data: user } = useSWR<SessionUser>("/api/auth/me", sessionFetcher, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });
  const role = user?.role;
  const canCreate = !role || can(role, "workflows", "create");
  const canUpdate = !role || can(role, "workflows", "update");
  const canDelete = !role || can(role, "workflows", "delete");

  const [funnels, setFunnels] = useState<FunnelItem[]>([]);
  const [summary, setSummary] = useState<FunnelSummary>({
    totalFunnels: 0,
    totalPages: 0,
    publishedPages: 0,
    capturedLeads: 0,
  });

  const [newFunnelName, setNewFunnelName] = useState("");
  const [newFunnelDomain, setNewFunnelDomain] = useState("");
  const [newFunnelTemplate, setNewFunnelTemplate] = useState<LandingPageTemplateKey>("single-property");

  const [isFetching, setIsFetching] = useState(true);
  const [isCreatingFunnel, setIsCreatingFunnel] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [copiedPageId, setCopiedPageId] = useState<string | null>(null);

  // Funnel edit / delete confirm state
  const [editingFunnelId, setEditingFunnelId] = useState<string | null>(null);
  const [editFunnelName, setEditFunnelName] = useState("");
  const [editFunnelDomain, setEditFunnelDomain] = useState("");
  const [confirmDeleteFunnelId, setConfirmDeleteFunnelId] = useState<string | null>(null);

  // Add page state per funnel
  const [addingPageFunnelId, setAddingPageFunnelId] = useState<string | null>(null);
  const [addPageForm, setAddPageForm] = useState<PageFormState>(() => defaultPageForm("single-property"));

  // Edit page state
  const [editingPage, setEditingPage] = useState<{ funnelId: string; pageId: string } | null>(null);
  const [editPageForm, setEditPageForm] = useState<PageFormState>(() => defaultPageForm("custom"));
  const [confirmDeletePageId, setConfirmDeletePageId] = useState<string | null>(null);

  const fetchFunnels = useCallback(async () => {
    setIsFetching(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/funnels?tenantId=${encodeURIComponent(tenantId)}`);
      if (!res.ok) {
        setLoadError(await readError(res, "Failed to load funnels."));
        return;
      }
      const data = await res.json().catch(() => ({}));
      const list = Array.isArray(data?.funnels) ? (data.funnels as FunnelItem[]) : [];
      setFunnels(list);
      if (data?.summary && typeof data.summary === "object") {
        setSummary({
          totalFunnels: Number(data.summary.totalFunnels) || list.length,
          totalPages: Number(data.summary.totalPages) || 0,
          publishedPages: Number(data.summary.publishedPages) || 0,
          capturedLeads: Number(data.summary.capturedLeads) || 0,
        });
      } else {
        setSummary({
          totalFunnels: list.length,
          totalPages: list.reduce((acc, f) => acc + (f.pages?.length ?? 0), 0),
          publishedPages: list.reduce(
            (acc, f) => acc + (f.pages?.filter((p) => p.published).length ?? 0),
            0
          ),
          capturedLeads: list.reduce((acc, f) => acc + (f.stats?.capturedLeads ?? 0), 0),
        });
      }
    } catch {
      setLoadError("Network error while loading funnels.");
    } finally {
      setIsFetching(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void fetchFunnels();
  }, [fetchFunnels]);

  const handleCreateFunnel = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newFunnelName.trim();
    if (!trimmedName) return;

    setIsCreatingFunnel(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch("/api/funnels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          name: trimmedName,
          domain: newFunnelDomain.trim() || null,
          template: newFunnelTemplate,
        }),
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to create funnel."));
        return;
      }
      setNewFunnelName("");
      setNewFunnelDomain("");
      setActionNotice(`Created funnel "${trimmedName}".`);
      await fetchFunnels();
    } catch {
      setActionError("Network error while creating funnel.");
    } finally {
      setIsCreatingFunnel(false);
    }
  };

  const startEditFunnel = (funnel: FunnelItem) => {
    setActionError(null);
    setActionNotice(null);
    setEditingFunnelId(funnel.id);
    setEditFunnelName(funnel.name);
    setEditFunnelDomain(funnel.domain ?? "");
  };

  const handleSaveFunnel = async (funnelId: string) => {
    const trimmedName = editFunnelName.trim();
    if (!trimmedName) {
      setActionError("Funnel name cannot be empty.");
      return;
    }
    setBusyKey(`funnel-save-${funnelId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/funnels/${encodeURIComponent(funnelId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          name: trimmedName,
          domain: editFunnelDomain.trim() ? editFunnelDomain.trim() : null,
        }),
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to update funnel."));
        return;
      }
      setEditingFunnelId(null);
      setActionNotice("Funnel updated.");
      await fetchFunnels();
    } catch {
      setActionError("Network error while updating funnel.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteFunnel = async (funnel: FunnelItem) => {
    setBusyKey(`funnel-del-${funnel.id}`);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(
        `/api/funnels/${encodeURIComponent(funnel.id)}?tenantId=${encodeURIComponent(tenantId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        setActionError(await readError(res, "Failed to delete funnel."));
        return;
      }
      setConfirmDeleteFunnelId(null);
      setActionNotice(`Deleted funnel "${funnel.name}".`);
      await fetchFunnels();
    } catch {
      setActionError("Network error while deleting funnel.");
    } finally {
      setBusyKey(null);
    }
  };

  const openAddPage = (funnelId: string) => {
    setActionError(null);
    setActionNotice(null);
    setEditingPage(null);
    setAddingPageFunnelId(funnelId);
    setAddPageForm(defaultPageForm("single-property"));
  };

  const handleAddPage = async (funnelId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!addPageForm.name.trim()) {
      setActionError("Page name is required.");
      return;
    }
    setBusyKey(`page-add-${funnelId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/funnels/${encodeURIComponent(funnelId)}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          name: addPageForm.name.trim(),
          slug: addPageForm.slug.trim() || undefined,
          published: addPageForm.published,
          content: {
            headline: addPageForm.headline.trim(),
            subheadline: addPageForm.subheadline.trim(),
            body: addPageForm.body.trim(),
            propertyAddress: addPageForm.propertyAddress.trim() || null,
            price: addPageForm.price.trim() || null,
            imageUrl: addPageForm.imageUrl.trim() || null,
            ctaLabel: addPageForm.ctaLabel.trim() || "Request Info",
            ctaUrl: addPageForm.ctaUrl.trim() || null,
            leadCaptureEnabled: addPageForm.leadCaptureEnabled,
          },
        }),
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to add landing page."));
        return;
      }
      setAddingPageFunnelId(null);
      setActionNotice(`Added page "${addPageForm.name.trim()}".`);
      await fetchFunnels();
    } catch {
      setActionError("Network error while adding landing page.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleTogglePublish = async (funnelId: string, page: LandingPageItem) => {
    const nextPublished = !page.published;
    setBusyKey(`page-pub-${page.id}`);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(
        `/api/funnels/${encodeURIComponent(funnelId)}/pages/${encodeURIComponent(page.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tenantId, published: nextPublished }),
        }
      );
      if (!res.ok) {
        setActionError(await readError(res, "Failed to update publish status."));
        return;
      }
      setActionNotice(nextPublished ? `Published "${page.name}".` : `Moved "${page.name}" to draft.`);
      await fetchFunnels();
    } catch {
      setActionError("Network error while updating page status.");
    } finally {
      setBusyKey(null);
    }
  };

  const startEditPage = (funnelId: string, page: LandingPageItem) => {
    setActionError(null);
    setActionNotice(null);
    setAddingPageFunnelId(null);
    setEditingPage({ funnelId, pageId: page.id });
    setEditPageForm(pageToForm(page));
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    if (!editPageForm.name.trim()) {
      setActionError("Page name is required.");
      return;
    }
    setBusyKey(`page-save-${editingPage.pageId}`);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(
        `/api/funnels/${encodeURIComponent(editingPage.funnelId)}/pages/${encodeURIComponent(editingPage.pageId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantId,
            name: editPageForm.name.trim(),
            slug: editPageForm.slug.trim() || undefined,
            published: editPageForm.published,
            content: {
              headline: editPageForm.headline.trim(),
              subheadline: editPageForm.subheadline.trim(),
              body: editPageForm.body.trim(),
              propertyAddress: editPageForm.propertyAddress.trim() || null,
              price: editPageForm.price.trim() || null,
              imageUrl: editPageForm.imageUrl.trim() || null,
              ctaLabel: editPageForm.ctaLabel.trim() || "Request Info",
              ctaUrl: editPageForm.ctaUrl.trim() || null,
              leadCaptureEnabled: editPageForm.leadCaptureEnabled,
            },
          }),
        }
      );
      if (!res.ok) {
        setActionError(await readError(res, "Failed to save landing page."));
        return;
      }
      setEditingPage(null);
      setActionNotice(`Saved "${editPageForm.name.trim()}".`);
      await fetchFunnels();
    } catch {
      setActionError("Network error while saving landing page.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeletePage = async (funnelId: string, page: LandingPageItem) => {
    setBusyKey(`page-del-${page.id}`);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch(
        `/api/funnels/${encodeURIComponent(funnelId)}/pages/${encodeURIComponent(page.id)}?tenantId=${encodeURIComponent(tenantId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        setActionError(await readError(res, "Failed to delete landing page."));
        return;
      }
      setConfirmDeletePageId(null);
      if (editingPage?.pageId === page.id) setEditingPage(null);
      setActionNotice(`Deleted page "${page.name}".`);
      await fetchFunnels();
    } catch {
      setActionError("Network error while deleting landing page.");
    } finally {
      setBusyKey(null);
    }
  };

  const publicPagePath = (funnelId: string, slug: string) => {
    const clean = normalizePageSlug(slug) || "home";
    return withBasePath(`/p/${encodeURIComponent(funnelId)}/${encodeURIComponent(clean)}`);
  };

  const handleCopyPublicLink = async (funnelId: string, page: LandingPageItem) => {
    setActionError(null);
    const fullUrl = `${window.location.origin}${publicPagePath(funnelId, page.slug)}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedPageId(page.id);
      setTimeout(() => setCopiedPageId((prev) => (prev === page.id ? null : prev)), 2000);
    } catch {
      setActionError("Unable to copy public page link to clipboard.");
    }
  };

  const renderPageFields = (
    form: PageFormState,
    setForm: React.Dispatch<React.SetStateAction<PageFormState>>,
    idPrefix: string,
    includeTemplatePicker: boolean
  ) => (
    <div className="space-y-3">
      {includeTemplatePicker && (
        <div>
          <label htmlFor={`${idPrefix}-template`} className="block text-xs font-medium text-gray-700 mb-1">
            Template preset
          </label>
          <select
            id={`${idPrefix}-template`}
            value={form.template}
            onChange={(e) => {
              const key = e.target.value as LandingPageTemplateKey;
              setForm(defaultPageForm(key));
            }}
            className="w-full sm:w-64 rounded-lg border border-gray-300 px-3 py-1.5 text-sm bg-white"
          >
            {LANDING_PAGE_TEMPLATE_KEYS.map((key) => (
              <option key={key} value={key}>
                {LANDING_PAGE_TEMPLATES[key].label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${idPrefix}-name`} className="block text-xs font-medium text-gray-700 mb-1">
            Page name *
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="e.g. 123 Main St Property Site"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-slug`} className="block text-xs font-medium text-gray-700 mb-1">
            URL slug
          </label>
          <input
            id={`${idPrefix}-slug`}
            type="text"
            value={form.slug}
            onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="e.g. 123-main-st"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${idPrefix}-headline`} className="block text-xs font-medium text-gray-700 mb-1">
            Headline
          </label>
          <input
            id={`${idPrefix}-headline`}
            type="text"
            value={form.headline}
            onChange={(e) => setForm((p) => ({ ...p, headline: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="e.g. 123 Main St, Detroit, MI"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-subheadline`} className="block text-xs font-medium text-gray-700 mb-1">
            Subheadline
          </label>
          <input
            id={`${idPrefix}-subheadline`}
            type="text"
            value={form.subheadline}
            onChange={(e) => setForm((p) => ({ ...p, subheadline: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="e.g. 4 bed · 3 bath · Private tours available"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${idPrefix}-address`} className="block text-xs font-medium text-gray-700 mb-1">
            Property address (optional)
          </label>
          <input
            id={`${idPrefix}-address`}
            type="text"
            value={form.propertyAddress}
            onChange={(e) => setForm((p) => ({ ...p, propertyAddress: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="123 Main St, Detroit, MI 48201"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-price`} className="block text-xs font-medium text-gray-700 mb-1">
            Listing price (optional)
          </label>
          <input
            id={`${idPrefix}-price`}
            type="text"
            value={form.price}
            onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="$349,000"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${idPrefix}-image`} className="block text-xs font-medium text-gray-700 mb-1">
            Hero image URL (optional)
          </label>
          <input
            id={`${idPrefix}-image`}
            type="url"
            value={form.imageUrl}
            onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="https://..."
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-cta-label`} className="block text-xs font-medium text-gray-700 mb-1">
            Call-to-action label
          </label>
          <input
            id={`${idPrefix}-cta-label`}
            type="text"
            value={form.ctaLabel}
            onChange={(e) => setForm((p) => ({ ...p, ctaLabel: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="Schedule a Showing"
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-body`} className="block text-xs font-medium text-gray-700 mb-1">
          Description
        </label>
        <textarea
          id={`${idPrefix}-body`}
          rows={3}
          value={form.body}
          onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
          className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
          placeholder="Share property highlights, open house hours, or seller/buyer details..."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
        <div>
          <label htmlFor={`${idPrefix}-cta-url`} className="block text-xs font-medium text-gray-700 mb-1">
            External CTA URL (optional, when lead form disabled)
          </label>
          <input
            id={`${idPrefix}-cta-url`}
            type="url"
            value={form.ctaUrl}
            onChange={(e) => setForm((p) => ({ ...p, ctaUrl: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
            placeholder="https://..."
          />
        </div>
        <div className="flex flex-wrap items-center gap-4 py-1">
          <label className="inline-flex items-center gap-2 text-xs text-gray-700">
            <input
              type="checkbox"
              checked={form.leadCaptureEnabled}
              onChange={(e) => setForm((p) => ({ ...p, leadCaptureEnabled: e.target.checked }))}
            />
            Enable lead capture form
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-gray-700">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm((p) => ({ ...p, published: e.target.checked }))}
            />
            Published live
          </label>
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 bg-white rounded-xl border border-gray-200 shadow-sm space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Funnel &amp; Single-Property Site Builder</h2>
          <p className="text-sm text-gray-600 mt-1">
            Build single-property websites, open house sign-in pages, and lead capture funnels with live public links.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchFunnels()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {isFetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          Refresh
        </button>
      </div>

      {!canCreate && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          Read-only access. Only administrators and brokerage owners can create, edit, publish, or delete funnels and landing pages.
        </div>
      )}

      {/* Real DB summary counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
          <div className="text-xs text-gray-500">Funnels</div>
          <div className="text-xl font-semibold text-gray-900 mt-0.5">{summary.totalFunnels}</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
          <div className="text-xs text-gray-500">Landing Pages</div>
          <div className="text-xl font-semibold text-gray-900 mt-0.5">{summary.totalPages}</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
          <div className="text-xs text-gray-500">Published Live</div>
          <div className="text-xl font-semibold text-green-700 mt-0.5">{summary.publishedPages}</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
          <div className="text-xs text-gray-500">Captured Leads</div>
          <div className="text-xl font-semibold text-blue-700 mt-0.5">{summary.capturedLeads}</div>
        </div>
      </div>

      {canCreate && (
        <form onSubmit={handleCreateFunnel} className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
          <div className="text-sm font-medium text-gray-900">Create a funnel or single-property site</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newFunnelName}
              onChange={(e) => setNewFunnelName(e.target.value)}
              placeholder="e.g., 123 Main St Listing Site"
              aria-label="Funnel name"
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              disabled={isCreatingFunnel}
            />
            <input
              type="text"
              value={newFunnelDomain}
              onChange={(e) => setNewFunnelDomain(e.target.value)}
              placeholder="Custom domain (optional, e.g. 123main.com)"
              aria-label="Custom funnel domain"
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              disabled={isCreatingFunnel}
            />
            <select
              value={newFunnelTemplate}
              onChange={(e) => setNewFunnelTemplate(e.target.value as LandingPageTemplateKey)}
              aria-label="Starter template"
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              disabled={isCreatingFunnel}
            >
              {LANDING_PAGE_TEMPLATE_KEYS.map((key) => (
                <option key={key} value={key}>
                  {LANDING_PAGE_TEMPLATES[key].label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={isCreatingFunnel || !newFunnelName.trim()}
              title={!newFunnelName.trim() ? "Enter a funnel name first" : "Create funnel"}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {isCreatingFunnel ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {isCreatingFunnel ? "Creating..." : "Create Funnel"}
            </button>
          </div>
        </form>
      )}

      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 flex items-center justify-between gap-3">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="text-red-500 hover:text-red-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionNotice && (
        <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800 flex items-center justify-between gap-3">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Dismiss notice"
            className="text-green-600 hover:text-green-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void fetchFunnels()}
            className="shrink-0 rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {isFetching && funnels.length === 0 && !loadError ? (
        <div className="flex items-center gap-2 text-sm text-gray-500 py-6">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading funnels...
        </div>
      ) : loadError ? null : funnels.length === 0 ? (
        <p className="text-sm text-gray-500 italic">
          No funnels created yet.{" "}
          {canCreate ? "Enter a name above to create your first single-property site or lead capture funnel." : ""}
        </p>
      ) : (
        <div className="space-y-4">
          {funnels.map((funnel) => {
            const isEditingFunnel = editingFunnelId === funnel.id;
            const isAddingPage = addingPageFunnelId === funnel.id;
            const funnelStats = funnel.stats ?? {
              totalPages: funnel.pages.length,
              publishedPages: funnel.pages.filter((p) => p.published).length,
              capturedLeads: 0,
            };

            return (
              <div
                key={funnel.id}
                className="p-4 border border-gray-200 rounded-xl bg-gray-50 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {isEditingFunnel ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={editFunnelName}
                        onChange={(e) => setEditFunnelName(e.target.value)}
                        aria-label="Edit funnel name"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
                      />
                      <input
                        type="text"
                        value={editFunnelDomain}
                        onChange={(e) => setEditFunnelDomain(e.target.value)}
                        placeholder="Custom domain (leave blank to clear)"
                        aria-label="Edit funnel domain"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-gray-900">{funnel.name}</h3>
                        {funnel.domain ? (
                          <span className="inline-flex items-center gap-1 text-xs text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded">
                            <Globe className="w-3 h-3" aria-hidden="true" />
                            {funnel.domain}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-500">Platform hosted</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">
                        {funnelStats.totalPages} {funnelStats.totalPages === 1 ? "page" : "pages"} ·{" "}
                        {funnelStats.publishedPages} published · {funnelStats.capturedLeads} captured{" "}
                        {funnelStats.capturedLeads === 1 ? "lead" : "leads"}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {isEditingFunnel ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleSaveFunnel(funnel.id)}
                          disabled={busyKey === `funnel-save-${funnel.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {busyKey === `funnel-save-${funnel.id}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingFunnelId(null)}
                          className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        {canCreate && (
                          <button
                            type="button"
                            onClick={() => (isAddingPage ? setAddingPageFunnelId(null) : openAddPage(funnel.id))}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add Page / Property Site
                          </button>
                        )}
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => startEditFunnel(funnel)}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                        )}
                        {canDelete && (
                          confirmDeleteFunnelId === funnel.id ? (
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1">
                              <span className="text-xs text-red-700">Delete funnel &amp; pages?</span>
                              <button
                                type="button"
                                onClick={() => void handleDeleteFunnel(funnel)}
                                disabled={busyKey === `funnel-del-${funnel.id}`}
                                className="rounded bg-red-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                              >
                                {busyKey === `funnel-del-${funnel.id}` ? "Deleting..." : "Yes, delete"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFunnelId(null)}
                                className="text-xs text-red-700 hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFunnelId(funnel.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )
                        )}
                      </>
                    )}
                  </div>
                </div>

                {isAddingPage && (
                  <form
                    onSubmit={(e) => void handleAddPage(funnel.id, e)}
                    className="rounded-xl border border-blue-200 bg-white p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-gray-900">
                        New landing page / single-property site
                      </h4>
                      <button
                        type="button"
                        onClick={() => setAddingPageFunnelId(null)}
                        aria-label="Close new page form"
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {renderPageFields(addPageForm, setAddPageForm, `add-${funnel.id}`, true)}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={busyKey === `page-add-${funnel.id}` || !addPageForm.name.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {busyKey === `page-add-${funnel.id}` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        Create Page
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingPageFunnelId(null)}
                        className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="pl-3 sm:pl-4 border-l-2 border-gray-200 space-y-2.5">
                  {(funnel.pages ?? []).length === 0 ? (
                    <p className="text-xs text-gray-500 italic">No pages in this funnel yet.</p>
                  ) : (
                    (funnel.pages ?? []).map((page) => {
                      const isEditingThisPage =
                        editingPage?.funnelId === funnel.id && editingPage?.pageId === page.id;
                      const canonicalSlug = normalizePageSlug(page.slug) || page.slug;
                      const pubPath = publicPagePath(funnel.id, page.slug);
                      const hasPropertyDetails = Boolean(
                        page.content?.propertyAddress || page.content?.price
                      );

                      return (
                        <div
                          key={page.id}
                          className="bg-white p-3 rounded-lg shadow-xs border border-gray-100 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-gray-900">{page.name}</span>
                                <span className="text-xs text-gray-400">/{canonicalSlug}</span>
                                <span
                                  className={`text-xs px-2 py-0.5 rounded-full ${
                                    page.published
                                      ? "bg-green-100 text-green-700"
                                      : "bg-yellow-100 text-yellow-700"
                                  }`}
                                >
                                  {page.published ? "Published" : "Draft"}
                                </span>
                              </div>
                              {page.content?.headline && (
                                <p className="text-xs text-gray-600">{page.content.headline}</p>
                              )}
                              {hasPropertyDetails && (
                                <p className="text-xs text-blue-700">
                                  {[page.content.propertyAddress, page.content.price]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {page.published && (
                                <>
                                  <a
                                    href={pubPath}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    Open
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyPublicLink(funnel.id, page)}
                                    className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                  >
                                    <Copy className="w-3 h-3" />
                                    {copiedPageId === page.id ? "Copied" : "Copy Link"}
                                  </button>
                                </>
                              )}
                              {canUpdate && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePublish(funnel.id, page)}
                                    disabled={busyKey === `page-pub-${page.id}`}
                                    className="rounded border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                  >
                                    {busyKey === `page-pub-${page.id}`
                                      ? "Updating..."
                                      : page.published
                                        ? "Unpublish"
                                        : "Publish"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isEditingThisPage ? setEditingPage(null) : startEditPage(funnel.id, page)
                                    }
                                    className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    Edit
                                  </button>
                                </>
                              )}
                              {canDelete && (
                                confirmDeletePageId === page.id ? (
                                  <span className="inline-flex items-center gap-1.5 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-xs">
                                    <span className="text-red-700">Delete page?</span>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeletePage(funnel.id, page)}
                                      disabled={busyKey === `page-del-${page.id}`}
                                      className="rounded bg-red-600 px-1.5 py-0.5 font-medium text-white hover:bg-red-700 disabled:opacity-50"
                                    >
                                      {busyKey === `page-del-${page.id}` ? "..." : "Yes"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeletePageId(null)}
                                      className="text-red-700 hover:underline"
                                    >
                                      No
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePageId(page.id)}
                                    className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Delete
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {isEditingThisPage && (
                            <form
                              onSubmit={(e) => void handleSavePage(e)}
                              className="rounded-lg border border-blue-200 bg-gray-50 p-4 space-y-3 mt-2"
                            >
                              <div className="text-xs font-semibold text-gray-900">
                                Edit landing page &amp; property details
                              </div>
                              {renderPageFields(
                                editPageForm,
                                setEditPageForm,
                                `edit-${page.id}`,
                                false
                              )}
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="submit"
                                  disabled={
                                    busyKey === `page-save-${page.id}` || !editPageForm.name.trim()
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                                >
                                  {busyKey === `page-save-${page.id}` ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5" />
                                  )}
                                  Save Changes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPage(null)}
                                  className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
