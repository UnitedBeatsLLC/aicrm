'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  MessageCircle,
  PlayCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { HELP_TOPICS, VIDEO_GUIDES, type VideoGuide } from '@/lib/help';

interface HelpCenterProps {
  onStartTour: () => void;
  onOpenChat: () => void;
  onNavigate?: (tabId: string) => void;
}

function isHttpUrl(url?: string): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

export default function HelpCenter({ onStartTour, onOpenChat, onNavigate }: HelpCenterProps) {
  const [query, setQuery] = useState('');
  const [openTopic, setOpenTopic] = useState<string | null>(HELP_TOPICS[0]?.id ?? null);
  const [activeGuide, setActiveGuide] = useState<VideoGuide | null>(null);
  const faqRef = useRef<HTMLDivElement>(null);

  const hasEmbeddedVideos = useMemo(
    () => VIDEO_GUIDES.some((v) => isHttpUrl(v.embedUrl)),
    []
  );

  const topics = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_TOPICS;
    return HELP_TOPICS.filter(
      (t) =>
        t.question.toLowerCase().includes(q) ||
        t.answer.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q))
    );
  }, [query]);

  useEffect(() => {
    if (!activeGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveGuide(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGuide]);

  const activeGuideTopic = useMemo(() => {
    if (!activeGuide?.relatedTopicId) return null;
    return HELP_TOPICS.find((t) => t.id === activeGuide.relatedTopicId) ?? null;
  }, [activeGuide]);

  function handleJumpToTopic(topicId?: string) {
    if (!topicId) return;
    setActiveGuide(null);
    setQuery('');
    setOpenTopic(topicId);
    window.requestAnimationFrame(() => {
      faqRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-blue-600" /> Help Center
          </h2>
          <p className="text-sm text-gray-600 mt-1">
            {hasEmbeddedVideos
              ? 'Searchable guides, step-by-step instructions, and video walkthroughs.'
              : 'Searchable FAQs, step-by-step walkthroughs, and interactive help.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onStartTour}
            title="Start the interactive onboarding tour"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition"
          >
            <Sparkles className="w-4 h-4" /> Take the tour
          </button>
          <button
            type="button"
            onClick={onOpenChat}
            title="Open the Nexus help assistant"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-100 transition"
          >
            <MessageCircle className="w-4 h-4" /> Chat with support
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for help — e.g. 'workflows', 'import', 'theme'…"
          aria-label="Search help topics"
          className="w-full pl-9 pr-4 py-2.5 bg-surface text-gray-900 placeholder:text-gray-400 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
        />
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* FAQ */}
        <div ref={faqRef} className="md:col-span-2 space-y-3">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
            Frequently asked questions
          </h3>
          {topics.length === 0 ? (
            <div className="py-6 space-y-2">
              <p className="text-sm text-gray-500">
                No matches for &ldquo;{query}&rdquo;. Try a different term, clear your search, or chat with support.
              </p>
              <div className="flex gap-3">
                {query.trim() && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="text-sm font-medium text-blue-600 hover:underline"
                  >
                    Clear search
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenChat}
                  className="text-sm font-medium text-gray-700 hover:underline"
                >
                  Chat with support
                </button>
              </div>
            </div>
          ) : (
            topics.map((topic) => {
              const open = openTopic === topic.id;
              return (
                <div
                  key={topic.id}
                  className="bg-surface border border-gray-200 rounded-xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenTopic(open ? null : topic.id)}
                    aria-expanded={open}
                    title={open ? 'Collapse answer' : 'Expand answer'}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
                  >
                    <span className="text-sm font-medium text-gray-900">{topic.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="px-4 pb-4">
                      <p className="text-sm text-gray-600">{topic.answer}</p>
                      {topic.steps && (
                        <ol className="mt-3 space-y-1.5">
                          {topic.steps.map((s, i) => (
                            <li key={i} className="flex gap-2 text-sm text-gray-700">
                              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold shrink-0">
                                {i + 1}
                              </span>
                              {s}
                            </li>
                          ))}
                        </ol>
                      )}
                      {onNavigate && topic.targetTab && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => onNavigate(topic.targetTab!)}
                            title={topic.targetLabel || `Go to ${topic.targetTab}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 transition"
                          >
                            {topic.targetLabel || 'Open tab'} <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Walkthroughs / Videos */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
            {hasEmbeddedVideos ? 'Video guides' : 'Guided walkthroughs'}
          </h3>
          {VIDEO_GUIDES.map((v) => {
            const hasVideo = isHttpUrl(v.embedUrl);
            const badge = hasVideo
              ? v.duration
              : v.action === 'tour'
                ? 'Interactive tour'
                : 'Step-by-step';
            const Icon = hasVideo ? PlayCircle : v.action === 'tour' ? Sparkles : BookOpen;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setActiveGuide(v)}
                title={hasVideo ? `Play ${v.title}` : `Open ${v.title} walkthrough`}
                className="w-full bg-surface border border-gray-200 rounded-xl overflow-hidden text-left hover:border-blue-300 transition group"
              >
                <div className="relative h-20 bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
                  <Icon className="w-8 h-8 text-white/90 group-hover:scale-110 transition" />
                  <span className="absolute bottom-1.5 right-1.5 text-[10px] font-medium text-white/90 bg-black/40 px-1.5 py-0.5 rounded">
                    {badge}
                  </span>
                </div>
                <div className="p-3">
                  <p className="text-sm font-medium text-gray-900">{v.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{v.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Guide / Video modal */}
      {activeGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeGuide.title}
        >
          <div className="absolute inset-0 bg-black/60" onClick={() => setActiveGuide(null)} />
          <div className="relative w-full max-w-2xl bg-surface border border-gray-200 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
              <h4 className="font-semibold text-gray-900">{activeGuide.title}</h4>
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                className="p-1 text-gray-400 hover:text-gray-600"
                title="Close guide"
                aria-label="Close guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isHttpUrl(activeGuide.embedUrl) ? (
              <div className="aspect-video bg-black">
                <iframe
                  src={`${activeGuide.embedUrl}${activeGuide.embedUrl.includes('?') ? '&' : '?'}rel=0&autoplay=1`}
                  title={activeGuide.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <p className="text-sm text-gray-600">{activeGuide.description}</p>
                {activeGuideTopic ? (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                    <p className="text-sm text-gray-800">{activeGuideTopic.answer}</p>
                    {activeGuideTopic.steps && (
                      <ol className="space-y-2">
                        {activeGuideTopic.steps.map((step, idx) => (
                          <li key={idx} className="flex gap-2.5 text-sm text-gray-700">
                            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-gray-600">
                    Use the guided tour or chat with Nexus support to walk through this workflow step by step.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {onNavigate && (activeGuide.targetTab || activeGuideTopic?.targetTab) && (
                    <button
                      type="button"
                      onClick={() => {
                        const tab = activeGuide.targetTab || activeGuideTopic?.targetTab;
                        setActiveGuide(null);
                        if (tab) onNavigate(tab);
                      }}
                      title={activeGuide.targetLabel || activeGuideTopic?.targetLabel || 'Open in workspace'}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition"
                    >
                      {activeGuide.targetLabel || activeGuideTopic?.targetLabel || 'Open in workspace'}{' '}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  {activeGuide.action === 'tour' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGuide(null);
                        onStartTour();
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition ${
                        onNavigate && (activeGuide.targetTab || activeGuideTopic?.targetTab)
                          ? 'border border-gray-300 text-gray-700 hover:bg-gray-100'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      <Sparkles className="w-4 h-4" /> Start interactive tour
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGuide(null);
                        onOpenChat();
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition ${
                        onNavigate && (activeGuide.targetTab || activeGuideTopic?.targetTab)
                          ? 'border border-gray-300 text-gray-700 hover:bg-gray-100'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4" /> Ask Nexus in help chat
                    </button>
                  )}
                  {activeGuide.relatedTopicId && (
                    <button
                      type="button"
                      onClick={() => handleJumpToTopic(activeGuide.relatedTopicId)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-100 transition"
                    >
                      View full FAQ answer
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
