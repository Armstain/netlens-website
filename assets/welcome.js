/* NetLens Playground: /welcome tutorial.
 * Every demo button fires a real request (fetch or XHR) at the service-worker
 * mock API, so the NetLens side panel captures it like any other page traffic.
 */
(() => {
  'use strict';
  const NL = window.NL;
  const $ = (id) => document.getElementById(id);
  const KEY = 'netlens-playground:v1';
  const CHAPTERS = Array.from(document.querySelectorAll('.chapter'));
  const LAST = CHAPTERS.length - 1;
  const WS_URL = 'wss://echo.websocket.org';

  /* ================================================================ progress */
  const fresh = () => ({ steps: {}, last: 0, visited: {}, flags: {} });
  let progress = (() => {
    try {
      const p = JSON.parse(localStorage.getItem(KEY));
      if (p && typeof p === 'object') {
        return {
          steps: p.steps || {}, visited: p.visited || {}, flags: p.flags || {},
          last: Number.isInteger(p.last) && p.last >= 0 && p.last <= LAST ? p.last : 0,
        };
      }
    } catch {}
    return fresh();
  })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch {} };

  const stepsOf = (i) => Array.from(CHAPTERS[i].querySelectorAll('.step[data-step]'));
  const isChapterDone = (i) => {
    const steps = stepsOf(i);
    if (!steps.length) return !!progress.visited[i];
    return steps.every((li) => progress.steps[li.dataset.step]);
  };

  /* ================================================================ version */
  const ver = new URLSearchParams(location.search).get('v');
  if (ver && /^[\w.-]{1,20}$/.test(ver)) {
    $('ver').textContent = ver;
    $('ver-line').hidden = false;
    $('hdr-version').textContent = 'v' + ver;
  }

  /* ================================================================ steps UI */
  const CHECK_SVG = '<svg class="check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const stepEls = new Map();

  document.querySelectorAll('.step[data-step]').forEach((li) => {
    const id = li.dataset.step;
    stepEls.set(id, li);
    const box = document.createElement('span');
    box.className = 'box';
    box.innerHTML = CHECK_SVG + '<span class="sr-only state"></span>';
    li.prepend(box);
    if (li.hasAttribute('data-auto')) {
      const tag = document.createElement('span');
      tag.className = 'auto-tag';
      li.append(tag);
    } else {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm step-action';
      btn.textContent = li.dataset.confirm || 'Done';
      btn.addEventListener('click', () => setStep(id, !progress.steps[id]));
      li.append(btn);
    }
    renderStep(li, false);
  });

  function drawCheck(svg) {
    if (!svg || NL.reducedMotion()) return;
    svg.classList.remove('draw');
    void svg.getBoundingClientRect(); // restart the animation
    svg.classList.add('draw');
  }

  function renderStep(li, animate) {
    const done = !!progress.steps[li.dataset.step];
    const was = li.classList.contains('done');
    li.classList.toggle('done', done);
    li.querySelector('.state').textContent = done ? 'Done: ' : 'To do: ';
    const btn = li.querySelector('.step-action');
    if (btn) btn.setAttribute('aria-pressed', String(done));
    const tag = li.querySelector('.auto-tag');
    if (tag) tag.textContent = done ? 'done' : 'ticks itself';
    if (animate && done && !was) drawCheck(li.querySelector('.check'));
  }

  function setStep(id, value = true) {
    const li = stepEls.get(id);
    if (!li || !!progress.steps[id] === value) return;
    const chapter = CHAPTERS.indexOf(li.closest('.chapter'));
    const before = isChapterDone(chapter);
    if (value) progress.steps[id] = true; else delete progress.steps[id];
    save();
    renderStep(li, true);
    const after = isChapterDone(chapter);
    renderRail(before !== after && after ? chapter : -1);
    if (chapter === current) renderChapterState(before !== after && after);
  }

  /* ================================================================ rail */
  const railList = $('rail-list');
  CHAPTERS.forEach((sec, i) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = '#ch-' + i;
    a.innerHTML = `<span class="rail-num">${i}${CHECK_SVG}</span><span class="rail-title"></span><span class="sr-only rail-state"></span>`;
    a.querySelector('.rail-title').textContent = sec.dataset.title;
    li.append(a);
    railList.append(li);
  });
  const railLinks = Array.from(railList.querySelectorAll('a'));

  function renderRail(justCompleted = -1) {
    let count = 0;
    railLinks.forEach((a, i) => {
      const done = isChapterDone(i);
      if (done) count++;
      a.classList.toggle('done', done);
      a.querySelector('.rail-state').textContent = done ? ' (done)' : '';
      if (i === current) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      if (i === justCompleted) drawCheck(a.querySelector('.check'));
    });
    $('rail-count').textContent = `${count} / ${CHAPTERS.length}`;
    $('rail-bar-fill').style.width = (count / CHAPTERS.length) * 100 + '%';
  }

  /* ================================================================ navigation */
  let current = -1;

  function show(i, { focus = false } = {}) {
    i = Math.max(0, Math.min(LAST, i | 0));
    current = i;
    CHAPTERS.forEach((sec, n) => { sec.hidden = n !== i; });
    progress.last = i;
    if (!progress.visited[i]) progress.visited[i] = true;
    save();

    $('btn-prev').disabled = i === 0;
    $('btn-next').hidden = i === LAST;
    $('btn-next').textContent = i === LAST - 1 ? 'Finish →' : 'Next →';
    $('btn-skip').hidden = i === LAST;

    if (i === LAST) renderFinish();

    renderRail();
    renderChapterState(false);
    if (focus) {
      window.scrollTo(0, 0);
      CHAPTERS[i].querySelector('h1').focus({ preventScroll: true });
    }
  }

  function renderChapterState(animate) {
    const done = isChapterDone(current);
    const badge = $('done-badge');
    badge.hidden = !done;
    if (animate) drawCheck(badge.querySelector('.check'));

    // Point at the next thing to do.
    document.querySelectorAll('.pulse-ring').forEach((el) => el.classList.remove('pulse-ring'));
    stepEls.forEach((li) => li.classList.remove('current'));
    let pointer = null;
    if (done) {
      if (current < LAST) $('btn-next').classList.add('pulse-ring');
    } else {
      const next = stepsOf(current).find((li) => !progress.steps[li.dataset.step]);
      if (next) {
        next.classList.add('current');
        const target = next.dataset.target && $(next.dataset.target);
        if (target) target.classList.add('pulse-ring');
        pointer = next.dataset.step === 'c0-pin' ? 'toolbar' : next.dataset.pointer || null;
      }
    }
    $('toolbar-pointer').classList.toggle('show', pointer === 'toolbar');
    $('edge-pointer').classList.toggle('show', pointer === 'edge');
  }

  const fromHash = () => {
    const m = /^#ch-(\d+)$/.exec(location.hash);
    return m ? Number(m[1]) : null;
  };
  window.addEventListener('hashchange', () => {
    const i = fromHash();
    if (i !== null && i !== current) show(i, { focus: true });
  });
  const go = (i) => {
    i = Math.max(0, Math.min(LAST, i));
    if (location.hash === '#ch-' + i) show(i, { focus: true });
    else location.hash = 'ch-' + i;
  };
  $('btn-prev').addEventListener('click', () => go(current - 1));
  $('btn-next').addEventListener('click', () => go(current + 1));
  $('btn-skip').addEventListener('click', () => go(current + 1));

  let resetArmed = null;
  $('btn-reset').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (!resetArmed) {
      btn.textContent = 'Click again to reset';
      resetArmed = setTimeout(() => { btn.textContent = 'Reset progress'; resetArmed = null; }, 3000);
      return;
    }
    clearTimeout(resetArmed); resetArmed = null;
    btn.textContent = 'Reset progress';
    progress = fresh();
    save();
    stepEls.forEach((li) => renderStep(li, false));
    go(0);
    renderRail();
  });

  $('btn-reload').addEventListener('click', () => location.reload());

  /* ================================================================ finish */
  function renderFinish() {
    const list = $('finish-list');
    list.textContent = '';
    let n = 0;
    for (let i = 0; i < LAST; i++) {
      const done = isChapterDone(i);
      if (done) n++;
      const li = document.createElement('li');
      li.className = 'step' + (done ? ' done' : '');
      li.innerHTML = `<span class="box">${CHECK_SVG}</span><div class="txt"><p><a></a></p></div>`;
      const a = li.querySelector('a');
      a.href = '#ch-' + i;
      a.textContent = CHAPTERS[i].dataset.title;
      const sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = done ? ' (done)' : ' (not done)';
      a.after(sr);
      list.append(li);
    }
    $('finish-count').textContent = `${n} of ${LAST} chapters`;
  }

  /* ================================================================ motion helpers */
  // A small "packet" that travels from the button to the right edge, where the panel lives.
  function fly(fromEl) {
    if (!fromEl || NL.reducedMotion()) return;
    const r = fromEl.getBoundingClientRect();
    const dot = document.createElement('div');
    dot.className = 'packet';
    const x = r.left + r.width / 2 - 5;
    const y = r.top + r.height / 2 - 5;
    dot.style.left = x + 'px';
    dot.style.top = y + 'px';
    document.body.append(dot);
    const dx = window.innerWidth - x - 4;
    const anim = dot.animate(
      [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx}px, 0) scale(.7)`, opacity: 0.15 }],
      { duration: 300, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
    );
    anim.onfinish = () => dot.remove();
  }

  /* ================================================================ requests */
  function xhrRequest(method, url, body, headers) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open(method, url);
      for (const [k, v] of Object.entries(headers)) x.setRequestHeader(k, v);
      if (body !== undefined) x.setRequestHeader('content-type', 'application/json');
      x.onload = () => resolve({ status: x.status, text: x.responseText });
      x.onerror = () => reject(new Error('network error'));
      x.send(body === undefined ? null : body);
    });
  }

  async function call(method, path, { body, headers = {}, via = 'fetch', from } = {}) {
    await NL.swReady;
    const url = NL.api(path);
    if (from) fly(from);
    const payload = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body);
    const t0 = performance.now();
    const base = { method, path: '/api/' + path, via };
    try {
      let status, text;
      if (via === 'xhr') {
        ({ status, text } = await xhrRequest(method, url, payload, headers));
      } else {
        const init = { method, headers: { ...headers } };
        if (payload !== undefined) { init.body = payload; init.headers['content-type'] = 'application/json'; }
        const res = await fetch(url, init);
        status = res.status;
        text = await res.text();
      }
      let data = text;
      try { data = JSON.parse(text); } catch {}
      return { ...base, ok: status >= 200 && status < 300, status, data, ms: Math.round(performance.now() - t0) };
    } catch (err) {
      return { ...base, ok: false, status: 0, data: null, error: (err && err.message) || 'failed', ms: Math.round(performance.now() - t0) };
    }
  }

  const statusClass = (s) => (s ? 's' + String(s)[0] : 's0');

  function logResult(el, r, { append = false } = {}) {
    if (!append) el.textContent = '';
    const line = document.createElement('div');
    line.className = 'line';
    const parts = [
      [`${r.method} ${r.path}`, ''],
      [r.status ? String(r.status) : 'failed', statusClass(r.status)],
      [`${r.ms} ms`, ''],
      [r.via === 'xhr' ? 'XHR' : 'fetch', 'muted'],
    ];
    for (const [text, cls] of parts) {
      const s = document.createElement('span');
      s.textContent = text;
      if (cls) s.className = cls;
      line.append(s);
    }
    el.append(line);
    // Keep only the most recent few lines.
    while (el.children.length > 8) el.firstElementChild.remove();
  }

  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const shortDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const itemsOf = (r) => (Array.isArray(r.data) ? r.data : r.data && Array.isArray(r.data.items) ? r.data.items : null);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  /* ================================================================ page start */
  // Fired on every load so chapter 1 can show that NetLens keeps load-time calls,
  // and so chapter 5's shelf reflects any response override after Push & reload.
  NL.swReady.then((ok) => {
    if (!ok) $('sw-banner').hidden = false;
    call('GET', 'config');
    loadShelf();
  });

  /* ================================================================ ch 1 */
  $('btn-products').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const r = await call('GET', 'products', { from: btn });
    logResult($('r-products'), r);
    setStep('c1-fire');
    const out = $('products-out');
    out.textContent = '';
    const items = itemsOf(r);
    if (!r.ok || !items) {
      out.append(el('div', 'error-state', `Couldn't load products (${r.status || 'network error'}).`));
      return;
    }
    if (!items.length) { out.append(el('div', 'empty-state', 'No products.')); return; }
    const table = el('table', 'data');
    table.innerHTML = '<thead><tr><th scope="col">Product</th><th scope="col">SKU</th><th scope="col">Price</th><th scope="col">Stock</th></tr></thead>';
    const tb = el('tbody');
    for (const p of items) {
      const tr = el('tr');
      tr.append(el('td', '', p.name), el('td', 'mono', p.sku || ''), el('td', 'num', money.format(p.price || 0)), el('td', 'num', p.stock === 0 ? 'out' : String(p.stock ?? '')));
      tb.append(tr);
    }
    table.append(tb);
    out.append(table);
  });

  /* ================================================================ ch 2 */
  $('btn-burst').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const out = $('r-burst');
    out.textContent = '';
    fly(btn);
    const jobs = [
      call('GET', 'users'),
      call('GET', 'orders', { via: 'xhr' }),
      call('POST', 'graphql', { body: { query: 'query Catalog { products { id name price } }', operationName: 'Catalog' } }),
      call('GET', 'products/p-999'),
      call('GET', 'reports/daily'),
      call('GET', 'users/u-1043', { via: 'xhr' }),
    ];
    for (const j of jobs) j.then((r) => logResult(out, r, { append: true }));
    await Promise.all(jobs);
    setStep('c2-burst');
  });

  /* ================================================================ ch 3 */
  $('btn-user').addEventListener('click', async (e) => {
    const r = await call('GET', 'users/u-1042', { via: 'xhr', from: e.currentTarget });
    logResult($('r-inspect'), r, { append: true });
    const dl = $('user-out');
    dl.textContent = '';
    if (r.ok && r.data) for (const [k, v] of Object.entries(r.data)) dl.append(el('dt', '', k), el('dd', '', String(v)));
    else dl.append(el('dt', '', 'error'), el('dd', 's5', String(r.status || r.error)));
    maybeDone3('btn-user');
  });
  $('btn-gql').addEventListener('click', async (e) => {
    const r = await call('POST', 'graphql', {
      from: e.currentTarget,
      body: { operationName: 'ProductById', query: 'query ProductById($id: ID!) { product(id: $id) { id name price stock releasedAt } }', variables: { id: 'p-402' } },
    });
    logResult($('r-inspect'), r, { append: true });
    maybeDone3('btn-gql');
  });
  const fired3 = new Set();
  function maybeDone3(id) {
    fired3.add(id);
    $(id).classList.remove('pulse-ring');
    if (fired3.has('btn-user') && fired3.has('btn-gql')) setStep('c3-fire');
    else if (current === 3) $(id === 'btn-user' ? 'btn-gql' : 'btn-user').classList.add('pulse-ring');
  }

  /* ================================================================ ch 4 */
  const SESSION = 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1LTEwNDIiLCJuYW1lIjoiU2FtIFJpdmVyYSIsInJvbGUiOiJjdXN0b21lciIsImlhdCI6MTc5NjAwMDAwMCwiZXhwIjoxODI3NTM2MDAwfQ.cGxheWdyb3VuZC1kZW1vLXNpZ25hdHVyZS1ub3Qtc2V';
  let ownPosts = 0;
  let serverPosts = 0;
  const renderCounts = () => {
    $('order-counts').textContent = `${ownPosts} from this page · ${Math.max(0, serverPosts - ownPosts)} replayed`;
  };
  $('btn-order').addEventListener('click', async (e) => {
    const qty = Math.max(1, Math.min(9, Number($('order-qty').value) || 1));
    ownPosts++;
    const r = await call('POST', 'orders', {
      from: e.currentTarget,
      headers: { authorization: SESSION },
      body: { items: [{ productId: $('order-product').value, qty }], coupon: null },
    });
    logResult($('r-order'), r);
    if (r.ok && r.data) {
      $('r-order').append(el('div', 'line', `→ order ${r.data.id} · ${r.data.status} · total ${money.format(r.data.total)}`));
    }
    setStep('c4-post');
    renderCounts();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      const m = e.data || {};
      if (m.type === 'api-hit' && m.method === 'POST' && m.path.startsWith('/orders')) {
        serverPosts++;
        renderCounts();
        // More POSTs reached the server than the page sent itself: that's a replay.
        if (serverPosts > ownPosts) setStep('c4-send');
      }
      if (m.type === 'state' && m.state) {
        $('opt-latency').checked = !!m.state.latency;
        $('opt-break').checked = !!m.state.breakUsers;
      }
    });
  }

  /* ================================================================ ch 5 */
  async function loadShelf(from) {
    const r = await call('GET', 'products', { from });
    const shelf = $('shelf');
    shelf.textContent = '';
    const items = itemsOf(r);
    let overridden = false;
    if (!r.ok) {
      overridden = r.status >= 400;
      const box = el('div', 'error-state');
      box.append(el('strong', '', "Couldn't load products"), document.createTextNode(r.status ? `The server answered ${r.status}. Try again in a moment.` : 'The request failed before reaching the server.'));
      shelf.append(box);
    } else if (!items) {
      overridden = true;
      const box = el('div', 'error-state');
      box.append(el('strong', '', 'Unexpected response'), document.createTextNode('The page expected an "items" array.'));
      shelf.append(box);
    } else if (!items.length) {
      overridden = true;
      const box = el('div', 'empty-state');
      box.append(el('strong', '', 'No products yet'), document.createTextNode('New stock arrives every week. Check back soon.'));
      shelf.append(box);
    } else {
      const table = el('table', 'data');
      const tb = el('tbody');
      for (const p of items) {
        const tr = el('tr');
        tr.append(el('td', '', p.name), el('td', 'num', money.format(p.price || 0)));
        tb.append(tr);
      }
      table.append(tb);
      shelf.append(table);
    }
    if (overridden && navigator.serviceWorker && navigator.serviceWorker.controller) {
      progress.flags.ovrSeen = true;
      save();
      setStep('c5-push');
    } else if (progress.flags.ovrSeen && items && items.length) {
      setStep('c5-remove');
    }
  }
  $('btn-shelf').addEventListener('click', (e) => loadShelf(e.currentTarget));

  /* ================================================================ ch 6 */
  const handPlain = '{"cart":["p-204","p-517"],"step":"payment"}';
  $('hand-value').textContent = Array.from(new TextEncoder().encode(handPlain), (b) => b.toString(16).padStart(2, '0')).join('');
  { const u = new URL(NL.api('account')); $('rule-pattern').textContent = `${u.host}/${u.pathname.split('/').filter(Boolean)[0]}/*`; }

  $('btn-account').addEventListener('click', async (e) => {
    const r = await call('GET', 'account', { from: e.currentTarget });
    logResult($('r-account'), r);
    const dl = $('account-out');
    dl.textContent = '';
    if (r.ok && r.data) {
      for (const k of ['profile', 'token', 'prefs']) {
        const v = String(r.data[k] || '');
        dl.append(el('dt', '', k), el('dd', '', v.length > 64 ? v.slice(0, 64) + '…' : v));
      }
    }
    setStep('c6-fire');
  });

  /* ================================================================ ch 7 */
  $('btn-featured').addEventListener('click', async (e) => {
    const r = await call('GET', 'products/featured', { via: 'xhr', from: e.currentTarget });
    logResult($('r-featured'), r);
    const wrap = $('featured');
    wrap.textContent = '';
    const list = r.ok && r.data && Array.isArray(r.data.featured) ? r.data.featured : [];
    const tpl = $('tpl-card');
    for (const p of list) {
      const card = tpl.content.firstElementChild.cloneNode(true);
      const img = card.querySelector('img');
      img.src = p.image;
      img.alt = `Photo of ${p.name}`;
      card.querySelector('.name').textContent = p.name;
      card.querySelector('.price').textContent = money.format(p.price);
      card.querySelector('.date').textContent = 'Released ' + shortDate(p.releasedAt);
      wrap.append(card);
    }
    if (!list.length) wrap.append(el('div', 'error-state', `Couldn't load featured products (${r.status || 'network error'}).`));
    setStep('c7-fire');
  });

  /* ================================================================ ch 9 */
  let fails = 0;
  $('btn-fail').addEventListener('click', async (e) => {
    fails++;
    $('fail-count').textContent = `(${Math.min(fails, 3)} of 3)`;
    if (fails >= 3) setStep('c9-fire');
    const r = await call('GET', 'reports/daily', { from: e.currentTarget });
    logResult($('r-fail'), r, { append: true });
  });
  $('btn-offline').addEventListener('click', async (e) => {
    const r = await call('GET', 'offline', { from: e.currentTarget });
    logResult($('r-fail'), r, { append: true });
  });

  /* ================================================================ ch 10 */
  let ws = null;
  let wsSent = 0;
  let wsTimer = null;
  const wsLog = (cls, text) => {
    const line = el('div', cls, text);
    $('ws-log').append(line);
    $('ws-log').scrollTop = $('ws-log').scrollHeight;
  };
  const wsButtons = (open) => { $('btn-ws-send').disabled = !open; $('btn-ws-close').disabled = !open; $('btn-ws-open').disabled = open; };
  const wsSkip = (why) => {
    clearTimeout(wsTimer);
    wsLog('sys', `Skipped: ${why}. You can carry on.`);
    setStep('c10-ws');
  };

  $('btn-ws-open').addEventListener('click', (e) => {
    if (ws && ws.readyState < 2) return;
    fly(e.currentTarget);
    wsLog('sys', `connecting to ${WS_URL} …`);
    try { ws = new WebSocket(WS_URL); } catch { wsSkip('no connection'); return; }
    let opened = false;
    wsTimer = setTimeout(() => { if (!opened) { try { ws.close(); } catch {} wsSkip('no connection'); } }, 6000);
    ws.addEventListener('open', () => { opened = true; clearTimeout(wsTimer); wsButtons(true); wsLog('sys', 'open'); $('btn-ws-send').classList.add('pulse-ring'); });
    ws.addEventListener('message', (m) => wsLog('in', '↓ ' + (typeof m.data === 'string' ? m.data : '[binary]')));
    ws.addEventListener('error', () => { if (!opened) wsSkip('no connection'); });
    ws.addEventListener('close', () => { wsButtons(false); if (opened) wsLog('sys', 'closed'); });
  });
  $('btn-ws-send').addEventListener('click', (e) => {
    if (!ws || ws.readyState !== 1) return;
    const input = $('ws-msg');
    ws.send(input.value);
    wsLog('out', '↑ ' + input.value);
    fly(e.currentTarget);
    wsSent++;
    input.value = input.value.replace(/("seq":)(\d+)/, (_, a, n) => a + (Number(n) + 1));
    if (wsSent >= 2) { setStep('c10-ws'); e.currentTarget.classList.remove('pulse-ring'); }
  });
  $('btn-ws-close').addEventListener('click', () => { if (ws) ws.close(1000, 'done'); });

  let es = null;
  $('btn-sse').addEventListener('click', async (e) => {
    if (es) return;
    await NL.swReady;
    fly(e.currentTarget);
    const status = $('sse-status');
    let n = 0;
    status.textContent = 'connecting…';
    es = new EventSource(NL.api('stream'));
    es.addEventListener('price', (m) => {
      n++;
      try { status.textContent = `${n} of 5 · Aurora 14 now ${money.format(JSON.parse(m.data).price)}`; } catch {}
    });
    es.addEventListener('done', () => {
      es.close(); es = null;
      status.textContent = `${n} events received · stream closed`;
      setStep('c10-sse');
    });
    es.addEventListener('error', () => {
      if (!es) return;
      es.close(); es = null;
      status.textContent = n ? `${n} events received · stream closed` : 'Stream unavailable';
      if (n) setStep('c10-sse');
    });
  });

  const logged = new Set();
  const markLog = (kind) => { logged.add(kind); if (logged.has('warn') && logged.has('error')) setStep('c10-log'); };
  $('btn-warn').addEventListener('click', () => { console.warn('[playground] Keystone 75% Keyboard (p-318) is out of stock; showing "notify me"'); markLog('warn'); });
  $('btn-error').addEventListener('click', () => { console.error(new Error('Checkout failed: payment provider answered 502')); markLog('error'); });
  $('btn-log').addEventListener('click', () => { console.log('[playground] cart updated', { items: 2, subtotal: 428.5 }); });

  /* ================================================================ ch 11 */
  $('return-url').textContent = location.origin + location.pathname + '#ch-11';
  if (progress.flags.ch11Left) {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (!nav || nav.type !== 'reload') setStep('c11-close');
  }
  window.addEventListener('pagehide', () => {
    if (current === 11) { progress.flags.ch11Left = true; save(); }
  });

  /* ================================================================ mock API settings */
  const pushState = (patch) => {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (sw) sw.postMessage({ type: 'set-state', patch });
  };
  $('opt-latency').addEventListener('change', (e) => pushState({ latency: e.target.checked }));
  $('opt-break').addEventListener('change', (e) => pushState({ breakUsers: e.target.checked }));
  NL.swReady.then((ok) => { if (ok) navigator.serviceWorker.controller.postMessage({ type: 'get-state' }); });

  /* ================================================================ start */
  const start = fromHash();
  show(start !== null ? start : progress.last);
  if (start === null && progress.last) history.replaceState(null, '', '#ch-' + progress.last);
})();
