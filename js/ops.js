/* New case files: hand-drawn SVG charts for the fleet, port and loan book projects.
   Figures come from each repository's reports/ folder (synthetic data, fixed seed). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  const txt = (parent, x, y, s, cls, anchor = 'start') => { const t = el('text', {x, y, class: cls, 'text-anchor': anchor}, parent); t.textContent = s; return t; };

  function tipFor(screen){
    const tip = $('.viz-tip', screen);
    return {
      show(html, evt){
        tip.innerHTML = html; tip.hidden = false;
        const r = screen.getBoundingClientRect();
        const x = Math.min(Math.max(evt.clientX - r.left, 70), r.width - 70);
        tip.style.left = x + 'px'; tip.style.top = (evt.clientY - r.top) + 'px';
      },
      hide(){ tip.hidden = true; }
    };
  }

  /* ---------- 01 Fleet: drift score before one breakdown ---------- */
  const FLEET = [["08-05 19:00",3.59,-0.65],["08-05 20:00",3.69,-0.69],["08-06 06:00",3.52,-0.74],["08-06 07:00",4.0,-0.61],["08-06 08:00",3.53,-0.57],["08-06 10:00",3.54,-0.58],["08-06 11:00",3.61,-0.57],["08-06 14:00",3.77,-0.55],["08-06 15:00",3.49,-0.55],["08-06 16:00",3.69,-0.63],["08-06 17:00",3.56,-0.61],["08-06 18:00",3.26,-0.68],["08-06 19:00",3.98,-0.59],["08-06 20:00",3.37,-0.68],["08-06 21:00",3.91,-0.58],["08-07 00:00",3.99,-0.5],["08-07 04:00",4.12,-0.37],["08-07 07:00",3.9,-0.21],["08-07 08:00",3.85,-0.24],["08-07 09:00",3.79,-0.14],["08-07 13:00",3.96,-0.13],["08-07 14:00",4.33,-0.05],["08-07 15:00",3.74,-0.14],["08-07 16:00",3.6,-0.21],["08-07 17:00",4.65,-0.01],["08-07 18:00",3.85,0.01],["08-07 19:00",4.44,0.13],["08-07 21:00",3.11,-0.16],["08-08 03:00",3.38,-0.24],["08-08 14:00",3.92,-0.15],["08-08 15:00",3.74,-0.36],["08-08 16:00",2.36,-0.72],["08-08 18:00",3.11,-1.03],["08-08 20:00",3.8,-0.86],["08-08 21:00",3.77,-0.76],["08-09 00:00",3.64,-0.81],["08-09 07:00",3.37,-0.9],["08-09 08:00",3.58,-0.59],["08-09 09:00",4.12,-0.33],["08-09 10:00",4.54,-0.12],["08-09 11:00",3.77,-0.11],["08-09 12:00",3.17,-0.23],["08-09 13:00",3.88,-0.09],["08-09 14:00",4.78,0.27],["08-09 15:00",4.29,0.35],["08-09 16:00",3.98,0.22],["08-09 18:00",4.34,0.42],["08-09 19:00",3.98,0.68],["08-09 20:00",3.79,0.67],["08-09 21:00",3.72,0.37],["08-10 06:00",3.68,0.19],["08-10 07:00",3.28,-0.09],["08-10 08:00",4.22,-0.04],["08-10 09:00",3.92,-0.02],["08-10 11:00",4.15,0.17],["08-10 12:00",3.97,0.29],["08-10 14:00",3.88,0.4],["08-10 16:00",3.39,0.47],["08-10 17:00",3.87,0.3],["08-10 20:00",4.12,0.4],["08-10 21:00",3.4,0.05],["08-10 22:00",4.31,0.22],["08-11 01:00",3.6,0.1],["08-11 06:00",3.79,0.28],["08-11 08:00",3.47,0.1],["08-11 09:00",3.23,-0.31],["08-11 10:00",4.05,-0.01],["08-11 11:00",3.38,-0.45],["08-11 12:00",4.27,-0.15],["08-11 13:00",4.15,0.01],["08-11 14:00",3.48,0.01],["08-11 15:00",3.85,0.29],["08-11 16:00",3.68,0.11],["08-11 17:00",3.61,0.21],["08-11 19:00",3.75,-0.03],["08-11 20:00",4.05,-0.07],["08-11 22:00",3.86,0.1],["08-12 03:00",3.99,0.16],["08-12 06:00",3.57,0.11],["08-12 09:00",4.01,0.29],["08-12 10:00",4.31,0.54],["08-12 11:00",4.13,0.57],["08-12 12:00",4.25,0.75],["08-12 13:00",3.96,0.73],["08-12 15:00",4.31,1.07],["08-12 16:00",4.04,1.08],["08-12 18:00",4.36,1.11],["08-12 19:00",3.75,0.94],["08-12 20:00",4.6,1.1],["08-12 21:00",4.51,1.36],["08-13 06:00",4.38,1.39],["08-13 07:00",3.98,1.37],["08-13 08:00",4.66,1.51],["08-13 09:00",4.29,1.76],["08-13 10:00",4.61,1.77],["08-13 11:00",4.93,1.96],["08-13 12:00",4.92,2.2],["08-13 14:00",4.07,2.24],["08-13 15:00",4.49,2.17],["08-13 16:00",5.48,2.72],["08-13 17:00",3.99,2.43],["08-13 18:00",5.03,2.48],["08-13 19:00",4.85,2.45],["08-13 20:00",4.48,2.65],["08-13 21:00",5.25,3.0],["08-14 00:00",4.52,2.56],["08-14 06:00",5.08,3.06],["08-14 07:00",5.47,3.26],["08-14 09:00",5.49,3.54],["08-14 11:00",5.71,4.09],["08-14 12:00",5.21,4.05],["08-14 13:00",5.37,4.42],["08-14 14:00",5.33,4.51],["08-14 15:00",4.55,4.07],["08-14 16:00",5.17,3.89],["08-14 18:00",4.62,3.38],["08-14 19:00",5.64,3.54],["08-14 23:00",5.49,3.55],["08-15 00:00",5.39,3.54],["08-15 01:00",6.02,4.12],["08-15 06:00",6.04,4.42],["08-15 07:00",5.61,4.79],["08-15 09:00",6.18,4.94],["08-15 10:00",6.06,5.07],["08-15 11:00",6.02,5.25],["08-15 12:00",5.94,5.12],["08-15 13:00",5.83,4.96],["08-15 14:00",6.2,5.11],["08-15 15:00",6.62,5.16],["08-15 16:00",6.45,5.23],["08-15 18:00",5.65,5.01]]; // [time, vibration mm/s, drift score]
  function drawFleet(svg, screen){
    const W = 560, H = 300, L = 40, R = 18, T = 34, B = 38;
    const lo = -1.5, hi = 6;
    const x = i => L + i * (W - L - R) / (FLEET.length - 1);
    const y = v => T + (hi - v) * (H - T - B) / (hi - lo);
    const iAlert = FLEET.findIndex(d => d[0] === '08-14 06:00');
    const last = FLEET.length - 1;
    [0, 3, 6].forEach(v => { el('line', {x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'g'}, svg); txt(svg, L - 8, y(v) + 4, v + 'σ', 'ax', 'end'); });
    el('rect', {x: x(iAlert), y: T - 6, width: x(last) - x(iAlert), height: H - T - B + 6, class: 'warn-win'}, svg);
    el('line', {x1: L, x2: W - R, y1: y(3), y2: y(3), class: 'thr'}, svg);
    txt(svg, L + 4, y(3) - 7, 'alert threshold · 3σ above its own normal', 'ax amber');
    const d = FLEET.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[2]).toFixed(1)).join('');
    el('path', {d: d + `L${x(last)} ${H - B}L${L} ${H - B}Z`, class: 'area'}, svg);
    const line = el('path', {d, class: 'ln'}, svg);
    el('line', {x1: x(iAlert), x2: x(iAlert), y1: T - 10, y2: H - B, class: 'mark-l'}, svg);
    el('line', {x1: x(last), x2: x(last), y1: T - 10, y2: H - B, class: 'mark-l red'}, svg);
    txt(svg, x(iAlert) - 6, T - 14, 'ALERT', 'tag amber', 'end');
    txt(svg, x(last) - 4, T - 14, 'BREAKDOWN', 'tag red', 'end');
    const ping = el('circle', {cx: x(iAlert), cy: y(FLEET[iAlert][2]), r: 5, class: 'ping'}, svg);
    el('circle', {cx: x(iAlert), cy: y(FLEET[iAlert][2]), r: 4.5, class: 'dot-a'}, svg);
    el('circle', {cx: x(last), cy: y(FLEET[last][2]), r: 4.5, class: 'dot-r'}, svg);
    const brace = el('g', {class: 'lead'}, svg);
    el('path', {d: `M${x(iAlert)} ${H - B + 14}h${x(last) - x(iAlert)}`, class: 'lead-l'}, brace);
    txt(brace, x(last), H - B + 30, '37 h to plan the repair', 'ax amber', 'end');
    txt(svg, L, H - B + 30, 'machine M011 · 5 to 15 Aug', 'ax');
    // scrubber
    const cur = el('line', {y1: T - 6, y2: H - B, class: 'cur', opacity: 0}, svg);
    const curDot = el('circle', {r: 4, class: 'cur-dot', opacity: 0}, svg);
    const hit = el('rect', {x: L, y: T - 10, width: W - L - R, height: H - T - B + 10, fill: 'transparent'}, svg);
    const tip = tipFor(screen);
    hit.addEventListener('pointermove', e => {
      const b = svg.getBoundingClientRect(); const px = (e.clientX - b.left) * W / b.width;
      const i = Math.max(0, Math.min(last, Math.round((px - L) / ((W - L - R) / last)))); const p = FLEET[i];
      cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('opacity', 1);
      curDot.setAttribute('cx', x(i)); curDot.setAttribute('cy', y(p[2])); curDot.setAttribute('opacity', 1);
      const state = i >= iAlert ? (i === last ? '<b class="r">breakdown</b>' : '<b class="a">alert active</b>') : 'normal';
      tip.show(`<span>${p[0].slice(3, 5)} Aug, ${p[0].slice(6)}</span><strong>${p[2] > 0 ? '+' : ''}${p[2].toFixed(1)}σ</strong><span>vibration ${p[1].toFixed(2)} mm/s · ${state}</span>`, e);
    });
    hit.addEventListener('pointerleave', () => { cur.setAttribute('opacity', 0); curDot.setAttribute('opacity', 0); tip.hide(); });
    return () => {
      const len = line.getTotalLength();
      line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
      line.getBoundingClientRect();
      line.style.transition = 'stroke-dashoffset 2.4s cubic-bezier(.4,0,.2,1)'; line.style.strokeDashoffset = 0;
      svg.classList.add('in');
    };
  }

  /* ---------- 02 Port: waiting time by weekly berth occupancy ---------- */
  const PORT = [['Under 60%', 14, 2.45, '2.4'], ['60 to 70%', 10, 5.13, '5.1'], ['70 to 80%', 13, 7.08, '7.1'], ['80% and over', 14, 15.44, '15.4']];
  function drawPort(svg, screen){
    const W = 560, H = 300, L = 40, R = 18, T = 40, B = 46, max = 18;
    const bw = (W - L - R) / PORT.length;
    const y = v => T + (max - v) * (H - T - B) / max;
    [0, 5, 10, 15].forEach(v => { el('line', {x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'g'}, svg); txt(svg, L - 8, y(v) + 4, v + 'h', 'ax', 'end'); });
    const tip = tipFor(screen); const bars = [];
    PORT.forEach(([band, weeks, h, lab], i) => {
      const cx = L + bw * i + bw / 2, w = bw * .56, hot = i === 3;
      const g = el('g', {class: 'bar' + (hot ? ' hot' : ''), style: `--d:${i * 140}ms`}, svg);
      const r = el('rect', {x: cx - w / 2, y: y(h), width: w, height: H - B - y(h), rx: 3}, g);
      // a queue of ships inside each bar: one hull per ~2 hours of waiting
      const n = Math.round(h / 2);
      for (let k = 0; k < n; k++){ const sy = y(h) + 12 + k * 12; el('path', {d: `M${cx - 10} ${sy}h20l-3.5 5h-13z M${cx - 6} ${sy - 4}h8v4h-8z M${cx + 3} ${sy - 6}h2.5v6h-2.5z`, class: 'hull'}, g); }
      txt(g, cx, y(h) - 8, lab + ' h', 'val' + (hot ? ' amber' : ''), 'middle');
      txt(svg, cx, H - B + 18, band, 'ax', 'middle');
      txt(svg, cx, H - B + 32, weeks + ' weeks', 'ax dim', 'middle');
      g.addEventListener('pointermove', e => tip.show(`<span>weeks with berths ${band.toLowerCase()} busy</span><strong>${lab} h</strong><span>average wait from arrival to berth · ${weeks} weeks</span>`, e));
      g.addEventListener('pointerleave', tip.hide);
      bars.push(g);
    });
    const x0 = L + bw * .5, x3 = L + bw * 3.5;
    const k = el('g', {class: 'mult'}, svg);
    el('path', {d: `M${x0} ${y(2.45) - 34}V${T - 12}H${x3 - 40}`, class: 'mult-l'}, k);
    txt(k, x3 - 46, T - 16, '× 6.3 the wait', 'val amber', 'end');
    return () => svg.classList.add('in');
  }

  /* ---------- 03 Loan book: early arrears by credit score band ---------- */
  const BANDS = ['560-599', '600-639', '640-679', '680-719', '720+'];
  const LOAN = {
    'All channels': [16.1, 9.99, 5.5, 2.74, 2.21],
    'Digital': [25.88, 14.49, 8.81, 3.92, 3.6],
    'Branch': [17.15, 11.71, 5.45, 3.56, 2.97],
    'Payroll deduction': [7.47, 5.59, 3.05, 1.17, .54]
  };
  function drawLoan(svg, screen){
    const W = 560, H = 300, L = 40, R = 18, T = 30, B = 40, max = 28;
    const bw = (W - L - R) / BANDS.length;
    const y = v => T + (max - v) * (H - T - B) / max;
    [0, 10, 20].forEach(v => { el('line', {x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'g'}, svg); txt(svg, L - 8, y(v) + 4, v + '%', 'ax', 'end'); });
    el('line', {x1: L, x2: W - R, y1: y(6.11), y2: y(6.11), class: 'thr'}, svg);
    const leg = txt(svg, W - R, 16, 'before the change · 6.1%', 'ax amber', 'end');
    let lx = W - R - 150; try { const bb = leg.getBBox(); if (bb.width) lx = bb.x; } catch (e) {}
    el('line', {x1: lx - 28, x2: lx - 8, y1: 12, y2: 12, class: 'thr'}, svg);
    const tip = tipFor(screen); let cur = 'All channels';
    const bars = BANDS.map((b, i) => {
      const cx = L + bw * i + bw / 2, w = bw * .5;
      const g = el('g', {class: 'bar' + (i === 0 ? ' hot' : ''), style: `--d:${i * 110}ms`}, svg);
      const r = el('rect', {x: cx - w / 2, width: w, rx: 3, y: H - B, height: 0}, g);
      const v = txt(g, cx, H - B, '', 'val' + (i === 0 ? ' amber' : ''), 'middle');
      txt(svg, cx, H - B + 18, b, 'ax', 'middle');
      if (i === 0) txt(svg, cx, H - B + 32, 'new in July 2025', 'ax amber', 'middle');
      g.addEventListener('pointermove', e => tip.show(`<span>${cur} · score ${b}</span><strong>${LOAN[cur][i].toFixed(1)}%</strong><span>more than 30 days late within 6 months</span>`, e));
      g.addEventListener('pointerleave', tip.hide);
      return {r, v};
    });
    let shown = BANDS.map(() => 0), raf = 0;
    const paint = vals => vals.forEach((val, i) => { const b = bars[i]; b.r.setAttribute('y', y(val)); b.r.setAttribute('height', H - B - y(val)); b.v.setAttribute('y', y(val) - 8); b.v.textContent = val.toFixed(1) + '%'; });
    function set(ch){
      cur = ch; const from = shown.slice(), to = LOAN[ch];
      cancelAnimationFrame(raf);
      if (reduce){ shown = to.slice(); paint(shown); return; }
      const t0 = performance.now(), dur = 900;
      const step = t => {
        const ps = bars.map((_, i) => Math.min(1, Math.max(0, (t - t0 - i * 70) / dur)));
        shown = to.map((v, i) => { const k = 1 - Math.pow(1 - ps[i], 3); return from[i] + (v - from[i]) * k; });
        paint(shown);
        if (ps.some(p => p < 1)) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    $$('.chan button', screen.closest('.case')).forEach(btn => btn.addEventListener('click', () => {
      $$('.chan button', screen.closest('.case')).forEach(b => b.setAttribute('aria-pressed', b === btn));
      set(btn.dataset.ch);
    }));
    return () => { svg.classList.add('in'); set(cur); };
  }

  const DRAW = {fleet: drawFleet, port: drawPort, loan: drawLoan};
  $$('.case').forEach(c => {
    const screen = $('.screen', c), svg = $('svg.viz', c);
    const play = DRAW[c.dataset.case](svg, screen);
    if (reduce || !('IntersectionObserver' in window)) { svg.classList.add('still'); play(); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ play(); io.disconnect(); } }), {threshold: .35});
    io.observe(screen);
  });

  /* big counters on each case */
  $$('.case-big strong[data-to]').forEach(n => {
    const to = +n.dataset.to, dec = +(n.dataset.dec || 0), suf = n.dataset.suf || '';
    const fmt = v => v.toFixed(dec) + (suf ? `<em>${suf}</em>` : '');
    if (reduce || !('IntersectionObserver' in window)) return;
    n.innerHTML = fmt(0);
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now(), dur = 1400;
      const step = t => { const p = Math.max(0, Math.min(1, (t - t0) / dur)), k = 1 - Math.pow(1 - p, 3); n.innerHTML = fmt(to * k); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }), {threshold: .6});
    io.observe(n);
  });

  /* case index: highlight the case in view */
  const idx = $$('.ops-index a');
  if (idx.length && 'IntersectionObserver' in window){
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) idx.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), {rootMargin: '-45% 0px -45% 0px'});
    $$('.case').forEach(c => io.observe(c));
  }
})();
