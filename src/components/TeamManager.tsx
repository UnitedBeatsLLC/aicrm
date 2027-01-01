'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { Users, UserPlus, Mail, Phone, Trash2, X } from 'lucide-react';

interface Agent {
  id: string;
  title: string | null;
  phone: string | null;
  commissionSplit: number | null;
  licenseNumber: string | null;
  teamId: string | null;
  user: { id: string; name: string | null; email: string; role: string };
  team: { id: string; name: string } | null;
  _count: { managedContacts?: number; contacts?: number; tasks: number; listedProperties: number };
}

interface Team {
  id: string;
  name: string;
  agents: { id: string; user: { name: string | null; email: string } }[];
}

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((body as { error?: string })?.error || 'Failed to load team');
  }
  return body;
};

export default function TeamManager() {
  const { data, error, isLoading, mutate } = useSWR<{ agents: Agent[]; teams: Team[] }>(
    '/api/team',
    fetcher
  );
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [inviting, setInviting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const agents = data?.agents ?? [];
  const teams = data?.teams ?? [];

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setInviteStatus(null);
    try {
      const res = await fetch('/api/team/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setInviteStatus({ tone: 'success', text: body.message || 'Invitation created.' });
        setInviteEmail('');
        setShowInvite(false);
        mutate();
      } else {
        setInviteStatus({ tone: 'error', text: body.error || 'Failed to send invitation.' });
      }
    } catch {
      setInviteStatus({ tone: 'error', text: 'Network error while sending invitation.' });
    } finally {
      setInviting(false);
    }
  };

  const handleRemove = async (id: string) => {
    setActionError(null);
    setRemovingId(id);
    try {
      const res = await fetch(`/api/team/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(body.error || 'Failed to remove team member.');
        return;
      }
      setConfirmRemoveId(null);
      mutate();
    } catch {
      setActionError('Network error while removing team member.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleCommissionChange = async (agent: Agent, value: number) => {
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      setActionError('Commission split must be between 0 and 100.');
      mutate();
      return;
    }
    setActionError(null);
    try {
      const res = await fetch(`/api/team/${encodeURIComponent(agent.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commissionSplit: value }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(body.error || 'Failed to update commission split.');
        mutate();
        return;
      }
      mutate();
    } catch {
      setActionError('Network error while updating commission split.');
      mutate();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Users className="w-5 h-5" /> Team ({agents.length})
        </h2>
        <button
          type="button"
          onClick={() => {
            setInviteStatus(null);
            setShowInvite(true);
          }}
          className="flex items-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
        >
          <UserPlus className="w-4 h-4" /> Invite Agent
        </button>
      </div>

      {inviteStatus && !showInvite && (
        <p
          role={inviteStatus.tone === 'error' ? 'alert' : 'status'}
          className={`text-sm ${inviteStatus.tone === 'error' ? 'text-red-600' : 'text-green-600'}`}
        >
          {inviteStatus.text}
        </p>
      )}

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

      {showInvite && (
        <div className="bg-surface border border-gray-200 rounded-xl p-4">
          <form onSubmit={handleInvite} className="space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-sm">Invite a team member</h3>
              <button
                type="button"
                onClick={() => setShowInvite(false)}
                title="Close"
                aria-label="Close invite form"
                className="p-1 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="email"
              placeholder="agent@brokerage.com"
              aria-label="Agent email address"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              required
            />
            {inviteStatus && (
              <p
                role={inviteStatus.tone === 'error' ? 'alert' : 'status'}
                className={`text-sm ${inviteStatus.tone === 'error' ? 'text-red-600' : 'text-green-600'}`}
              >
                {inviteStatus.text}
              </p>
            )}
            <button
              type="submit"
              disabled={inviting}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {inviting ? 'Sending...' : 'Send Invitation'}
            </button>
          </form>
        </div>
      )}

      {/* Teams */}
      {teams.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-gray-500">Teams</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {teams.map((team) => (
              <div key={team.id} className="bg-surface border border-gray-200 rounded-xl p-4">
                <p className="font-semibold text-gray-900">{team.name}</p>
                <p className="text-sm text-gray-500 mt-1">
                  {team.agents.length} member{team.agents.length !== 1 ? 's' : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {(team.agents ?? []).map((a) => (
                    <span key={a.id} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                      {a.user.name || a.user.email}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Agents table */}
      {isLoading ? (
        <div className="text-center text-gray-400 py-8">Loading team...</div>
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
      ) : agents.length === 0 ? (
        <div className="bg-surface border border-gray-200 rounded-xl p-8 text-center text-gray-400 text-sm">
          No team members yet. Click &quot;Invite Agent&quot; to add someone to your brokerage.
        </div>
      ) : (
        <div className="bg-surface border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Agent</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 hidden md:table-cell">Contact</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 hidden lg:table-cell">Team</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Commission</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 hidden sm:table-cell">Stats</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {agents.map((agent) => (
                <tr key={agent.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{agent.user.name || 'Unnamed'}</p>
                    <p className="text-xs text-gray-500">{agent.user.role}</p>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <div className="text-gray-600 text-xs space-y-0.5">
                      <div className="flex items-center gap-1">
                        <Mail className="w-3 h-3" /> {agent.user.email}
                      </div>
                      {agent.phone && (
                        <div className="flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {agent.phone}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell text-gray-600 text-sm">
                    {agent.team?.name || 'Unassigned'}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      aria-label={`Commission split for ${agent.user.name || agent.user.email}`}
                      defaultValue={agent.commissionSplit ?? 70}
                      onBlur={(e) => {
                        const parsed = parseFloat(e.target.value);
                        if (Number.isNaN(parsed)) {
                          e.target.value = String(agent.commissionSplit ?? 70);
                          return;
                        }
                        handleCommissionChange(agent, parsed);
                      }}
                      className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                    />%
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell text-xs text-gray-500">
                    {agent._count?.managedContacts ?? agent._count?.contacts ?? 0} contacts · {agent._count?.tasks ?? 0} tasks ·{' '}
                    {agent._count?.listedProperties ?? 0} listings
                  </td>
                  <td className="px-4 py-3 text-right">
                    {confirmRemoveId === agent.id ? (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={removingId === agent.id}
                          onClick={() => handleRemove(agent.id)}
                          className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                        >
                          {removingId === agent.id ? 'Removing...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={removingId === agent.id}
                          onClick={() => setConfirmRemoveId(null)}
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
                          setConfirmRemoveId(agent.id);
                        }}
                        title={`Remove ${agent.user.name || agent.user.email}`}
                        aria-label={`Remove ${agent.user.name || agent.user.email}`}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
