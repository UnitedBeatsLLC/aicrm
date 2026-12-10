// Drive the Muse.ai chat tab over Edge CDP (:9222) — DOM/input automation.
// WHY: the owner wants a dual-agent E2E audit where Muse.ai independently sweeps the
// site with its own browser and reports back. This script attaches to the open Muse.ai
// tab, inspects its chat DOM (input + message stream), dispatches a prompt, and can
// poll for the reply. It never closes/destroys the user's tab.
//
// Usage:
//   node scripts/muse-dispatch.mjs inspect            # dump input/buttons/messages
//   node scripts/muse-dispatch.mjs send "<prompt>"    # type + submit a prompt
//   node scripts/muse-dispatch.mjs tail [seconds]     # poll the message stream
const CDP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';

function connect(tab) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    let id = 0;
    const pending = new Map();
    ws.onopen = () =>
      resolve({
        send: (method, params = {}) =>
          new Promise((res, rej) => {
            const mid = ++id;
            pending.set(mid, { res, rej });
            ws.send(JSON.stringify({ id: mid, method, params }));
          }),
        close: () => ws.close(),
      });
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) {
        const { res, rej } = pending.get(m.id);
        pending.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
      }
    };
    ws.onerror = (e) => reject(new Error('ws error: ' + (e.message || 'unknown')));
  });
}

async function findMuseTab() {
  // Target a chat tab by URL substring (CHAT_TARGET), defaulting to muse.ai. Since
  // Meta's Muse is app-only (no web chat), the multi-model critique runs against
  // whichever real chat tab is named, e.g. CHAT_TARGET=gemini.google or =copilot.
  const target = (process.env.CHAT_TARGET || 'muse.ai').toLowerCase();
  const list = await (await fetch(`${CDP}/json/list`)).json();
  return list.find((t) => t.type === 'page' && (t.url || '').toLowerCase().includes(target));
}

const [, , cmd, ...rest] = process.argv;
const tab = await findMuseTab();
if (!tab) {
  console.error('NO_MUSE_TAB: no muse.ai page target found on', CDP);
  process.exit(2);
}
const cdp = await connect(tab);
const evalJs = async (expression) =>
  (await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))
    ?.result?.value;

if (cmd === 'inspect') {
  const info = await evalJs(`(() => {
    const pick = (el) => ({ tag: el.tagName, type: el.type||'', ph: el.placeholder||'', al: el.getAttribute('aria-label')||'', cls: (el.className||'').toString().slice(0,80) });
    const editable = [...document.querySelectorAll('textarea, input[type=text], [contenteditable=true]')].map(pick);
    const buttons = [...document.querySelectorAll('button')].slice(-15).map(b => ({ txt: (b.innerText||'').trim().slice(0,24), al: b.getAttribute('aria-label')||'', cls: (b.className||'').toString().slice(0,60) }));
    return { url: location.href, editable, buttons, bodyLen: document.body.innerText.length };
  })()`);
  console.log(JSON.stringify(info, null, 2));
} else if (cmd === 'send') {
  const prompt = rest.join(' ');
  const ok = await evalJs(`(() => {
    const el = [...document.querySelectorAll('textarea, [contenteditable=true], input[type=text]')].find(e => e.offsetParent !== null);
    if (!el) return 'NO_INPUT';
    el.focus();
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      // React-controlled inputs ignore a plain el.value = assignment (value tracker),
      // so set through the native prototype setter, then fire a bubbled input event.
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(prompt)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      el.textContent = ${JSON.stringify(prompt)};
      el.dispatchEvent(new InputEvent('input', { bubbles: true }));
    }
    return 'SET';
  })()`);
  console.log('set input:', ok);
  // Submit by CLICKING the real send button. A synthetic Enter keydown does NOT
  // reliably fire a React form submit (the message sat unsent in the box), so we
  // click the actual control: a send/submit button in the input's form, preferring
  // an aria-label/type match and falling back to the last visible button.
  // Submit with a REAL Enter key via CDP Input.dispatchKeyEvent — a browser-level key
  // event React's onKeyDown/onSubmit actually honor (a synthetic DOM KeyboardEvent does
  // not, which is why the message sat unsent). Ensure the input has focus first.
  await evalJs(`(() => {
    const el = [...document.querySelectorAll('textarea, [contenteditable=true], input[type=text]')].find(e => e.offsetParent !== null);
    if (el) el.focus();
    return 'FOCUSED';
  })()`);
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    windowsVirtualKeyCode: 13,
    key: 'Enter',
    code: 'Enter',
  });
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    windowsVirtualKeyCode: 13,
    key: 'Enter',
    code: 'Enter',
  });
  console.log('sent real Enter via CDP');
  // Submission relies SOLELY on the real CDP Enter above. An earlier button-click
  // fallback over-matched (b.type === 'submit' hits ANY form button, e.g. "Back to
  // main chat") and clicked the wrong control in a live shared thread — removed. The
  // real Enter is the reliable submit for these chat editors.
  console.log('submitted prompt (' + prompt.length + ' chars)');
} else if (cmd === 'tabs') {
  // Dump [role=tab] elements: their text + how "active" is marked. Diagnostic for
  // distinguishing a genuinely dead tab from a detection mismatch (the QA tool
  // reads aria-selected / data-state; if a page marks active differently, the tab
  // is flagged dead when it actually works).
  const info = await evalJs(`(() => [...document.querySelectorAll('[role=tab]')].map((el) => ({
    text: (el.textContent || '').trim().slice(0, 30),
    ariaSelected: el.getAttribute('aria-selected'),
    dataState: el.getAttribute('data-state'),
    ariaCurrent: el.getAttribute('aria-current'),
    cls: (el.className || '').toString().slice(0, 60),
    tag: el.tagName,
  })))()`);
  console.log(JSON.stringify(info, null, 2));
} else if (cmd === 'click') {
  const target = rest.join(' ');
  const ok = await evalJs(`(() => {
    const byLabel = ${JSON.stringify(target)};
    const el = [...document.querySelectorAll('button, [role=button], a')].find((e) =>
      (e.getAttribute('aria-label') || '').toLowerCase().includes(byLabel.toLowerCase()) ||
      (e.innerText || '').trim().toLowerCase().includes(byLabel.toLowerCase()));
    if (!el) return 'NOT_FOUND';
    el.click();
    return 'CLICKED:' + (el.getAttribute('aria-label') || el.innerText || '').trim().slice(0, 30);
  })()`);
  console.log('click result:', ok);
} else if (cmd === 'tail') {
  const secs = Number(rest[0] || 20);
  const start = Date.now();
  let last = '';
  while ((Date.now() - start) / 1000 < secs) {
    const txt = await evalJs(`document.body.innerText`);
    if (txt && txt !== last) {
      last = txt;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  console.log('--- message stream tail ---');
  console.log((last || '').slice(-3000));
} else {
  console.log('commands: inspect | click "<label or text>" | send "<prompt>" | tail [seconds]');
}
cdp.close();
