"use client";
// M3 — Social planner: channel list + composer (own content or agentic topic),
// per-post scheduling, and a schedule calendar grouped by date.

import { useState, useEffect, useCallback } from "react";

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

export default function SocialStudio({ tenantId }: { tenantId: string }) {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [topic, setTopic] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Composer state
  const [composer, setComposer] = useState("");
  const [composerPlatforms, setComposerPlatforms] = useState<string[]>([]);
  const [composerWhen, setComposerWhen] = useState("");
  const [isPosting, setIsPosting] = useState(false);

  // Per-post scheduling state
  const [scheduleDrafts, setScheduleDrafts] = useState<Record<string, string>>({});

  const fetchData = useCallback(async () => {
    try {
      const [accRes, postRes] = await Promise.all([
        fetch(`/api/social/oauth?tenantId=${tenantId}`),
        fetch(`/api/social/posts?tenantId=${tenantId}`)
      ]);
      if (accRes.ok) setAccounts((await accRes.json()).accounts);
      if (postRes.ok) setPosts((await postRes.json()).posts);
    } catch (error) {
      console.error("Failed to fetch social data", error);
    }
  }, [tenantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const connectAccount = async (platform: string) => {
    try {
      const res = await fetch("/api/social/oauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, platform }),
      });
      if (res.ok) fetchData();
    } catch (error) {
      console.error(error);
    }
  };

  const handleGenerateContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || accounts.length === 0) return;

    setIsLoading(true);
    try {
      const platforms = accounts.map(a => a.platform);
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, topic, platforms }),
      });
      if (!res.ok) throw new Error("Failed to generate content");
      setTopic("");
      fetchData();
    } catch (error) {
      console.error(error);
      alert("Failed to generate agentic content.");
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
      if (!res.ok) throw new Error("Failed to create post");
      setComposer("");
      setComposerWhen("");
      fetchData();
    } catch (error) {
      console.error(error);
      alert("Failed to create post.");
    } finally {
      setIsPosting(false);
    }
  };

  const updatePost = async (id: string, body: Record<string, unknown>) => {
    try {
      const res = await fetch(`/api/social/posts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to update post");
      fetchData();
    } catch (error) {
      console.error(error);
      alert("Failed to update post.");
    }
  };

  const handleSchedule = (post: SocialPost) => {
    const when = scheduleDrafts[post.id];
    if (!when) return;
    updatePost(post.id, { scheduledAt: new Date(when).toISOString() });
    setScheduleDrafts((prev) => {
      const next = { ...prev };
      delete next[post.id];
      return next;
    });
  };

  const handleUnschedule = (post: SocialPost) => {
    updatePost(post.id, { scheduledAt: null });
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

      <div className="mb-8">
        <h3 className="text-sm font-medium text-gray-700 mb-3">Connected Accounts</h3>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map(platform => {
            const isConnected = accounts.some(a => a.platform === platform);
            return (
              <button
                key={platform}
                onClick={() => !isConnected && connectAccount(platform)}
                className={`px-4 py-2 text-xs font-semibold rounded border ${isConnected ? 'bg-blue-50 border-blue-200 text-blue-700 cursor-default' : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'}`}
              >
                {platform} {isConnected && "✓"}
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
          disabled={accounts.length === 0}
          className="w-full px-4 py-2 border rounded-lg text-sm mb-2"
        />
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-2">
            {PLATFORMS.filter((p) => accounts.some((a) => a.platform === p)).map((platform) => (
              <label key={platform} className="flex items-center gap-1 text-xs text-gray-700">
                <input
                  type="checkbox"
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
            onChange={(e) => setComposerWhen(e.target.value)}
            className="px-3 py-1.5 border rounded-lg text-xs"
            title="Optional schedule time"
          />
          <button
            type="submit"
            disabled={isPosting || !composer.trim() || composerPlatforms.length === 0}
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
            disabled={isLoading || accounts.length === 0}
          />
          <button
            type="submit"
            disabled={isLoading || !topic.trim() || accounts.length === 0}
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
                          <span className="font-semibold text-gray-700">{post.socialAccount.platform}</span>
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
                    <span className="font-semibold text-gray-700">{post.socialAccount.platform}</span>
                    <span className={`text-xs px-2 py-1 rounded ${STATUS_COLOR[post.status] ?? "bg-gray-200 text-gray-700"}`}>
                      {post.status}
                    </span>
                    {post.scheduledAt && (
                      <span className="text-xs text-gray-500">for {fmtDate(post.scheduledAt)}</span>
                    )}
                  </div>
                </div>
                <p className="text-gray-800 whitespace-pre-wrap">{post.content}</p>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <input
                    type="datetime-local"
                    value={scheduleDrafts[post.id] ?? ""}
                    onChange={(e) =>
                      setScheduleDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                    }
                    className="px-2 py-1 border rounded text-xs"
                  />
                  <button
                    onClick={() => handleSchedule(post)}
                    disabled={!scheduleDrafts[post.id]}
                    className="px-3 py-1 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
                  >
                    Schedule
                  </button>
                  {post.scheduledAt && (
                    <button
                      onClick={() => handleUnschedule(post)}
                      className="px-3 py-1 border border-gray-300 text-gray-600 rounded text-xs hover:bg-gray-100"
                    >
                      Unschedule
                    </button>
                  )}
                  {post.status === "DRAFT" && (
                    <button
                      onClick={() => updatePost(post.id, { status: "PUBLISHED" })}
                      className="px-3 py-1 border border-green-300 text-green-700 rounded text-xs hover:bg-green-50"
                    >
                      Mark Published
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
