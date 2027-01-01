'use client';
// L4 — Transactions: contract-to-close deals with milestone checklists.
// Permission: leads.{read,create,update,delete} (delete = admin only).

import { useCallback, useState } from 'react';
import useSWR from 'swr';

const fetcher = async (url: string) => {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error((body as { error?: string })?.error || 'Failed to load transactions');
  }
  return body;
};

const STATUS_COLOR: Record<string, string> = {
  under_contract: '#d97706',
  closed: '#059669',
  canceled: '#64748b',
};

const STATUS_LABEL: Record<string, string> = {
  under_contract: 'Under Contract',
  closed: 'Closed',
  canceled: 'Canceled',
};

type Milestone = {
  id: string;
  label: string;
  order: number;
  dueDate: string | null;
  completedAt: string | null;
};

type Transaction = {
  id: string;
  status: string;
  salePrice: number | null;
  contractDate: string | null;
  closeDate: string | null;
  commissionPercent: number | null;
  commissionAmount: number | null;
  notes: string | null;
  property: { id: string; address: string; city: string; state: string } | null;
  contact: { id: string; firstName: string; lastName: string | null } | null;
  offer: { id: string; amount: number; status: string } | null;
  milestones: Milestone[];
};

function fmtMoney(n: number | null) {
  if (n === null || n === undefined) return '—';
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function fmtDate(s: string | null) {
  if (!s) return '—';
  return new Date(s).toLocaleDateString();
}

export default function TransactionsCard() {
  const { data, error: loadError, isLoading, mutate } = useSWR('/api/transactions?limit=50', fetcher);
  const transactions: Transaction[] = Array.isArray(data?.transactions) ? data.transactions : [];

  const [propertyId, setPropertyId] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [contractDate, setContractDate] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyTxId, setBusyTxId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [newMilestone, setNewMilestone] = useState<Record<string, string>>({});

  const createTransaction = useCallback(async () => {
    setError(null);
    let parsedPrice: number | null = null;
    if (salePrice.trim() !== '') {
      const n = Number(salePrice);
      if (!Number.isFinite(n) || n <= 0) {
        setError('Sale price must be a positive number.');
        return;
      }
      parsedPrice = n;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: propertyId.trim() || null,
          salePrice: parsedPrice,
          contractDate: contractDate || null,
          closeDate: closeDate || null,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((json as { error?: string }).error || 'Failed to create transaction');
      setPropertyId('');
      setSalePrice('');
      setContractDate('');
      setCloseDate('');
      setNotes('');
      await mutate();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create transaction');
    } finally {
      setBusy(false);
    }
  }, [propertyId, salePrice, contractDate, closeDate, notes, mutate]);

  const updateStatus = useCallback(
    async (id: string, status: string) => {
      setError(null);
      setBusyTxId(id);
      try {
        const res = await fetch(`/api/transactions/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError((json as { error?: string }).error || 'Failed to update transaction status');
          return;
        }
        await mutate();
      } catch {
        setError('Network error while updating transaction status');
      } finally {
        setBusyTxId(null);
      }
    },
    [mutate]
  );

  const toggleMilestone = useCallback(
    async (txId: string, m: Milestone) => {
      setError(null);
      setBusyTxId(txId);
      try {
        const res = await fetch(`/api/transactions/${encodeURIComponent(txId)}/milestones/${encodeURIComponent(m.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ completed: !m.completedAt }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError((json as { error?: string }).error || 'Failed to update milestone');
          return;
        }
        await mutate();
      } catch {
        setError('Network error while updating milestone');
      } finally {
        setBusyTxId(null);
      }
    },
    [mutate]
  );

  const addMilestone = useCallback(
    async (txId: string) => {
      const label = (newMilestone[txId] || '').trim();
      if (!label) return;
      setError(null);
      setBusyTxId(txId);
      try {
        const res = await fetch(`/api/transactions/${encodeURIComponent(txId)}/milestones`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError((json as { error?: string }).error || 'Failed to add milestone');
          return;
        }
        setNewMilestone((s) => ({ ...s, [txId]: '' }));
        await mutate();
      } catch {
        setError('Network error while adding milestone');
      } finally {
        setBusyTxId(null);
      }
    },
    [newMilestone, mutate]
  );

  return (
    <div>
      <p style={{ fontSize: 13, color: '#64748b', marginTop: 0 }}>
        Deal from contract to close: track dates, commission, and a milestone checklist per transaction.
      </p>

      {error && (
        <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} style={{ background: 'transparent', border: 'none', color: '#b91c1c', cursor: 'pointer', fontSize: 12, textDecoration: 'underline' }}>
            Dismiss
          </button>
        </div>
      )}

      <fieldset style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, marginBottom: 16 }}>
        <legend style={{ fontSize: 12, fontWeight: 600, color: '#475569', padding: '0 6px' }}>Open a transaction</legend>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          <label style={{ fontSize: 12, color: '#475569' }}>
            Property ID (optional)
            <input value={propertyId} onChange={(e) => setPropertyId(e.target.value)} placeholder="property id" style={inputStyle} />
          </label>
          <label style={{ fontSize: 12, color: '#475569' }}>
            Sale price
            <input value={salePrice} onChange={(e) => setSalePrice(e.target.value)} placeholder="e.g. 425000" type="number" min="0" style={inputStyle} />
          </label>
          <label style={{ fontSize: 12, color: '#475569' }}>
            Contract date
            <input value={contractDate} onChange={(e) => setContractDate(e.target.value)} type="date" style={inputStyle} />
          </label>
          <label style={{ fontSize: 12, color: '#475569' }}>
            Target close
            <input value={closeDate} onChange={(e) => setCloseDate(e.target.value)} type="date" style={inputStyle} />
          </label>
        </div>
        <label style={{ fontSize: 12, color: '#475569', display: 'block', marginTop: 8 }}>
          Notes
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="commission terms, contingencies, etc." style={inputStyle} />
        </label>
        <button type="button" onClick={createTransaction} disabled={busy} style={primaryBtn}>
          {busy ? 'Opening…' : 'Open transaction'}
        </button>
      </fieldset>

      {isLoading ? (
        <p style={{ color: '#94a3b8', fontSize: 13 }}>Loading transactions...</p>
      ) : loadError ? (
        <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 12px', borderRadius: 8, fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{(loadError as Error).message}</span>
          <button type="button" onClick={() => mutate()} style={smallBtn}>Retry</button>
        </div>
      ) : transactions.length === 0 ? (
        <p style={{ color: '#94a3b8', fontSize: 13 }}>
          No transactions yet. Open a transaction above to track contract-to-close milestones.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {transactions.map((tx) => {
            const milestones = tx.milestones ?? [];
            const done = milestones.filter((m) => m.completedAt).length;
            const total = milestones.length;
            const isOpen = expanded === tx.id;
            return (
              <div key={tx.id} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, background: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14 }}>
                        {tx.property ? `${tx.property.address}, ${tx.property.city}` : 'Unlinked deal'}
                      </strong>
                      <span style={{ fontSize: 11, color: '#fff', background: STATUS_COLOR[tx.status] || '#64748b', borderRadius: 999, padding: '2px 8px' }}>
                        {STATUS_LABEL[tx.status] || tx.status}
                      </span>
                      {total > 0 && (
                        <span style={{ fontSize: 11, color: '#475569' }}>
                          checklist {done}/{total}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      <span>Sale {fmtMoney(tx.salePrice)}</span>
                      <span>Contract {fmtDate(tx.contractDate)}</span>
                      <span>Close {fmtDate(tx.closeDate)}</span>
                      {tx.commissionPercent !== null && tx.commissionPercent !== undefined && <span>Comm {tx.commissionPercent}%</span>}
                      {tx.commissionAmount !== null && tx.commissionAmount !== undefined && <span>{fmtMoney(tx.commissionAmount)}</span>}
                    </div>
                    {tx.contact && (
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        {tx.contact.firstName} {tx.contact.lastName ?? ''}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    {tx.status === 'under_contract' && (
                      <>
                        <button type="button" disabled={busyTxId === tx.id} onClick={() => updateStatus(tx.id, 'closed')} style={smallBtn}>Close</button>
                        <button type="button" disabled={busyTxId === tx.id} onClick={() => updateStatus(tx.id, 'canceled')} style={smallBtn}>Cancel</button>
                      </>
                    )}
                    {tx.status !== 'under_contract' && (
                      <button type="button" disabled={busyTxId === tx.id} onClick={() => updateStatus(tx.id, 'under_contract')} style={smallBtn}>Reopen</button>
                    )}
                    <button type="button" onClick={() => setExpanded(isOpen ? null : tx.id)} style={smallBtn}>
                      {isOpen ? 'Hide' : 'Checklist'}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div style={{ marginTop: 10, borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
                    {milestones.length === 0 ? (
                      <p style={{ fontSize: 12, color: '#94a3b8', margin: '0 0 8px' }}>No milestones yet. Add one below.</p>
                    ) : (
                      <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 8px' }}>
                        {milestones.map((m) => (
                          <li key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', fontSize: 13 }}>
                            <input
                              type="checkbox"
                              aria-label={`Mark ${m.label} ${m.completedAt ? 'incomplete' : 'complete'}`}
                              checked={!!m.completedAt}
                              disabled={busyTxId === tx.id}
                              onChange={() => toggleMilestone(tx.id, m)}
                              style={{ width: 16, height: 16, cursor: 'pointer' }}
                            />
                            <span style={{ textDecoration: m.completedAt ? 'line-through' : 'none', color: m.completedAt ? '#94a3b8' : '#0f172a', flex: 1 }}>
                              {m.label}
                            </span>
                            <span style={{ fontSize: 11, color: '#64748b' }}>{fmtDate(m.dueDate)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        value={newMilestone[tx.id] || ''}
                        onChange={(e) => setNewMilestone((s) => ({ ...s, [tx.id]: e.target.value }))}
                        onKeyDown={(e) => e.key === 'Enter' && addMilestone(tx.id)}
                        placeholder="Add milestone (e.g. Home inspection)"
                        aria-label="New milestone label"
                        style={{ ...inputStyle, flex: 1, margin: 0 }}
                      />
                      <button type="button" disabled={busyTxId === tx.id} onClick={() => addMilestone(tx.id)} style={smallBtn}>Add</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  marginTop: 4,
  padding: '6px 8px',
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  fontSize: 13,
};

const primaryBtn: React.CSSProperties = {
  marginTop: 10,
  padding: '8px 16px',
  background: '#2563eb',
  color: '#fff',
  border: 'none',
  borderRadius: 6,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};

const smallBtn: React.CSSProperties = {
  padding: '4px 10px',
  background: '#f1f5f9',
  color: '#334155',
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  fontSize: 12,
  cursor: 'pointer',
};
