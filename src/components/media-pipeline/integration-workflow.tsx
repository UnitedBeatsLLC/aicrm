'use client';

import { Share2, Globe, Send } from 'lucide-react';
import toast from 'react-hot-toast';

export function IntegrationWorkflow({ listingId }: { listingId?: string }) {
  const handleSyncToSite = () => {
    if (!listingId) {
      toast('Select a listing first — then this can publish to its CRM property site.', {
        icon: '🔧',
        duration: 4000,
      });
      return;
    }
    // Honest disclosure: property-site publish is not wired yet. Do not flip a
    // fake "Connected" badge or invent a target hostname (Dec 9 dual-agent consensus).
    toast(
      `Property-site publish is not wired yet for listing ${listingId} — nothing was sent. Vendor site publish is planned work (tracked in TODO.md).`,
      { icon: '🔧', duration: 5000 },
    );
  };

  const handleDraftSocial = () => {
    toast(
      'Social distribution is not wired yet — OAuth keys are pending for Facebook, Instagram, and LinkedIn. No posts were drafted or sent.',
      { icon: '🔑', duration: 5000 },
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* CRM Landing Page */}
      <div className="bg-background border border-border rounded-xl p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-secondary/10 rounded-lg">
            <Globe className="w-5 h-5 text-secondary" />
          </div>
          <h3 className="font-bold text-lg">CRM Property Site</h3>
        </div>
        <p className="text-sm text-muted-foreground flex-1">
          Create or update the RealEstateCRM property site with the newly generated high-res images
          and 16:9 walkthrough video.{' '}
          <span
            className="text-amber-500/80"
            title="Property-site publish is not wired yet. The status and target below reflect real state only — this will not claim Connected or invent a hostname until a site is actually linked and the publish path exists."
          >
            (Not wired yet — nothing publishes from here.)
          </span>
        </p>
        <div className="bg-muted/20 border border-border rounded-md p-3 text-xs text-muted-foreground space-y-1">
          <div className="flex justify-between">
            <span>Status:</span>
            <span className="font-semibold text-amber-500">Not connected</span>
          </div>
          <div className="flex justify-between">
            <span>Target:</span>
            <span>{listingId ? `Listing ${listingId} — no property site linked` : 'No listing selected'}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSyncToSite}
          className="w-full bg-secondary text-secondary-foreground py-2 rounded-md font-semibold hover:bg-secondary/90 transition-colors"
        >
          Sync to CRM Site
        </button>
      </div>

      {/* Social Publishing */}
      <div className="bg-background border border-border rounded-xl p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Share2 className="w-5 h-5 text-primary" />
          </div>
          <h3 className="font-bold text-lg">Social Distribution</h3>
        </div>
        <p className="text-sm text-muted-foreground flex-1">
          Generate captions and distribute your 9:16 reels and branded graphics to Facebook,
          Instagram, and LinkedIn.{' '}
          <span
            className="text-amber-500/80"
            title="Facebook / Instagram / LinkedIn OAuth is not configured. These checkboxes only mark intended destinations for a future draft flow — they do not represent live connected accounts."
          >
            (Not connected — OAuth keys pending.)
          </span>
        </p>

        <div className="space-y-2">
          <label className="flex items-center gap-2 opacity-70">
            <input
              type="checkbox"
              defaultChecked
              disabled
              className="rounded border-border bg-background text-primary"
            />
            <span className="text-sm">Facebook Page</span>
          </label>
          <label className="flex items-center gap-2 opacity-70">
            <input
              type="checkbox"
              defaultChecked
              disabled
              className="rounded border-border bg-background text-primary"
            />
            <span className="text-sm">Instagram Reels</span>
          </label>
          <label className="flex items-center gap-2 opacity-70">
            <input
              type="checkbox"
              defaultChecked
              disabled
              className="rounded border-border bg-background text-primary"
            />
            <span className="text-sm">LinkedIn Post</span>
          </label>
        </div>

        <button
          type="button"
          onClick={handleDraftSocial}
          className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground py-2 rounded-md font-semibold hover:bg-primary/90 transition-colors"
        >
          <Send className="w-4 h-4" />
          Draft Social Posts
        </button>
      </div>
    </div>
  );
}
