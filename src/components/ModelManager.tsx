'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Server, Zap, Brain, Check, X, Key, Info, Loader2 } from 'lucide-react';

type ProviderKey =
    | 'OpenAI' | 'Google Gemini' | 'Anthropic' | 'DeepSeek' | 'Qwen' | 'Xiaomi'
    | 'Hermes Agent' | 'OpenClaw'
    // Delivery credential keys — MUST match VAULT_PROVIDER_BY_ENV in
    // src/lib/delivery/credentials.ts. Those are data keys, not display names.
    | 'resend' | 'twilio_sid' | 'twilio_auth' | 'twilio_from';

interface ProviderState {
    /** ApiKey.provider column. Delivery keys are lowercase data keys. */
    provider: ProviderKey;
    /** What the operator sees. */
    label: string;
    isConfigured: boolean;
    isLocal: boolean;
    tier: 'Frontier (Tier 2)' | 'Fast (Tier 1)' | 'Local orchestrator' | 'Email delivery' | 'SMS delivery';
    /** Renders as a section heading on the one shared surface (One UI by Default). */
    group: 'AI models' | 'Delivery';
    /** Secrets render masked; plain values (like a from-number) render visible. */
    fieldKind?: 'secret' | 'text';
    hint?: string;
}

const INITIAL_PROVIDERS: ProviderState[] = [
    { provider: 'OpenAI', label: 'OpenAI', isConfigured: false, isLocal: false, tier: 'Frontier (Tier 2)', group: 'AI models' },
    { provider: 'Anthropic', label: 'Anthropic', isConfigured: false, isLocal: false, tier: 'Frontier (Tier 2)', group: 'AI models' },
    { provider: 'Google Gemini', label: 'Google Gemini', isConfigured: false, isLocal: false, tier: 'Fast (Tier 1)', group: 'AI models' },
    { provider: 'DeepSeek', label: 'DeepSeek', isConfigured: false, isLocal: false, tier: 'Frontier (Tier 2)', group: 'AI models' },
    { provider: 'Qwen', label: 'Qwen', isConfigured: false, isLocal: false, tier: 'Fast (Tier 1)', group: 'AI models' },
    { provider: 'Xiaomi', label: 'Xiaomi', isConfigured: false, isLocal: false, tier: 'Fast (Tier 1)', group: 'AI models' },
    { provider: 'Hermes Agent', label: 'Hermes Agent', isConfigured: false, isLocal: true, tier: 'Local orchestrator', group: 'AI models' },
    { provider: 'OpenClaw', label: 'OpenClaw', isConfigured: false, isLocal: true, tier: 'Local orchestrator', group: 'AI models' },
    {
        provider: 'resend', label: 'Resend (email)', isConfigured: false, isLocal: false,
        tier: 'Email delivery', group: 'Delivery',
        hint: 'API key from resend.com — powers campaign and transactional email.',
    },
    {
        provider: 'twilio_sid', label: 'Twilio Account SID', isConfigured: false, isLocal: false,
        tier: 'SMS delivery', group: 'Delivery',
        hint: 'Account SID from the Twilio console.',
    },
    {
        provider: 'twilio_auth', label: 'Twilio Auth Token', isConfigured: false, isLocal: false,
        tier: 'SMS delivery', group: 'Delivery',
        hint: 'Auth Token from the Twilio console.',
    },
    {
        provider: 'twilio_from', label: 'Twilio From Number', isConfigured: false, isLocal: false,
        tier: 'SMS delivery', group: 'Delivery', fieldKind: 'text',
        hint: 'The sending phone number, e.g. +15551234567. Not a secret — shown so you can confirm it.',
    },
];

