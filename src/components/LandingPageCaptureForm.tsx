'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { withBasePath } from '@/lib/base-path';

interface LandingPageCaptureFormProps {
  funnelId: string;
  slug: string;
  ctaLabel: string;
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  } catch {
    // Non-JSON error response
  }
  return fallback;
}

export default function LandingPageCaptureForm({
  funnelId,
  slug,
  ctaLabel,
}: LandingPageCaptureFormProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [companyFax, setCompanyFax] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      setError('Please enter your first name.');
      return;
    }
    if (!email.trim() && !phone.trim()) {
      setError('Please provide an email address or phone number.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const endpoint = withBasePath(
        `/api/public/funnels/${encodeURIComponent(funnelId)}/pages/${encodeURIComponent(slug)}/lead`
      );
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName,
          lastName: lastName || null,
          email: email || null,
          phone: phone || null,
          message: message || null,
          companyFax,
        }),
      });
      if (!res.ok) {
        setError(await readError(res, 'Unable to submit your request. Please try again.'));
        return;
      }
      const body = await res.json().catch(() => ({}));
      setSuccessMessage(
        typeof body?.message === 'string' && body.message.trim()
          ? body.message
          : 'Thank you! Your inquiry has been received.'
      );
    } catch {
      setError('Network error while submitting your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (successMessage) {
    return (
      <div
        role="status"
        className="rounded-xl border border-green-200 bg-green-50 p-6 text-green-900 flex items-start gap-3"
      >
        <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h2 className="font-semibold text-base">Request received</h2>
          <p className="text-sm mt-1 text-green-800">{successMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="lp-first-name" className="block text-sm font-medium text-gray-700 mb-1">
            First name *
          </label>
          <input
            id="lp-first-name"
            type="text"
            required
            maxLength={100}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="lp-last-name" className="block text-sm font-medium text-gray-700 mb-1">
            Last name
          </label>
          <input
            id="lp-last-name"
            type="text"
            maxLength={100}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="lp-email" className="block text-sm font-medium text-gray-700 mb-1">
            Email
          </label>
          <input
            id="lp-email"
            type="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="lp-phone" className="block text-sm font-medium text-gray-700 mb-1">
            Phone
          </label>
          <input
            id="lp-phone"
            type="tel"
            maxLength={32}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="lp-message" className="block text-sm font-medium text-gray-700 mb-1">
          Message or preferred tour time
        </label>
        <textarea
          id="lp-message"
          rows={3}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Honeypot field — hidden from real users, catches naive form bots */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="lp-company-fax">Fax</label>
        <input
          id="lp-company-fax"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={companyFax}
          onChange={(e) => setCompanyFax(e.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || !firstName.trim() || (!email.trim() && !phone.trim())}
        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
        {submitting ? 'Submitting...' : ctaLabel || 'Request Info'}
      </button>
      <p className="text-xs text-gray-500">
        Provide an email address or phone number so the agent can respond to your inquiry.
      </p>
    </form>
  );
}
