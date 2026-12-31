'use client';

import { useCallback, useState } from 'react';
import HelpCenter from '@/components/HelpCenter';

/**
 * Container for `HelpCenter`.
 *
 * WHY AN ADAPTER: the panel takes `onStartTour` and `onOpenChat` callbacks and does no
 * I/O — it is the missing wiring that left it unreachable. Those two entry points are
 * the whole point of a help center (get me a walkthrough / get me a human), so they have
 * to actually do something.
 *
 * CROSS-COMPONENT COUPLING, and how it is kept loose: the floating help chat is a
 * sibling rendered by `DashboardShell`, not a child of this adapter, so there is no
 * natural prop path to it. Rather than thread callbacks up through the tab shell (which
 * would make every panel aware of every other panel), these adapters talk through a
 * namespaced DOM event. The alternative considered was lifting chat state into the shell;
 * rejected because it would force the generic tab renderer to special-case help.
 *
 * Events used (defined in `helpEvents.ts`):
 *   aicrm:open-help-chat   -> ask the floating chat to open
 *   aicrm:open-help-tour   -> ask the onboarding tour to open
 */
import { OPEN_CHAT_EVENT, OPEN_TOUR_EVENT } from './helpEvents';

interface HelpCenterAdapterProps {
  onNavigate?: (tabId: string) => void;
}

export default function HelpCenterAdapter({ onNavigate }: HelpCenterAdapterProps) {
  const [localTourOpen, setLocalTourOpen] = useState(false);

  const onStartTour = useCallback(() => {
    setLocalTourOpen(false);
    window.dispatchEvent(new CustomEvent(OPEN_TOUR_EVENT));
    if (onNavigate) {
      onNavigate('tour');
    } else {
      setLocalTourOpen(true);
    }
  }, [onNavigate]);

  const onOpenChat = useCallback(() => {
    window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT));
  }, []);

  return (
    <div className="space-y-4">
      <HelpCenter
        onStartTour={onStartTour}
        onOpenChat={onOpenChat}
        onNavigate={onNavigate}
      />
      {/* Fallback notice when rendered outside DashboardShell without an onNavigate prop. */}
      {localTourOpen ? (
        <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
          Open the <strong>Tour</strong> tab to walk through onboarding, or dismiss this notice
          and continue here.
          <button
            type="button"
            onClick={() => setLocalTourOpen(false)}
            className="ml-3 rounded-md bg-blue-600 px-2 py-1 text-white hover:bg-blue-700"
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </div>
  );
}
