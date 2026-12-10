import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Pins the fabricated-state class from the Dec 9 dual-agent consensus:
// one caught fake ("Connected" with no backend) and a broker distrusts
// everything else on the screen. Media-pipeline integration cards must
// never claim a live connection, invent a target hostname, or leave a
// button that looks live but does nothing.

const integrationSrc = readFileSync(
  new URL('../src/components/media-pipeline/integration-workflow.tsx', import.meta.url),
  'utf8',
);
const imageSrc = readFileSync(
  new URL('../src/components/media-pipeline/image-workflow.tsx', import.meta.url),
  'utf8',
);

test('integration card never fakes a Connected badge or invents a target host', () => {
  assert.doesNotMatch(
    integrationSrc,
    /text-green-500">Connected/,
    'green Connected badge is fabricated state until a real link exists',
  );
  assert.doesNotMatch(
    integrationSrc,
    /123-main-st\.realestatecrm\.com/,
    'invented property-site hostname must not appear',
  );
  assert.doesNotMatch(
    integrationSrc,
    />Connected</,
    'bare Connected label must not reappear without a real backend status',
  );
});

test('integration card discloses the not-wired state in visible copy', () => {
  assert.match(
    integrationSrc,
    /Not connected/,
    'status must say Not connected, not imply a live link',
  );
  assert.match(
    integrationSrc,
    /Not wired yet|not wired yet/,
    'property-site path must disclose that it is not wired',
  );
  assert.match(
    integrationSrc,
    /OAuth keys pending/,
    'social path must disclose missing OAuth instead of implying live accounts',
  );
});

test('every integration action button is wired to an honest handler', () => {
  assert.match(integrationSrc, /onClick=\{handleSyncToSite\}/, 'Sync to CRM Site must have a real handler');
  assert.match(integrationSrc, /onClick=\{handleDraftSocial\}/, 'Draft Social Posts must have a real handler');
  assert.match(integrationSrc, /nothing was sent|Nothing was sent|No posts were drafted or sent/, 'handler must say nothing left the system');
});

test('image workflow still discloses placeholder generation', () => {
  assert.match(imageSrc, /Demo — placeholder variants|Demo - placeholder variants/, 'image generate must stay labeled as demo');
});
