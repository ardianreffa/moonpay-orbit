// MoonPay Orbit — background worker.
// Only two jobs: talk to the leaderboard server, and open the X post window for sharing.
const API = 'http://150.109.24.35:8787';

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg && msg.type === 'lb') {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    fetch(API + msg.path, {
      signal: ctrl.signal,
      method: msg.method || 'GET',
      headers: { 'content-type': 'application/json' },
      body: msg.body ? JSON.stringify(msg.body) : undefined
    })
      .then(r => r.json())
      .then(d => reply({ ok: true, d }))
      .catch(e => reply({ ok: false, e: String(e) }))
      .finally(() => clearTimeout(timer));
    return true;
  }
  if (msg && msg.type === 'share') {
    chrome.storage.local.set({ pendingShare: { img: msg.img, ts: Date.now() } }, () => {
      chrome.tabs.create({ url: msg.url });
      reply({ ok: true });
    });
    return true;
  }
});

// First install: open a short welcome page with how to play.
chrome.runtime.onInstalled.addListener(d => {
  if (d.reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
});

// Toolbar icon: take the player straight to the @moonpay profile.
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: 'https://x.com/moonpay' }));