export default function ModelManager() {
    const [providers, setProviders] = useState<ProviderState[]>(INITIAL_PROVIDERS);
    const [activeProvider, setActiveProvider] = useState<ProviderKey | null>(null);
    const [apiKeyInput, setApiKeyInput] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [confirmDisconnect, setConfirmDisconnect] = useState<ProviderKey | null>(null);
    const [disconnectingProvider, setDisconnectingProvider] = useState<ProviderKey | null>(null);
    const [banner, setBanner] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
    const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

    // Fetch configured providers on load
    useEffect(() => {
        let cancelled = false;
        const fetchConfiguredKeys = async () => {
            setIsLoading(true);
            setLoadError(null);
            try {
                const response = await fetch('/api/vault');
                const data = (await response.json().catch(() => null)) as {
                    configuredProviders?: { provider: string }[];
                    error?: string;
                } | null;
                if (!response.ok) {
                    throw new Error(data?.error || `Failed to load configured providers (${response.status})`);
                }
                if (cancelled) return;
                const configuredList = Array.isArray(data?.configuredProviders)
                    ? data.configuredProviders.map((p) => p.provider)
                    : [];

                setProviders(prev => prev.map(p => ({
                    ...p,
                    isConfigured: configuredList.includes(p.provider)
                })));
            } catch (error) {
                if (!cancelled) {
                    setLoadError(error instanceof Error ? error.message : 'Failed to load configured providers.');
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };
        void fetchConfiguredKeys();
        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    useEffect(() => {
        if (!activeProvider) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isSaving) setActiveProvider(null);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [activeProvider, isSaving]);

    const handleConnect = (provider: ProviderKey) => {
        setActiveProvider(provider);
        setApiKeyInput('');
        setMessage(null);
        setBanner(null);
        setConfirmDisconnect(null);
    };

    const handleSaveKey = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeProvider || (!apiKeyInput.trim() && !providers.find(p => p.provider === activeProvider)?.isLocal)) return;

        setIsSaving(true);
        setMessage(null);

        try {
            // For local orchestrators, we might just toggle them on without a key
            const payload = {
                provider: activeProvider,
                key: apiKeyInput.trim() || 'local-enabled-no-key-required'
            };

            const response = await fetch('/api/vault', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const body = (await response.json().catch(() => null)) as { error?: string } | null;
            if (response.ok) {
                setProviders(prev => prev.map(p =>
                    p.provider === activeProvider ? { ...p, isConfigured: true } : p
                ));
                const label = providers.find(p => p.provider === activeProvider)?.label ?? activeProvider;
                setMessage({ text: `Successfully connected to ${label}`, type: 'success' });
                setTimeout(() => setActiveProvider(null), 1500);
            } else {
                setMessage({ text: body?.error || `Failed to save key (${response.status})`, type: 'error' });
            }
        } catch {
            setMessage({ text: 'An unexpected error occurred', type: 'error' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDisconnect = async (provider: ProviderKey) => {
        setDisconnectingProvider(provider);
        setBanner(null);
        try {
            const response = await fetch(`/api/vault?provider=${encodeURIComponent(provider)}`, {
                method: 'DELETE'
            });
            const body = (await response.json().catch(() => null)) as { error?: string } | null;
            if (response.ok) {
                setProviders(prev => prev.map(p =>
                    p.provider === provider ? { ...p, isConfigured: false } : p
                ));
                setConfirmDisconnect(null);
                const label = providers.find(p => p.provider === provider)?.label ?? provider;
                setBanner({ text: `Disconnected ${label}.`, type: 'success' });
            } else {
                setBanner({ text: body?.error || `Failed to disconnect (${response.status})`, type: 'error' });
            }
        } catch {
            setBanner({ text: 'Network error while disconnecting provider.', type: 'error' });
        } finally {
            setDisconnectingProvider(null);
        }
    };

    return (
        <div className="max-w-6xl mx-auto p-6 space-y-8 text-gray-800">
            {/* Header Section */}
            <div className="space-y-4">
                <h1 className="text-3xl font-bold flex items-center gap-3">
                    <Server className="w-8 h-8 text-blue-600" />
                    Model Manager & API Vault
                </h1>
                <p className="text-gray-600 max-w-3xl text-lg">
                    Manage your AI connections securely. We use a Bring-Your-Own-Key (BYOK) architecture.
                    Your keys are kept strictly server-side in a secure, encrypted PostgreSQL vault and are never exposed to the frontend or saved in version control.
                </p>
            </div>

            {loadError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-center justify-between gap-3 text-sm text-red-700">
                    <span>{loadError}</span>
                    <button
                        type="button"
                        onClick={() => setReloadKey((k) => k + 1)}
                        className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-red-100 cursor-pointer"
                    >
                        Retry
                    </button>
                </div>
            )}

            {banner && (
                <div
                    role={banner.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-xl border p-3 text-sm flex items-center justify-between gap-2 ${
                        banner.type === 'error'
                            ? 'bg-red-50 border-red-200 text-red-700'
                            : 'bg-green-50 border-green-200 text-green-700'
                    }`}
                >
                    <span>{banner.text}</span>
                    <button
                        type="button"
                        onClick={() => setBanner(null)}
                        aria-label="Dismiss notification"
                        className="text-xs underline cursor-pointer"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* Educational / Tutorial Section */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 shadow-sm">
                <h2 className="text-xl font-semibold text-blue-600 mb-4 flex items-center gap-2">
                    <Info className="w-5 h-5" />
                    How HyperNexus Routing Saves You Money
                </h2>
                <div className="grid md:grid-cols-2 gap-6">
                    <div className="bg-surface p-4 rounded-lg shadow-sm border border-blue-100">
                        <div className="flex items-center gap-2 mb-2">
                            <Zap className="w-5 h-5 text-amber-500" />
                            <h3 className="font-bold">Tier 1: Fast & Cheap Models</h3>
                        </div>
                        <p className="text-sm text-gray-600">
                            HyperNexus automatically routes simple tasks (like formatting data, scrubbing contacts, and basic categorization) to high-speed, low-cost models like <strong>Gemini Flash</strong> or <strong>Qwen</strong>.
                        </p>
                    </div>
                    <div className="bg-surface p-4 rounded-lg shadow-sm border border-blue-100">
                        <div className="flex items-center gap-2 mb-2">
                            <Brain className="w-5 h-5 text-purple-500" />
                            <h3 className="font-bold">Tier 2: Frontier Reasoning</h3>
                        </div>
                        <p className="text-sm text-gray-600">
                            When a workflow requires deep contextual understanding (like drafting a complex negotiation email or analyzing legal language), HyperNexus escalates the task to elite models like <strong>GPT-4o</strong> or <strong>Claude 3.5</strong>.
                        </p>
                    </div>
                </div>
            </div>

            {/* Connection Grid */}
            <div className="bg-surface border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                <div className="border-b border-gray-200 bg-gray-50 px-6 py-4 flex items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold flex items-center gap-2">
                        <Shield className="w-5 h-5 text-green-600" />
                        Secure API Connections
                    </h2>
                    {isLoading && (
                        <span role="status" className="text-xs text-gray-500 inline-flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking configured providers…
                        </span>
                    )}
                </div>

                <div className="divide-y divide-gray-100">
                    {providers.map((p, i) => (
                        <React.Fragment key={p.provider}>
                            {p.group !== providers[i - 1]?.group && (
                                <div className="px-6 pt-5 pb-2 bg-gray-50/60">
                                    <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        {p.group}
                                    </h3>
                                </div>
                            )}
                            <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition hover:bg-gray-50">
                                <div>
                                    <h3 className="font-bold text-lg">{p.label}</h3>
                                    <p className="text-sm text-gray-500">{p.tier}</p>
                                    {p.hint && (
                                        <p className="text-xs text-gray-400 mt-1">{p.hint}</p>
                                    )}
                                </div>

                                <div className="flex items-center gap-4">
                                    {p.isConfigured ? (
                                        <div className="flex items-center gap-3">
                                            <span className="flex items-center text-sm font-medium text-green-700 bg-green-100 px-3 py-1 rounded-full">
                                                <Check className="w-4 h-4 mr-1" /> Connected
                                            </span>
                                            {confirmDisconnect === p.provider ? (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={disconnectingProvider === p.provider}
                                                        onClick={() => void handleDisconnect(p.provider)}
                                                        title={`Confirm disconnect ${p.label}`}
                                                        className="inline-flex items-center gap-1 rounded bg-red-600 text-white px-2.5 py-1 text-xs font-medium hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                                                    >
                                                        {disconnectingProvider === p.provider && <Loader2 className="w-3 h-3 animate-spin" />}
                                                        {disconnectingProvider === p.provider ? 'Disconnecting…' : 'Confirm'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={disconnectingProvider === p.provider}
                                                        onClick={() => setConfirmDisconnect(null)}
                                                        className="rounded border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50 cursor-pointer"
                                                    >
                                                        Cancel
                                                    </button>
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setBanner(null);
                                                        setConfirmDisconnect(p.provider);
                                                    }}
                                                    title={`Disconnect ${p.label}`}
                                                    className="text-sm text-red-600 hover:text-red-700 font-medium cursor-pointer"
                                                >
                                                    Disconnect
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => handleConnect(p.provider)}
                                            title={`Connect ${p.label}`}
                                            className="bg-zinc-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-zinc-800 transition cursor-pointer"
                                        >
                                            Connect
                                        </button>
                                    )}
                                </div>
                            </div>
                        </React.Fragment>
                    ))}
                </div>
            </div>

            {/* Modal for adding keys */}
            {activeProvider && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                    <div className="fixed inset-0" aria-hidden="true" onClick={() => { if (!isSaving) setActiveProvider(null); }} />
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="model-connect-dialog-title"
                        className="relative bg-surface rounded-xl shadow-xl w-full max-w-md overflow-hidden"
                    >
                        <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                            <h3 id="model-connect-dialog-title" className="font-bold text-lg">
                                Connect {providers.find(p => p.provider === activeProvider)?.label ?? activeProvider}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setActiveProvider(null)}
                                title="Close"
                                aria-label="Close provider setup dialog"
                                className="text-gray-400 hover:text-gray-600 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveKey} className="p-6 space-y-4">
                            {!providers.find(p => p.provider === activeProvider)?.isLocal && (
                                <div className="space-y-2">
                                    <label htmlFor="provider-api-key" className="block text-sm font-medium text-gray-700">
                                        {providers.find(p => p.provider === activeProvider)?.fieldKind === 'text' ? 'Value' : 'API Key'}
                                    </label>
                                    <div className="relative">
                                        <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                        <input
                                            id="provider-api-key"
                                            type={providers.find(p => p.provider === activeProvider)?.fieldKind === 'text' ? 'text' : 'password'}
                                            required
                                            value={apiKeyInput}
                                            onChange={(e) => setApiKeyInput(e.target.value)}
                                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                            placeholder={`Enter your ${providers.find(p => p.provider === activeProvider)?.label ?? activeProvider}...`}
                                        />
                                    </div>
                                    <p className="text-xs text-gray-500 flex items-center gap-1 mt-2">
                                        <Shield className="w-3 h-3" />
                                        {providers.find(p => p.provider === activeProvider)?.fieldKind === 'text'
                                            ? 'Stored encrypted with the rest of your vault entries.'
                                            : 'Key will be encrypted and stored securely.'}
                                    </p>
                                </div>
                            )}

                            {providers.find(p => p.provider === activeProvider)?.isLocal && (
                                <p className="text-sm text-gray-600">
                                    This is a local MCP orchestrator. Ensure it is running on your local machine to establish the connection. No API key is required.
                                </p>
                            )}

                            {message && (
                                <div
                                    role={message.type === 'error' ? 'alert' : 'status'}
                                    className={`p-3 rounded-md text-sm ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
                                >
                                    {message.text}
                                </div>
                            )}

                            <div className="flex justify-end gap-3 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setActiveProvider(null)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition disabled:opacity-50"
                                >
                                    {isSaving ? 'Connecting...' : 'Securely Connect'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
