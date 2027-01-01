"use client";
// M3 — Social planner: channel list + composer (own content or agentic topic),
// per-post scheduling, and a schedule calendar grouped by date.

import { useState, useEffect, useCallback } from "react";
import useSWR from "swr";
import { can } from "@/lib/auth/permissions";

type SessionUser = {
  role?: string;
};

const sessionFetcher = async (url: string): Promise<SessionUser> => {
  const res = await fetch(url);
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as SessionUser;
};

type SocialAccount = {
  id: string;
  platform: string;
  profileName: string | null;
};

type SocialPost = {
  id: string;
  content: string;
  status: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  socialAccount: { platform: string; profileName: string | null };
};

const PLATFORMS = ["FACEBOOK", "INSTAGRAM", "LINKEDIN"];

function fmtDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

function dayKey(d: string): string {
  const dt = new Date(d);
  return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

const STATUS_COLOR: Record<string, string> = {
  DRAFT: "bg-gray-200 text-gray-700",
  SCHEDULED: "bg-blue-100 text-blue-700",
  PUBLISHED: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
};

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.error === "string" && body.error.trim()) return body.error;
  } catch {
    // Non-JSON error response
  }
  return fallback;
}

export default function SocialStudio({ tenantId }: { tenantId: string }) {
  const { data: user } = useSWR<SessionUser>("/api/auth/me", sessionFetcher, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });
  const role = user?.role;
  const canCreate = !role || can(role, "campaigns", "create");
  const canUpdate = !role || can(role, "campaigns", "update");
  const canDelete = !role || can(role, "campaigns", "delete");
  const isReadOnly = Boolean(role && !canCreate && !canUpdate && !canDelete);

  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [topic, setTopic] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<string | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Composer state
  const [composer, setComposer] = useState("");
  const [composerPlatforms, setComposerPlatforms] = useState<string[]>([]);
  const [composerWhen, setComposerWhen] = useState("");
  const [isPosting, setIsPosting] = useState(false);

  // Per-post scheduling state
  const [scheduleDrafts, setScheduleDrafts] = useState<Record<string, string>>({});

  const fetchData = useCallback(async () => {
    try {
      setLoadError(null);
      const [accRes, postRes] = await Promise.all([
        fetch(`/api/social/oauth?tenantId=${encodeURIComponent(tenantId)}`),
        fetch(`/api/social/posts?tenantId=${encodeURIComponent(tenantId)}`)
      ]);
      if (!accRes.ok) {
        setLoadError(await readError(accRes, "Failed to load connected social accounts."));
      } else {
        const accData = await accRes.json().catch(() => ({}));
        setAccounts(Array.isArray(accData?.accounts) ? accData.accounts : []);
      }
      if (!postRes.ok) {
        const msg = await readError(postRes, "Failed to load social posts.");
        setLoadError((prev) => prev ?? msg);
      } else {
        const postData = await postRes.json().catch(() => ({}));
        setPosts(Array.isArray(postData?.posts) ? postData.posts : []);
      }
    } catch (error) {
      console.error("Failed to fetch social data", error);
      setLoadError("Network error while loading social planner data.");
    }
  }, [tenantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const connectAccount = async (platform: string) => {
    setConnectingPlatform(platform);
    setActionError(null);
    try {
      const res = await fetch("/api/social/oauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, platform }),
      });
      if (!res.ok) {
        setActionError(await readError(res, `Failed to connect ${platform}.`));
        return;
      }
      fetchData();
    } catch (error) {
      console.error(error);
      setActionError(`Network error while connecting ${platform}.`);
    } finally {
      setConnectingPlatform(null);
    }
  };

  const handleGenerateContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || accounts.length === 0) return;

    setIsLoading(true);
    setActionError(null);
    try {
      const platforms = accounts.map(a => a.platform);
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, topic, platforms }),
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to generate agentic content."));
        return;
      }
      setTopic("");
      fetchData();
    } catch (error) {
      console.error(error);
      setActionError("Network error while generating agentic content.");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleComposerPlatform = (platform: string) => {
    setComposerPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composer.trim() || composerPlatforms.length === 0) return;

    setIsPosting(true);
    setActionError(null);
    try {
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          content: composer.trim(),
          platforms: composerPlatforms,
          scheduledAt: composerWhen ? new Date(composerWhen).toISOString() : undefined,
        }),
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to create post."));
        return;
      }
      setComposer("");
      setComposerWhen("");
      fetchData();
    } catch (error) {
      console.error(error);
      setActionError("Network error while creating post.");
    } finally {
      setIsPosting(false);
    }
  };

  const updatePost = async (id: string, body: Record<string, unknown>): Promise<boolean> => {
    setActionError(null);
    try {
      const res = await fetch(`/api/social/posts/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to update post."));
        return false;
      }
      fetchData();
      return true;
    } catch (error) {
      console.error(error);
      setActionError("Network error while updating post.");
      return false;
    }
  };

  const handleSchedule = async (post: SocialPost) => {
    const when = scheduleDrafts[post.id];
    if (!when) return;
    const ok = await updatePost(post.id, { scheduledAt: new Date(when).toISOString() });
    if (!ok) return;
    setScheduleDrafts((prev) => {
      const next = { ...prev };
      delete next[post.id];
      return next;
    });
  };

  const handleUnschedule = (post: SocialPost) => {
    updatePost(post.id, { scheduledAt: null });
  };

  const handleDisconnectAccount = async (accountId: string) => {
    setActionError(null);
    setDisconnectingId(accountId);
    try {
      const res = await fetch("/api/social", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId }),
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to disconnect social account."));
        return;
      }
      setConfirmDisconnectId(null);
      setComposerPlatforms((prev) => {
        const removed = accounts.find((a) => a.id === accountId)?.platform;
        return removed ? prev.filter((p) => p !== removed) : prev;
      });
      fetchData();
    } catch (error) {
      console.error(error);
      setActionError("Network error while disconnecting social account.");
    } finally {
      setDisconnectingId(null);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setActionError(null);
    setDeletingPostId(postId);
    try {
      const res = await fetch(`/api/social/posts/${encodeURIComponent(postId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setActionError(await readError(res, "Failed to delete post."));
        return;
      }
      setConfirmDeletePostId(null);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (error) {
      console.error(error);
      setActionError("Network error while deleting post.");
    } finally {
      setDeletingPostId(null);
    }
  };

  // Calendar: scheduled + published posts grouped by their date.
  const calendarPosts = posts
    .filter((p) => p.scheduledAt || p.publishedAt)
    .sort((a, b) =>
      new Date(a.scheduledAt ?? a.publishedAt!).getTime() -
      new Date(b.scheduledAt ?? b.publishedAt!).getTime()
    );
  const calendarGroups = new Map<string, SocialPost[]>();
  for (const p of calendarPosts) {
    const key = dayKey(p.scheduledAt ?? p.publishedAt!);
    const list = calendarGroups.get(key) ?? [];
    list.push(p);
    calendarGroups.set(key, list);
  }

  return (
    <div className="p-6 bg-white rounded-xl border border-gray-200 shadow-sm">
      <h2 className="text-xl font-semibold mb-2">Social Planner</h2>
      <p className="text-sm text-gray-600 mb-6">
        Connect channels, compose posts, and schedule them per network.
      </p>

      {loadError && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => fetchData()}
            className="shrink-0 rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {actionError && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {isReadOnly && (
        <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          You have read-only access to Social Planner. Contact a brokerage admin to connect channels or schedule posts.
        </div>
      )}

      <div className="mb-8">
        <h3 className="text-sm font-medium text-gray-700 mb-3">Connected Accounts</h3>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map(platform => {
            const connectedAccount = accounts.find(a => a.platform === platform);
            const isConnected = Boolean(connectedAccount);
            const isConnecting = connectingPlatform === platform;
            const isConfirmingDisconnect = Boolean(connectedAccount && confirmDisconnectId === connectedAccount.id);
            const isDisconnecting = Boolean(connectedAccount && disconnectingId === connectedAccount.id);

            if (isConnected && connectedAccount) {
              return (
                <div
                  key={platform}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded border bg-blue-50 border-blue-200 text-blue-700"
                >
                  <span>{platform} ✓</span>
                  {canDelete && (
                    isConfirmingDisconnect ? (
                      <span className="inline-flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          disabled={isDisconnecting}
                          onClick={() => handleDisconnectAccount(connectedAccount.id)}
                          className="px-1.5 py-0.5 text-[11px] bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                        >
                          {isDisconnecting ? "Removing…" : "Confirm"}
                        </button>
                        <button
                          type="button"
                          disabled={isDisconnecting}
                          onClick={() => setConfirmDisconnectId(null)}
                          className="px-1.5 py-0.5 text-[11px] border border-gray-300 bg-white text-gray-700 rounded hover:bg-gray-100"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActionError(null);
                          setConfirmDisconnectId(connectedAccount.id);
                        }}
                        title={`Disconnect ${platform}`}
                        aria-label={`Disconnect ${platform}`}
                        className="text-[11px] font-normal text-red-600 hover:underline"
                      >
                        Disconnect
                      </button>
                    )
                  )}
                </div>
              );
            }

            return (
              <button
                key={platform}
                type="button"
                disabled={!canCreate || isConnecting}
                onClick={() => canCreate && connectAccount(platform)}
                title={
                  !canCreate
                    ? "Requires campaigns.create permission"
                    : isConnecting
                    ? `Connecting ${platform}…`
                    : `Connect ${platform}`
                }
                className="px-4 py-2 text-xs font-semibold rounded border bg-white border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                {platform} {isConnecting ? "…" : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Composer — write your own content */}
      <form onSubmit={handleCompose} className="mb-8">
        <h3 className="text-sm font-medium text-gray-700 mb-3">Composer</h3>
        <textarea
          value={composer}
          onChange={(e) => setComposer(e.target.value)}
          placeholder="Write your post…"
          rows={3}
          disabled={!canCreate || accounts.length === 0}
          className="w-full px-4 py-2 border rounded-lg text-sm mb-2"
        />
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-2">
            {PLATFORMS.filter((p) => accounts.some((a) => a.platform === p)).map((platform) => (
              <label key={platform} className="flex items-center gap-1 text-xs text-gray-700">
                <input
                  type="checkbox"
                  disabled={!canCreate}
                  checked={composerPlatforms.includes(platform)}
                  onChange={() => toggleComposerPlatform(platform)}
                />
                {platform}
              </label>
            ))}
          </div>
          <input
            type="datetime-local"
            value={composerWhen}
            disabled={!canCreate}
            onChange={(e) => setComposerWhen(e.target.value)}
            className="px-3 py-1.5 border rounded-lg text-xs"
            title="Optional schedule time"
          />
          <button
            type="submit"
            disabled={!canCreate || isPosting || !composer.trim() || composerPlatforms.length === 0}
            title={
              !canCreate
                ? "Requires campaigns.create permission"
                : accounts.length === 0
                ? "Connect at least one social account first"
                : composerPlatforms.length === 0
                ? "Select at least one platform checkbox"
                : !composer.trim()
                ? "Write your post content first"
                : "Save or schedule post"
            }
            className="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {isPosting ? "Posting…" : composerWhen ? "Schedule Post" : "Save Draft"}
          </button>
        </div>
        {accounts.length === 0 && (
          <p className="text-xs text-red-500 mt-2">Connect at least one social account first.</p>
        )}
      </form>

      {/* Agentic Content Creator */}
      <form onSubmit={handleGenerateContent} className="mb-8">
        <h3 className="text-sm font-medium text-gray-700 mb-3">Agentic Content Creator</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder='Topic (e.g., "Detroit interest rate updates")'
            className="flex-1 px-4 py-2 border rounded-lg text-sm"
            disabled={!canCreate || isLoading || accounts.length === 0}
          />
          <button
            type="submit"
            disabled={!canCreate || isLoading || !topic.trim() || accounts.length === 0}
            title={
              !canCreate
                ? "Requires campaigns.create permission"
                : accounts.length === 0
                ? "Connect at least one social account first"
                : !topic.trim()
                ? "Enter a topic to generate content"
                : "Generate and draft social posts"
            }
            className="px-6 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 disabled:opacity-50"
          >
            {isLoading ? "Researching & Writing..." : "Generate & Stage"}
          </button>
        </div>
        {accounts.length === 0 && <p className="text-xs text-red-500 mt-2">Connect at least one social account first.</p>}
      </form>

      {/* Schedule calendar */}
      <div className="mb-8">
        <h3 className="text-sm font-medium text-gray-700 mb-3">Schedule</h3>
        {calendarPosts.length === 0 ? (
          <p className="text-sm text-gray-500 italic">Nothing scheduled or published yet.</p>
        ) : (
          <div className="space-y-4">
            {Array.from(calendarGroups.entries()).map(([day, dayPosts]) => (
              <div key={day}>
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{day}</div>
                <div className="space-y-2">
                  {dayPosts.map((post) => (
                    <div key={post.id} className="flex items-start gap-3 p-3 border border-gray-100 rounded-lg bg-gray-50 text-sm">
                      <span className="text-xs text-gray-500 w-24 shrink-0 pt-0.5">
                        {fmtDate(post.scheduledAt ?? post.publishedAt)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold text-gray-700">{post.socialAccount?.platform ?? "SOCIAL"}</span>
                          <span className={`text-xs px-2 py-0.5 rounded ${STATUS_COLOR[post.status] ?? "bg-gray-200 text-gray-700"}`}>
                            {post.status}
                          </span>
                        </div>
                        <p className="text-gray-800 whitespace-pre-wrap line-clamp-2">{post.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All posts with schedule controls */}
      <div>
        <h3 className="text-sm font-medium text-gray-700 mb-3">Posts</h3>
        <div className="space-y-3 max-h-[400px] overflow-y-auto">
          {posts.length === 0 ? (
            <p className="text-sm text-gray-500 italic">No content drafted yet.</p>
          ) : (
            posts.map(post => (
              <div key={post.id} className="p-4 border border-gray-100 rounded-lg bg-gray-50 text-sm">
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-700">{post.socialAccount?.platform ?? "SOCIAL"}</span>
                    <span className={`text-xs px-2 py-1 rounded ${STATUS_COLOR[post.status] ?? "bg-gray-200 text-gray-700"}`}>
                      {post.status}
                    </span>
                    {post.scheduledAt && (
                      <span className="text-xs text-gray-500">for {fmtDate(post.scheduledAt)}</span>
                    )}
                  </div>
                  {canDelete && (
                    confirmDeletePostId === post.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingPostId === post.id}
                          onClick={() => handleDeletePost(post.id)}
                          className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                        >
                          {deletingPostId === post.id ? "Deleting…" : "Confirm"}
                        </button>
                        <button
                          type="button"
                          disabled={deletingPostId === post.id}
                          onClick={() => setConfirmDeletePostId(null)}
                          className="px-2 py-1 text-xs border border-gray-300 rounded hover:bg-gray-100"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActionError(null);
                          setConfirmDeletePostId(post.id);
                        }}
                        title="Delete this post"
                        aria-label={`Delete ${post.socialAccount?.platform ?? "social"} post`}
                        className="px-2 py-1 text-xs text-red-600 border border-red-200 rounded hover:bg-red-50"
                      >
                        Delete
                      </button>
                    )
                  )}
                </div>
                <p className="text-gray-800 whitespace-pre-wrap">{post.content}</p>
                {canUpdate && (
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <input
                      type="datetime-local"
                      value={scheduleDrafts[post.id] ?? ""}
                      onChange={(e) =>
                        setScheduleDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      aria-label={`Schedule time for ${post.socialAccount?.platform ?? "social"} post`}
                      className="px-2 py-1 border rounded text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSchedule(post)}
                      disabled={!scheduleDrafts[post.id]}
                      title={scheduleDrafts[post.id] ? "Schedule this post" : "Pick a date and time first"}
                      className="px-3 py-1 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
                    >
                      Schedule
                    </button>
                    {post.scheduledAt && (
                      <button
                        type="button"
                        onClick={() => handleUnschedule(post)}
                        title="Remove scheduled time from this post"
                        className="px-3 py-1 border border-gray-300 text-gray-600 rounded text-xs hover:bg-gray-100"
                      >
                        Unschedule
                      </button>
                    )}
                    {post.status === "DRAFT" && (
                      <button
                        type="button"
                        onClick={() => updatePost(post.id, { status: "PUBLISHED" })}
                        title="Mark this draft post as published"
                        className="px-3 py-1 border border-green-300 text-green-700 rounded text-xs hover:bg-green-50"
                      >
                        Mark Published
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
