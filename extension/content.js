// MoonPay Orbit — content script.
// It only ever reads the page address. On x.com/moonpay it adds the space theme and the Launch button.
// On X's post window it attaches your share card if you just pressed "Share on X" in the game.
(() => {
  const ID = 'mpo-';
  let last = '', game = null, spawnTimers = [];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const onMoonpay = () => /^\/moonpay\/?$/i.test(location.pathname);
  const onCompose = () => /^\/(intent\/(post|tweet)|compose\/(post|tweet))/i.test(location.pathname);
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- space theme ---------- */
  function buildSky() {
    const s = document.createElement('div');
    s.id = ID + 'sky';
    let html = '';
    for (let i = 0; i < 70; i++) {
      const size = i % 7 === 0 ? rnd(12, 18) : rnd(4, 10);
      html += `<i style="left:${rnd(0, 100).toFixed(2)}%;top:${rnd(0, 100).toFixed(2)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;animation-delay:${rnd(0, 5).toFixed(2)}s;animation-duration:${rnd(2.2, 5.5).toFixed(2)}s"></i>`;
    }
    s.innerHTML = html;
    return s;
  }

  function meteor(sky) {
    const m = document.createElement('div');
    m.className = ID + 'met';
    const size = rnd(26, 48);
    m.style.setProperty('--s', size + 'px');
    m.innerHTML = '<span class="tail"></span><span class="rock"></span>';
    sky.appendChild(m);
    const W = innerWidth, H = innerHeight;
    const fromLeft = Math.random() < .5;
    const x0 = fromLeft ? rnd(-0.1, 0.5) * W : rnd(0.5, 1.1) * W, y0 = -80;
    const dx = (fromLeft ? 1 : -1) * rnd(0.45, 0.8) * W, dy = rnd(0.7, 1.1) * H;
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const dur = rnd(2200, 3600);
    m.animate([
      { transform: `translate(${x0}px,${y0}px) rotate(${ang}deg)`, opacity: 0 },
      { opacity: 1, offset: .12 },
      { opacity: 1, offset: .85 },
      { transform: `translate(${x0 + dx}px,${y0 + dy}px) rotate(${ang}deg)`, opacity: 0 }
    ], { duration: dur, easing: 'cubic-bezier(.3,.1,.7,1)' }).onfinish = () => m.remove();
  }

  function ufo(sky) {
    const u = document.createElement('div');
    u.className = ID + 'ufo';
    const scale = rnd(.8, 1.25);
    u.innerHTML = '<div class="bob" style="--k:' + scale.toFixed(2) + '"><span class="beam"></span><span class="dome"></span><span class="disc"><b></b><b></b><b></b><b></b><b></b></span></div>';
    sky.appendChild(u);
    const W = innerWidth, H = innerHeight;
    const ltr = Math.random() < .5;
    const y = rnd(.08, .7) * H, y2 = y + rnd(-.15, .15) * H;
    const dur = rnd(13000, 20000);
    u.animate([
      { transform: `translate(${ltr ? -200 : W + 200}px,${y}px)` },
      { transform: `translate(${ltr ? W * .45 : W * .55}px,${(y + y2) / 2 - 40}px)`, offset: .5 },
      { transform: `translate(${ltr ? W + 200 : -200}px,${y2}px)` }
    ], { duration: dur, easing: 'ease-in-out' }).onfinish = () => u.remove();
  }

  function startSky(sky) {
    if (calm) return;
    const loopM = () => { meteor(sky); spawnTimers.push(setTimeout(loopM, rnd(2500, 6500))); };
    const loopU = () => { ufo(sky); spawnTimers.push(setTimeout(loopU, rnd(14000, 24000))); };
    spawnTimers.push(setTimeout(loopM, 900), setTimeout(loopU, 1800));
  }
  function stopSky() { spawnTimers.forEach(clearTimeout); spawnTimers = []; }

  /* ---------- launch button (bottom centre of the screen) ---------- */
  function launchButton() {
    const b = document.createElement('button');
    b.id = ID + 'launch';
    b.type = 'button';
    b.title = 'Launch MoonPay Orbit';
    b.innerHTML = '<span class="dot"></span><span class="t">Launch MoonPay Orbit</span>';
    b.addEventListener('click', openGame);
    return b;
  }
  function placeLaunch() {
    if (!document.getElementById(ID + 'launch')) document.body.appendChild(launchButton());
  }

  function activate() {
    if (!document.getElementById(ID + 'sky')) {
      const sky = buildSky();
      document.body.appendChild(sky);
      startSky(sky);
    }
    placeLaunch();
  }

  function deactivate() {
    closeGame(); stopSky();
    ['sky', 'launch'].forEach(k => { const el = document.getElementById(ID + k); if (el) el.remove(); });
  }

  /* ---------- game overlay ---------- */
  function openGame() {
    if (game) return;
    const veil = document.createElement('div');
    veil.id = ID + 'veil';
    const f = document.createElement('iframe');
    f.id = ID + 'game';
    f.src = chrome.runtime.getURL('game.html');
    f.allow = 'autoplay; clipboard-write';
    f.setAttribute('allowtransparency', 'true');
    f.style.colorScheme = 'dark';
    f.addEventListener('load', () => { try { f.focus(); f.contentWindow.focus(); } catch (e) {} });
    document.body.append(veil, f);
    document.documentElement.classList.add(ID + 'open');
    game = { veil, f };
  }

  function closeGame() {
    if (!game) return;
    game.veil.remove(); game.f.remove(); game = null;
    document.documentElement.classList.remove(ID + 'open');
  }

  window.addEventListener('message', e => {
    if (game && e.source === game.f.contentWindow && e.data && e.data.type === 'orbit-close') closeGame();
  });
  window.addEventListener('keydown', e => { if (game && e.key === 'Escape') closeGame(); });

  /* ---------- attach the share card on X's post window (you still press Post) ---------- */
  let attaching = false;
  function tryAttach() {
    if (attaching) return;
    chrome.storage.local.get('pendingShare', ({ pendingShare }) => {
      if (!pendingShare || Date.now() - pendingShare.ts > 3 * 60 * 1000) return;
      attaching = true;
      const started = Date.now();
      const tick = setInterval(() => {
        const input = document.querySelector('input[data-testid="fileInput"]');
        if (input) {
          clearInterval(tick);
          fetch(pendingShare.img).then(r => r.blob()).then(blob => {
            const file = new File([blob], 'moonpay-orbit.png', { type: 'image/png' });
            const dt = new DataTransfer();
            dt.items.add(file);
            input.files = dt.files;
            input.dispatchEvent(new Event('change', { bubbles: true }));
            chrome.storage.local.remove('pendingShare');
            toast('MoonPay Orbit card attached. Press Post when you are ready.');
          }).catch(() => toast('Could not attach the card. Press ⌘V (Ctrl+V) to paste it.'))
            .finally(() => { attaching = false; });
        } else if (Date.now() - started > 15000) {
          clearInterval(tick); attaching = false;
          toast('Press ⌘V (Ctrl+V) to paste your MoonPay Orbit card.');
        }
      }, 400);
    });
  }

  function toast(text) {
    const t = document.createElement('div');
    t.id = ID + 'toast';
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 5000);
  }

  function check() {
    const changed = location.href !== last;
    last = location.href;
    if (onMoonpay()) activate();
    else if (changed) deactivate();
    if (changed && onCompose()) tryAttach();
  }
  check();
  setInterval(check, 600);
})();
