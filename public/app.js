// MedNova landing page: a synthetic patient's day, drawn the way the care portal draws it.
// Every number here is made up; the shapes follow a typical levodopa day (doses at 7, 11, 3 and 7).
(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SVG = 'http://www.w3.org/2000/svg';
  const H = 3600;
  const DAY_START = 6 * H, DAY_END = 23 * H, WINDOW = 10;
  const DOSES = [7, 11, 15, 19].map((h) => h * H);

  // ---------- A synthetic day, one value per 10-second window ----------
  function rng(seed) {
    return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const rand = rng(20261130);
  const gauss = () => { const u = rand() || 1e-9, v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const sig = (x) => 1 / (1 + Math.exp(-x));
  const phases = Array.from({ length: 6 }, () => rand() * Math.PI * 2);
  const n = (DAY_END - DAY_START) / WINDOW;
  const times = new Float64Array(n), tremor = new Float32Array(n), dysk = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = DAY_START + i * WINDOW;
    const last = DOSES.filter((d) => d <= t).pop();
    const dt = last === undefined ? 99 : (t - last) / H;
    const on = last === undefined ? 0 : sig((dt - 0.45) / 0.12) * (1 - sig((dt - 3.15) / 0.22));
    const drift = 0.18 * Math.sin(t / 1900 + phases[0]) + 0.12 * Math.sin(t / 610 + phases[1]) + 0.08 * Math.sin(t / 170 + phases[2]);
    let v = 0.25 + 3.15 * (1 - on) + drift + 0.32 * gauss() * (0.5 + 0.5 * (1 - on));
    tremor[i] = Math.max(0, Math.min(4, v));
    times[i] = t;
    const d = last === undefined ? 0 : 0.58 * Math.exp(-(((dt - 1.55) / 0.55) ** 2));
    dysk[i] = Math.max(0, Math.min(1, d + 0.04 * Math.sin(t / 900 + phases[3]) + 0.03 * gauss()));
  }

  // Means, lows and highs over bins of `step` seconds between a and b.
  function bins(a, b, step) {
    const out = [];
    const start = Math.floor((a - DAY_START) / step) * step + DAY_START;
    for (let s = start; s < b; s += step) {
      const i0 = Math.max(0, Math.floor((s - DAY_START) / WINDOW)), i1 = Math.min(n, Math.floor((s + step - DAY_START) / WINDOW));
      if (i1 <= i0) continue;
      let sum = 0, lo = 4, hi = 0, ds = 0;
      for (let i = i0; i < i1; i++) { sum += tremor[i]; lo = Math.min(lo, tremor[i]); hi = Math.max(hi, tremor[i]); ds += dysk[i]; }
      const k = i1 - i0;
      out.push({ t: s + (k * WINDOW) / 2, mean: sum / k, lo, hi, dys: ds / k });
    }
    return out;
  }

  const fmt = (t, withMin) => {
    const h = Math.floor(t / H) % 24, m = Math.floor((t % H) / 60);
    const hh = h % 12 === 0 ? 12 : h % 12, ap = h < 12 ? 'am' : 'pm';
    return withMin || m ? `${hh}:${String(m).padStart(2, '0')} ${ap}` : `${hh} ${ap}`;
  };
  const el = (name, attrs = {}, parent) => {
    const e = document.createElementNS(SVG, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  const pathOf = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');

  // ---------- Hero: the whole day, drawn in ----------
  function drawHero() {
    const svg = document.getElementById('hero-chart');
    if (!svg) return;
    const w = svg.clientWidth || 640, h = svg.clientHeight || 230;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.textContent = '';
    const pad = { l: 4, r: 4, t: 8, b: 22 };
    const x = (t) => pad.l + ((t - DAY_START) / (DAY_END - DAY_START)) * (w - pad.l - pad.r);
    const y = (v) => pad.t + (1 - v / 4) * (h - pad.t - pad.b);
    for (const v of [1, 2, 3]) el('line', { x1: pad.l, x2: w - pad.r, y1: y(v), y2: y(v), class: v === 2 ? 'thr' : 'grid' }, svg);
    const b = bins(DAY_START, DAY_END, 600);
    const band = b.map((p) => [x(p.t), y(p.hi)]).concat(b.slice().reverse().map((p) => [x(p.t), y(p.lo)]));
    el('path', { d: pathOf(band) + 'Z', class: 'bd fade' }, svg);
    for (const d of DOSES) el('line', { x1: x(d), x2: x(d), y1: pad.t, y2: h - pad.b, class: 'dose fade' }, svg);
    const line = el('path', { d: pathOf(b.map((p) => [x(p.t), y(p.mean)])), class: 'ln' }, svg);
    for (const t of (w < 480 ? [6, 12, 18] : [6, 9, 12, 15, 18, 21]).map((k) => k * H)) {
      const tx = el('text', { x: x(t), y: h - 4, 'text-anchor': t === DAY_START ? 'start' : 'middle' }, svg);
      tx.textContent = fmt(t);
    }
    if (!reduced) { const len = line.getTotalLength(); line.style.setProperty('--len', len); line.classList.add('draw'); }
    else svg.querySelectorAll('.fade').forEach((e) => e.classList.remove('fade'));

    // A playhead that walks the day once the line has drawn, reading out each moment.
    const ph = el('g', { class: 'ph' }, svg);
    const phLine = el('line', { y1: pad.t, y2: h - pad.b, class: 'ph-line' }, ph);
    const halo = el('circle', { r: 11, class: 'ph-halo' }, ph);
    const dot = el('circle', { r: 5, class: 'ph-dot' }, ph);
    const tag = el('g', { class: 'ph-tag' }, ph);
    const tagBg = el('rect', { rx: 6, height: 22 }, tag);
    const tagTx = el('text', { y: 15 }, tag);
    const at = (t) => { const i = Math.min(b.length - 1, Math.max(0, Math.round((t - DAY_START) / 600 - 0.5))); return b[i]; };
    hero.place = (t) => {
      const p = at(t), px = x(t), py = y(p.mean);
      phLine.setAttribute('x1', px); phLine.setAttribute('x2', px);
      for (const c of [halo, dot]) { c.setAttribute('cx', px); c.setAttribute('cy', py); }
      tagTx.textContent = `${fmt(t, true)} · ${p.mean > 2 ? 'OFF' : 'ON'}`;
      const tw = tagTx.getComputedTextLength() + 16;
      const tx = Math.min(w - tw - 2, Math.max(2, px - tw / 2)), ty = Math.max(0, py - 38);
      tag.setAttribute('transform', `translate(${tx},${ty})`); tagBg.setAttribute('width', tw); tagTx.setAttribute('x', 8);
    };
    hero.show = (on) => ph.classList.toggle('on', on);
  }
  const hero = { place: () => {}, show: () => {} };

  function heroMotion() {
    const art = document.getElementById('hero-art');
    const kpi = document.getElementById('kpi');
    if (reduced || !art) return;
    // The OFF figure counts up as the chart draws.
    const t0 = performance.now();
    const count = (now) => { const k = Math.min(1, (now - t0 - 500) / 1800); if (k > 0) kpi.textContent = (3.5 * (1 - Math.pow(1 - k, 3))).toFixed(1); if (k < 1) requestAnimationFrame(count); };
    kpi.textContent = '0.0'; requestAnimationFrame(count);
    // The playhead sweeps the day, rests, and sweeps again, only while the hero is on screen.
    let visible = true, start = null;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(art);
    const SWEEP = 11000, REST = 2200;
    const loop = (now) => {
      if (start === null) start = now;
      const e = (now - start) % (SWEEP + REST);
      if (visible) {
        if (e < SWEEP) { const k = e / SWEEP; hero.place(DAY_START + 900 + k * (DAY_END - DAY_START - 1800)); hero.show(true); } else hero.show(false);
      }
      requestAnimationFrame(loop);
    };
    setTimeout(() => requestAnimationFrame(loop), 3000);
    // A slight tilt toward the pointer; the phone moves a little more than the window.
    const win = art.querySelector('.hero-window'), phone = art.querySelector('.hero-phone');
    win.classList.add('tilt'); phone.classList.add('tilt');
    art.addEventListener('pointermove', (ev) => {
      const r = art.getBoundingClientRect(), dx = (ev.clientX - r.left) / r.width - 0.5, dy = (ev.clientY - r.top) / r.height - 0.5;
      win.style.transform = `rotateY(${dx * 6}deg) rotateX(${-dy * 5}deg)`;
      phone.style.transform = `translate3d(${dx * 14}px, ${dy * 10}px, 40px) rotateY(${dx * 8}deg)`;
    });
    art.addEventListener('pointerleave', () => { win.style.transform = ''; phone.style.transform = ''; });
  }

  // ---------- Step 3's mini timeline: the whole day, drawn as it scrolls in ----------
  function drawMini() {
    const svg = document.getElementById('mini-spark');
    if (!svg) return;
    const w = svg.clientWidth || 300, h = svg.clientHeight || 90;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.textContent = '';
    const x = (t) => 2 + ((t - DAY_START) / (DAY_END - DAY_START)) * (w - 4);
    const y = (v) => 6 + (1 - v / 4) * (h - 12);
    el('line', { x1: 0, x2: w, y1: y(2), y2: y(2), class: 'thr' }, svg);
    const b = bins(DAY_START, DAY_END, 900);
    const band = b.map((p) => [x(p.t), y(p.hi)]).concat(b.slice().reverse().map((p) => [x(p.t), y(p.lo)]));
    el('path', { d: pathOf(band) + 'Z', class: 'bd' }, svg);
    for (const d of DOSES) el('line', { x1: x(d), x2: x(d), y1: 2, y2: h - 2, class: 'dose' }, svg);
    const line = el('path', { d: pathOf(b.map((p) => [x(p.t), y(p.mean)])), class: 'ln' }, svg);
    if (reduced) return;
    const len = line.getTotalLength();
    line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      line.style.transition = 'stroke-dashoffset 2.2s cubic-bezier(.4,.1,.2,1) .7s';
      requestAnimationFrame(() => { line.style.strokeDashoffset = 0; });
    }, { threshold: 0.5 });
    io.observe(svg);
  }

  // ---------- The day strip ----------
  function buildStrip() {
    const strip = document.getElementById('daystrip');
    if (!strip) return;
    const VISIT = 9; // a visit at 9 am, during the morning dose's ON time
    const per = H / WINDOW;
    for (let hr = 0; hr < 24; hr++) {
      const cell = document.createElement('div');
      const awake = hr >= 6 && hr < 23;
      let state = 'sleep', share = 0;
      if (awake) {
        const i0 = ((hr * H - DAY_START) / WINDOW) | 0;
        let off = 0; for (let i = i0; i < i0 + per; i++) off += tremor[i] > 2 ? 1 : 0;
        share = off / per; state = share >= 0.25 ? 'off' : 'on';
      }
      cell.className = `h ` + state + (hr === VISIT ? ' visit' : '');
      cell.title = `` + fmt(hr * H) + ': ' + (state === 'sleep' ? 'asleep' : state === 'off' ? `OFF ` + Math.round(share * 60) + ' min' : 'ON');
      const fill = document.createElement('div');
      fill.className = 'fill';
      if (state === 'off') fill.style.background = `color-mix(in srgb, var(--line) ` + Math.round(45 + share * 55) + `%, var(--wash))`;
      fill.style.transitionDelay = (reduced ? 0 : hr * 45) + 'ms';
      cell.appendChild(fill);
      if (hr === VISIT) { const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = 'Clinic visit'; cell.appendChild(tag); }
      strip.appendChild(cell);
    }
    // A time axis under the strip.
    const axis = document.createElement('div');
    axis.className = 'daystrip-axis';
    for (const hr of [0, 6, 12, 18, 24]) { const t = document.createElement('span'); t.style.left = (hr / 24 * 100) + '%'; t.textContent = fmt((hr % 24) * H); axis.appendChild(t); }
    strip.after(axis);
    // What the visit saw, against what the watch saw.
    let offWin = 0, runs = 0, inRun = 0;
    for (let i = 0; i < n; i++) { if (tremor[i] > 2) { offWin++; inRun++; } else { if (inRun >= 90) runs++; inRun = 0; } }
    if (inRun >= 90) runs++;
    const sum = document.createElement('div');
    sum.className = 'daystrip-sum';
    sum.innerHTML = `<div><small>The visit saw</small><b><i class="k k-on"></i>One hour, ON</b></div>` +
      `<div><small>The watch saw</small><b><i class="k k-off"></i>` + (offWin * WINDOW / H).toFixed(1) + ` h OFF, in ` + runs + ` wearing-off spells</b></div>`;
    const key = document.querySelector('.daystrip-key');
    (key || axis).after(sum);
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { strip.classList.add('in'); sum.classList.add('in'); io.disconnect(); } }), { threshold: 0.4 });
    io.observe(strip);
  }

  // ---------- Explore a day: zoom and pan ----------
  const view = { span: DAY_END - DAY_START, center: (DAY_START + DAY_END) / 2 };
  const MIN_SPAN = 120, MAX_SPAN = DAY_END - DAY_START;
  const stepFor = (span) => (span > 6 * H ? 600 : span > 2 * H ? 300 : span > 1800 ? 60 : 10);
  const stepName = (s) => (s >= 60 ? `${s / 60} minute${s === 60 ? '' : 's'}` : 'one 10-second window');
  function clampView() {
    view.span = Math.max(MIN_SPAN, Math.min(MAX_SPAN, view.span));
    view.center = Math.max(DAY_START + view.span / 2, Math.min(DAY_END - view.span / 2, view.center));
  }
  function tickEvery(span) {
    for (const s of [60, 120, 300, 600, 1800, 3600, 7200, 10800]) if (span / s <= 8) return s;
    return 10800;
  }
  function drawExplorer() {
    const svg = document.getElementById('explore-chart');
    if (!svg) return;
    clampView();
    const w = svg.clientWidth || 1000, h = svg.clientHeight || 340;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.textContent = '';
    const a = view.center - view.span / 2, b = view.center + view.span / 2;
    const pad = { l: 30, r: 8, t: 26, b: 26 };
    const top = { y0: pad.t, y1: h - pad.b - 78 }, low = { y0: h - pad.b - 56, y1: h - pad.b - 6 };
    const x = (t) => pad.l + ((t - a) / (b - a)) * (w - pad.l - pad.r);
    const y = (v) => top.y0 + (1 - v / 4) * (top.y1 - top.y0);
    const yd = (v) => low.y0 + (1 - v) * (low.y1 - low.y0);
    for (const v of [0, 1, 2, 3, 4]) {
      el('line', { x1: pad.l, x2: w - pad.r, y1: y(v), y2: y(v), class: v === 2 ? 'thr' : 'grid' }, svg);
      const tx = el('text', { x: pad.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, svg); tx.textContent = v;
    }
    el('line', { x1: pad.l, x2: w - pad.r, y1: low.y1, y2: low.y1, class: 'grid' }, svg);
    const dl = el('text', { x: pad.l + 6, y: low.y0 + 2 }, svg); dl.textContent = 'Dyskinesia';
    const step = stepFor(view.span);
    const pts = bins(a - step, b + step, step).filter((p) => p.t >= a - step && p.t <= b + step);
    const clip = el('clipPath', { id: 'plot' }, el('defs', {}, svg));
    el('rect', { x: pad.l, y: 0, width: w - pad.l - pad.r, height: h }, clip);
    const g = el('g', { 'clip-path': 'url(#plot)' }, svg);
    if (step > WINDOW) {
      const band = pts.map((p) => [x(p.t), y(p.hi)]).concat(pts.slice().reverse().map((p) => [x(p.t), y(p.lo)]));
      el('path', { d: pathOf(band) + 'Z', class: 'bd' }, g);
    }
    const dys = pts.map((p) => [x(p.t), yd(p.dys)]);
    el('path', { d: pathOf(dys) + `L${x(pts[pts.length - 1].t)},${low.y1}L${x(pts[0].t)},${low.y1}Z`, class: 'dysf' }, g);
    el('path', { d: pathOf(dys), class: 'dys' }, g);
    for (const d of DOSES) if (d >= a && d <= b) {
      el('line', { x1: x(d), x2: x(d), y1: top.y0, y2: top.y1, class: 'dose' }, g);
      const tx = el('text', { x: x(d), y: top.y0 - 8, 'text-anchor': 'middle' }, svg); tx.textContent = `Dose · ${fmt(d)}`;
    }
    el('path', { d: pathOf(pts.map((p) => [x(p.t), y(p.mean)])), class: 'ln' }, g);
    if (pts.length < 70) for (const p of pts) el('circle', { cx: x(p.t), cy: y(p.mean), r: 3.2, class: 'dot' }, g);
    const every = tickEvery(view.span);
    for (let t = Math.ceil(a / every) * every; t <= b; t += every) {
      const tx = el('text', { x: x(t), y: h - 6, 'text-anchor': 'middle' }, svg); tx.textContent = fmt(t, every < H);
    }
    const label = document.getElementById('explorer-step'), text = `Each point: ${stepName(step)}`;
    if (label.textContent !== text) { label.textContent = text; label.classList.remove('flash'); void label.offsetWidth; label.classList.add('flash'); }
    document.querySelectorAll('.seg button').forEach((bt) => bt.setAttribute('aria-checked', String(Math.abs(Number(bt.dataset.span) - view.span) < 1)));
  }
  let frame = 0;
  const redraw = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(drawExplorer); };

  function animateTo(span, center) {
    if (reduced) { view.span = span; view.center = center; return redraw(); }
    const s0 = view.span, c0 = view.center, t0 = performance.now(), dur = 650;
    const ease = (k) => 1 - Math.pow(1 - k, 3);
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = ease(k);
      view.span = Math.exp(Math.log(s0) + (Math.log(span) - Math.log(s0)) * e);
      view.center = c0 + (center - c0) * e;
      drawExplorer();
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function wireExplorer() {
    const svg = document.getElementById('explore-chart');
    if (!svg) return;
    const FOCUS = 18 * H + 25 * 60; // early evening, as the 3 pm dose wears off before the 7 pm one
    const go = (span) => animateTo(span, span >= MAX_SPAN ? (DAY_START + DAY_END) / 2 : FOCUS);
    // The first time the chart comes into view, it zooms in by itself, then hands over.
    let touring = false, timers = [];
    const stopTour = () => { if (!touring) return; touring = false; timers.forEach(clearTimeout); timers = []; document.getElementById('explore-hint').textContent = 'Scroll or pinch on the chart to zoom, drag to move.'; };
    if (!reduced) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect(); touring = true;
        document.getElementById('explore-hint').textContent = 'Zooming in… scroll, pinch or drag to take over.';
        [10800, 1800, 300].forEach((s, i) => timers.push(setTimeout(() => touring && go(s), 900 + i * 2300)));
        timers.push(setTimeout(stopTour, 900 + 3 * 2300));
      }, { threshold: 0.6 });
      io.observe(svg);
    }
    document.querySelectorAll('.seg button').forEach((bt) => bt.addEventListener('click', () => { stopTour(); go(Number(bt.dataset.span)); }));
    ['wheel', 'pointerdown'].forEach((ev) => svg.addEventListener(ev, stopTour, { passive: true }));
    const timeAt = (clientX) => {
      const r = svg.getBoundingClientRect(), f = Math.max(0, Math.min(1, (clientX - r.left - 30) / (r.width - 38)));
      return view.center - view.span / 2 + f * view.span;
    };
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const t = timeAt(e.clientX), k = Math.exp(e.deltaY * 0.0015);
      const span = Math.max(MIN_SPAN, Math.min(MAX_SPAN, view.span * k));
      view.center = t - (t - view.center) * (span / view.span);
      view.span = span; redraw();
    }, { passive: false });
    const pointers = new Map();
    let last = null;
    svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); pointers.set(e.pointerId, e.clientX); svg.classList.add('dragging'); last = null; });
    svg.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      pointers.set(e.pointerId, e.clientX);
      const r = svg.getBoundingClientRect();
      if (pointers.size === 1) {
        view.center -= ((e.clientX - prev) / r.width) * view.span; redraw();
      } else if (pointers.size === 2) {
        const [p, q] = [...pointers.values()], dist = Math.abs(p - q), mid = (p + q) / 2;
        if (last) { const t = timeAt(mid), span = Math.max(MIN_SPAN, Math.min(MAX_SPAN, view.span * (last / Math.max(dist, 1))));
          view.center = t - (t - view.center) * (span / view.span); view.span = span; redraw(); }
        last = dist;
      }
    });
    const up = (e) => { pointers.delete(e.pointerId); if (!pointers.size) svg.classList.remove('dragging'); last = null; };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  }

  // ---------- Tabs ----------
  function wireTabs() {
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const select = (tab) => tabs.forEach((t) => {
      const on = t === tab;
      const was = t.getAttribute('aria-selected') === 'true';
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      panel.hidden = !on;
      if (on && !was) { panel.classList.remove('enter'); void panel.offsetWidth; panel.classList.add('enter'); }
    });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (k) { const nx = tabs[(i + k + tabs.length) % tabs.length]; select(nx); nx.focus(); e.preventDefault(); }
      });
    });
  }

  // ---------- Sections fade in as they arrive ----------
  function wireReveal() {
    if (reduced || !('IntersectionObserver' in window)) return;
    const items = document.querySelectorAll('main section:not(.hero) > .wrap');
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in'); io.unobserve(e.target);
      // Once arrived, drop the stagger so hover effects respond at once.
      setTimeout(() => e.target.querySelectorAll('[style*="transition-delay"]').forEach((c) => { c.style.transitionDelay = ''; }), 1800);
    }), { threshold: 0.12 });
    items.forEach((it) => {
      it.classList.add('reveal');
      [...it.children].forEach((c, i) => { c.style.transitionDelay = `${i * 90}ms`; });
      it.querySelectorAll('.steps > li, .grid4 > div, .team > li').forEach((c, i) => { c.style.transitionDelay = `${250 + i * 110}ms`; });
      io.observe(it);
    });
  }

  // ---------- Scroll progress, the nav's shadow and the section you're in ----------
  function wireScroll() {
    const bar = document.getElementById('progress'), nav = document.querySelector('.nav');
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      nav.classList.toggle('scrolled', scrollY > 8);
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const links = new Map([...document.querySelectorAll('.nav nav a')].map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) links.forEach((a, id) => a.classList.toggle('active', id === e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  // ---------- Light, dark, or the system's choice ----------
  function wireTheme() {
    const root = document.documentElement;
    const buttons = document.querySelectorAll('[data-theme-choice]');
    const toggle = document.querySelector('.theme-toggle');
    // Each <picture>'s dark source follows the choice too, not just the system setting.
    const darkSources = [...document.querySelectorAll('picture source')].filter((s) => /prefers-color-scheme:\s*dark/.test(s.media));
    darkSources.forEach((s) => { s.dataset.media = s.media; });
    const apply = (choice) => {
      if (choice === 'system') delete root.dataset.theme; else root.dataset.theme = choice;
      darkSources.forEach((s) => { s.media = choice === 'dark' ? 'all' : choice === 'light' ? 'not all' : s.dataset.media; });
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === choice)));
      const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      if (toggle) { toggle.classList.toggle('is-dark', dark); toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme'); }
      try { if (choice === 'system') localStorage.removeItem('mednova-theme'); else localStorage.setItem('mednova-theme', choice); } catch (e) { /* private mode */ }
      // The charts read their colours from CSS, so redraw them in the new ones.
      requestAnimationFrame(() => { drawExplorer(); });
    };
    buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.themeChoice)));
    if (toggle) toggle.addEventListener('click', () => apply(toggle.classList.contains('is-dark') ? 'light' : 'dark'));
    // Following the system, the toggle shows whatever the system switches to.
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!root.dataset.theme) apply('system'); });
    apply(root.dataset.theme || 'system');
  }

  // On phones, wide portal screenshots open on the patient page rather than the sidebar.
  const panToContent = () => document.querySelectorAll(".pan").forEach((p) => {
    if (p.scrollWidth > p.clientWidth && p.querySelector("img[src*=shot-]")) p.scrollLeft = p.scrollWidth * 0.27;
  });
  window.addEventListener("load", panToContent);
  document.querySelectorAll("[role=tab]").forEach((t) => t.addEventListener("click", () => requestAnimationFrame(panToContent)));

  // ---------- The phone menu ----------
  (() => {
    const nav = document.querySelector(".nav"), btn = document.querySelector(".menu-btn");
    if (!btn) return;
    const set = (open) => { nav.classList.toggle("open", open); btn.setAttribute("aria-expanded", String(open)); btn.setAttribute("aria-label", open ? "Close menu" : "Menu"); };
    btn.addEventListener("click", () => set(!nav.classList.contains("open")));
    nav.querySelectorAll("nav a").forEach((a) => a.addEventListener("click", () => set(false)));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
    document.addEventListener("click", (e) => { if (!nav.contains(e.target)) set(false); });
  })();

  // ---------- Team dots follow the swipe ----------
  (() => {
    const list = document.querySelector(".team"), dots = [...document.querySelectorAll(".team-dots i")];
    if (!list || !dots.length) return;
    list.addEventListener("scroll", () => {
      const items = [...list.children], mid = list.scrollLeft + list.clientWidth / 2;
      let best = 0; items.forEach((it, i) => { if (Math.abs(it.offsetLeft + it.offsetWidth / 2 - mid) < Math.abs(items[best].offsetLeft + items[best].offsetWidth / 2 - mid)) best = i; });
      dots.forEach((d, i) => d.classList.toggle("on", i === best));
    }, { passive: true });
  })();

  // ---------- Phones: tap a wide picture to see it large ----------
  (() => {
    const box = document.getElementById("lightbox");
    if (!box) return;
    const img = box.querySelector("img"), scroller = box.querySelector(".lb-scroll");
    let opener = null;
    const close = () => { if (box.hidden) return; box.hidden = true; document.body.style.overflow = ""; if (history.state && history.state.lightbox) history.back(); if (opener) opener.focus(); };
    document.querySelectorAll(".pan").forEach((pan) => {
      pan.tabIndex = -1;
      pan.addEventListener("click", () => {
        if (innerWidth > 700) return;
        const pic = pan.querySelector("img");
        img.src = pic.currentSrc || pic.src; img.alt = pic.alt;
        box.hidden = false; document.body.style.overflow = "hidden"; opener = pan;
        history.pushState({ lightbox: true }, "");
        requestAnimationFrame(() => { scroller.scrollLeft = pic.src.includes("shot-") ? (scroller.scrollWidth - scroller.clientWidth) * 0.4 : 0; scroller.scrollTop = 0; box.querySelector(".lb-close").focus(); });
      });
    });
    box.querySelector(".lb-close").addEventListener("click", close);
    box.addEventListener("click", (e) => { if (e.target === box || e.target === scroller) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    // The phone back button closes it instead of leaving the page.
    addEventListener("popstate", () => { if (!box.hidden) { box.hidden = true; document.body.style.overflow = ""; } });
  })();

  // The hero wallpaper brightens under the pointer, as on the sign-in page.
  (() => {
    const lit = document.getElementById('hero-lit'), hero = document.querySelector('.hero');
    if (!lit || reduced) return;
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = lit.getBoundingClientRect();
      lit.style.setProperty('--x', (e.clientX - r.left) + 'px');
      lit.style.setProperty('--y', (e.clientY - r.top) + 'px');
      lit.classList.add('on');
    });
    hero.addEventListener('pointerleave', () => lit.classList.remove('on'));
  })();

  // Over the green hero the header is see-through; past it, solid again.
  (() => {
    const nav = document.querySelector('.nav'), hero = document.querySelector('.hero.v-a');
    if (!nav || !hero) return;
    const update = () => { const over = hero.getBoundingClientRect().bottom > nav.offsetHeight; nav.classList.toggle('on-hero', over); nav.classList.toggle('frosted', over && scrollY > 12); };
    addEventListener('scroll', update, { passive: true }); addEventListener('resize', update); update();
  })();

  wireTheme(); drawHero(); heroMotion(); drawMini(); buildStrip(); drawExplorer(); wireExplorer(); wireTabs(); wireReveal(); wireScroll();
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { drawExplorer(); const s = document.getElementById('hero-chart'); if (s) { s.textContent = ''; drawHero(); } }, 150); });
})();
