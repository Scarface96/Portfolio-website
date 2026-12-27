/* The playground. The city, the drum machine and the islands run on each project's own compiled modules in /play,
   loaded only when someone gets near them. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const section = $('#play');
const ready = {}, onShow = {}, onHide = {};
let world = 'sql', near = false, seenNow = false;

/* ---------- Tabs, with the next project's colour flooding in from the tab ---------- */
const tabs = $$('.world-tabs [role=tab]'), row = $('.world-tabs');
const wake = id => { if (near && !ready[id] && start[id]) { ready[id] = true; start[id]().then(() => { if (world === id && seenNow) onShow[id]?.(); }).catch(() => { ready[id] = false; }); } };
function pick(id, focus){
  if (id === world) return;
  const tab = $('#tab-' + id), from = getComputedStyle(section).backgroundColor;
  onHide[world]?.(); world = id;
  tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
  $$('.world').forEach(w => { const on = w.id === 'world-' + id; w.hidden = !on; w.classList.toggle('enter', on && !still.matches); });
  const a = tab.getBoundingClientRect();
  if (row.scrollWidth > row.clientWidth) row.scrollTo({left: tab.offsetLeft - row.offsetLeft - (row.clientWidth - a.width) / 2, behavior: still.matches ? 'auto' : 'smooth'});
  if (focus) tab.focus({preventScroll: true});
  section.dataset.world = id;
  if (!still.matches){
    const b = section.getBoundingClientRect(), x = a.left - b.left + a.width / 2, y = a.top - b.top + a.height / 2;
    $$('.flood', section).forEach(f => f.remove());
    const f = document.createElement('span'); f.className = 'flood'; f.style.background = getComputedStyle(section).backgroundColor;
    section.style.background = from; section.prepend(f);
    const far = Math.hypot(Math.max(x, b.width - x), Math.max(y, b.height - y));
    f.animate([{clipPath: `circle(0px at ${x}px ${y}px)`}, {clipPath: `circle(${far}px at ${x}px ${y}px)`}], {duration: 850, easing: 'cubic-bezier(.3,.6,.2,1)'}).finished.catch(() => {}).then(() => { if (f.isConnected){ section.style.background = ''; f.remove(); } });
  }
  if (ready[id] && seenNow) onShow[id]?.();
  wake(id);
}
row.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (t) pick(t.dataset.world); });
row.addEventListener('keydown', e => {
  const i = tabs.findIndex(t => t.dataset.world === world), n = tabs.length;
  const to = {ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1}[e.key];
  if (to !== undefined){ e.preventDefault(); pick(tabs[to].dataset.world, true); }
});
/* Addresses such as #world-rondo open that project. */
function fromHash(){ const m = /^#world-(\w+)$/.exec(location.hash); if (m && $('#tab-' + m[1])){ pick(m[1]); section.scrollIntoView(); } }
addEventListener('hashchange', fromHash);

new IntersectionObserver(es => { if (es.at(-1).isIntersecting){ near = true; wake(world); } }, {rootMargin: '600px 0px'}).observe(section);
new IntersectionObserver(es => {
  seenNow = es.at(-1).isIntersecting && !document.hidden;
  if (ready[world]) (seenNow ? onShow : onHide)[world]?.();
}, {threshold: .05}).observe(section);
document.addEventListener('visibilitychange', () => { if (document.hidden){ seenNow = false; onHide[world]?.(); } else { const r = section.getBoundingClientRect(); seenNow = r.top < innerHeight && r.bottom > 0; if (seenNow && ready[world]) onShow[world]?.(); } });

/* ---------- Deep SQL: answers saved from the app ---------- */
const PROFIT = order => `select p.category, p.product,
  sum(o.sales) as sales,
  sum(o.sales - o.quantity * p.cost_price) as profit,
  sum(o.sales - o.quantity * p.cost_price) / sum(o.sales) as margin_share
from shop_orders o
join shop_products p using (product)
group by 1, 2
order by ${order} desc`;
const whole = n => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US'), share = n => n.toFixed(1) + '%';
const ANSWERS = {
  change: {head: 'Sales down 12% in the last 30 days, led by Electronics', show: whole,
    rows: [['Electronics', -112472], ['Groceries', -106698], ['Clothing', -34345], ['Personal care', -12962], ['Household', -11322]],
    sql: `with latest as (
  select max(order_time)::date as last_day from shop_orders
), split as (
  select category as name,
    sum(case when order_time::date > last_day - 30 then sales else 0 end) as now_total,
    sum(case when order_time::date <= last_day - 30 then sales else 0 end) as before_total
  from shop_orders, latest
  where order_time::date > last_day - 60
  group by 1
)
select name, before_total, now_total,
  now_total - before_total as difference,
  now_total / nullif(before_total, 0) - 1 as change
from split
order by abs(now_total - before_total) desc`},
  profit: {head: 'Maize meal 10kg makes the most profit, almost four times the runner-up', show: whole,
    rows: [['Maize meal 10kg', 2721249], ['Phone charger', 693862], ['Rice 5kg', 673946], ['Cooking oil 2L', 635597], ['School shirt', 613892]], sql: PROFIT('profit')},
  margin: {head: 'Earphones keep the most: over half of every sale is profit', show: share,
    rows: [['Earphones', 55.7], ['Phone charger', 51.6], ['Socks 3 pack', 49.9], ['LED bulb 2 pack', 48.5], ['Candles pack', 47.5]], sql: PROFIT('margin_share')},
};
function ask(q){
  const a = ANSWERS[q], max = Math.max(...a.rows.map(r => Math.abs(r[1])));
  $$('.ask-qs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.q === q));
  $('#askHead').textContent = a.head; $('#askSql').textContent = a.sql;
  $('#askBars').innerHTML = a.rows.map(([n, v], i) => `<div class="ask-row${i ? '' : ' hot'}"><span>${n}</span><i style="--w:${Math.abs(v) / max * 100}%;--d:${i * 70}ms"></i><b>${a.show(v)}</b></div>`).join('');
}
$('.ask-qs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) ask(b.dataset.q); });
ask('change');

/* ---------- One animation loop per scene, stopped when nobody can see it ---------- */
function loop(paint){
  let id = 0, last = 0;
  const tick = now => { id = requestAnimationFrame(tick); const s = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; paint(s, now); };
  return {on(){ if (!id){ last = 0; id = requestAnimationFrame(tick); } }, off(){ cancelAnimationFrame(id); id = 0; }};
}
let hertz;
const loadHertz = () => hertz ??= Promise.all(['scene', 'grid', 'days'].map(f => import(`../play/fifty-hertz/js/${f}.js`))).then(m => Object.assign({}, ...m));

const start = {
  sql: async () => {},
  sebenza: async () => {},

  /* ---------- Fifty Hertz ---------- */
  async hertz(){
    const {Scene, DISTRICTS, SPECS, DAYS, newGrid, conditions, clock} = await loadHertz();
    const canvas = $('#cityView'), range = $('#cityTime'), run = $('#cityRun'), note = $('#cityNote'), box = $('#cityDistricts');
    const day = DAYS[0], grid = newGrid(day), scene = new Scene(canvas); let minute = +range.value, running = false;
    box.innerHTML = DISTRICTS.map((d, i) => `<button type="button" aria-pressed="true" data-i="${i}">${d.name}</button>`).join('');
    const update = () => {
      const c = conditions(day, minute), on = DISTRICTS.reduce((s, d, i) => s + (grid.connected[i] ? d.share : 0), 0), need = c.demand * on;
      Object.assign(grid, {minute, solar: c.solar, wind: c.wind, demand: c.demand}); grid.output.coal = Math.min(SPECS.coal.max, Math.max(SPECS.coal.min, need - c.solar - c.wind));
      const t = clock(minute); $('#cityClock').textContent = t; range.setAttribute('aria-valuetext', t);
      const dark = DISTRICTS.filter((_, i) => !grid.connected[i]).map(d => d.name), green = Math.round(c.solar + c.wind);
      const text = dark.length === DISTRICTS.length ? 'Total blackout. Tap a district to bring its power back.' : `The city needs ${Math.round(need)} MW and sun and wind give ${green} MW. ${dark.length ? `${dark.join(', ')} ${dark.length > 1 ? 'are' : 'is'} in the dark.` : 'Tap a district to cut its power.'}`;
      if (note.textContent !== text) note.textContent = text;
    };
    const anim = loop(s => { if (running){ minute += s * 60; if (minute >= 1439) minute = 300; range.value = minute; update(); } scene.draw(grid, still.matches ? 0 : s); });
    const paint = () => { update(); scene.draw(grid, 0); };
    range.addEventListener('input', () => { minute = +range.value; paint(); });
    const setRun = on => { running = on; run.setAttribute('aria-pressed', on); run.textContent = on ? 'Pause' : 'Run the day'; };
    run.addEventListener('click', () => setRun(!running));
    const flip = i => { grid.connected[i] = !grid.connected[i]; box.children[i].setAttribute('aria-pressed', grid.connected[i]); update(); if (still.matches) scene.draw(grid, 0); };
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) flip(+b.dataset.i); });
    canvas.addEventListener('click', e => { const r = canvas.getBoundingClientRect(); flip(Math.min(7, Math.floor((e.clientX - r.left) / r.width * 8))); });
    addEventListener('resize', () => { if (still.matches && world === 'hertz') scene.draw(grid, 0); });
    onShow.hertz = () => { paint(); if (!still.matches || running) anim.on(); };
    onHide.hertz = () => anim.off();
    if (still.matches) run.addEventListener('click', () => running ? anim.on() : anim.off());
    update();
  },

  /* ---------- Rondo Machine ---------- */
  async rondo(){
    const [{PRESETS, VOICES, toggleStep}, {drawWheel, flash, nearestBead}, {Transport}, {Band, noteFor}] = await Promise.all(['pattern', 'wheel', 'transport', 'sound'].map(f => import(`../play/rondo-machine/js/${f}.js`)));
    const wheel = $('#beatWheel'), rings = $('#beatRings'), hand = $('#beatHand'), play = $('#beatPlay'), presets = $('#beatPresets');
    let pattern = PRESETS[0].pattern, focus = {ring: 0, step: 0}, band = null, transport = null, timer = 0, seen = [];
    presets.innerHTML = PRESETS.map((p, i) => `<button type="button" aria-pressed="${!i}" data-i="${i}">${p.name}</button>`).join('');
    const show = () => { const had = document.activeElement?.classList.contains('bead'); drawWheel(rings, pattern, focus); if (had) $(`#bead-${focus.ring}-${focus.step}`)?.focus(); };
    const book = () => {
      const now = band.audio.currentTime;
      for (const hit of transport.due(pattern, now + .14)){
        band.play(VOICES[hit.ring], noteFor(VOICES[hit.ring], hit.order, Math.floor(hit.at + 1e-9), pattern.mood), Math.max(now, hit.time), hit.step === 0);
        seen.push(hit);
      }
    };
    const frame = () => {
      if (!transport) return;
      const now = band.audio.currentTime;
      hand.setAttribute('transform', `rotate(${((transport.position(now) % 1) + 1) % 1 * 360})`);
      while (seen.length && seen[0].time <= now){ const h = seen.shift(); if (now - h.time < .2) flash(h.ring, h.step); }
      requestAnimationFrame(frame);
    };
    const setPlaying = on => {
      if (on === !!transport) return;
      if (on){ band ??= new Band(); band.audio.resume(); transport = new Transport(pattern.tempo, band.audio.currentTime + .06); timer = setInterval(book, 25); book(); requestAnimationFrame(frame); }
      else { clearInterval(timer); transport = null; seen = []; hand.setAttribute('transform', 'rotate(0)'); }
      play.toggleAttribute('data-on', on); play.setAttribute('aria-label', on ? 'Stop' : 'Play, with sound');
    };
    const press = ({ring, step}) => {
      focus = {ring, step}; pattern = toggleStep(pattern, ring, step); show();
      $$('button', presets).forEach(b => b.setAttribute('aria-pressed', 'false'));
      if (!transport && pattern.rings[ring].steps[step]){
        band ??= new Band(); band.audio.resume();
        band.play(VOICES[ring], noteFor(VOICES[ring], pattern.rings[ring].steps.slice(0, step).filter(Boolean).length, 0, pattern.mood), band.audio.currentTime + .01, true); flash(ring, step);
      }
    };
    wheel.addEventListener('click', e => {
      if (e.target.closest('#beatPlay')) return setPlaying(!transport);
      const b = wheel.getBoundingClientRect(), k = 400 / b.width, bead = nearestBead(pattern, (e.clientX - b.left) * k - 200, (e.clientY - b.top) * k - 200);
      if (bead) press(bead);
    });
    play.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); setPlaying(!transport); } });
    rings.addEventListener('keydown', e => {
      const n = pattern.rings[focus.ring].steps.length; let {ring, step} = focus;
      if (e.key === 'ArrowRight') step = (step + 1) % n;
      else if (e.key === 'ArrowLeft') step = (step + n - 1) % n;
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){ ring = Math.min(4, Math.max(0, ring + (e.key === 'ArrowDown' ? 1 : -1))); const m = pattern.rings[ring].steps.length; step = Math.round(step / n * m) % m; }
      else if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); return press(focus); }
      else return;
      e.preventDefault(); $(`#bead-${focus.ring}-${focus.step}`)?.setAttribute('tabindex', '-1'); focus = {ring, step};
      const next = $(`#bead-${ring}-${step}`); next?.setAttribute('tabindex', '0'); next?.focus();
    });
    presets.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      pattern = PRESETS[+b.dataset.i].pattern; focus = {ring: 0, step: 0}; show();
      $$('button', presets).forEach(x => x.setAttribute('aria-pressed', x === b));
      if (transport) transport.setTempo(pattern.tempo, band.audio.currentTime); else setPlaying(true);
    });
    show(); onHide.rondo = () => setPlaying(false);
  },

  /* ---------- Isle Survey ---------- */
  async isle(){
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'https://fonts.googleapis.com/css2?family=Overpass:ital,wght@0,400;0,600;0,700;0,800;1,600&display=swap'; document.head.append(link);
    const [{drawSheet, drawRoute}, {makeIsland, nearestLand, COLS, ROWS}, {randomSeed}, {findRoute, readTime}] = await Promise.all(['draw', 'island', 'names', 'route'].map(f => import(`../play/isle-survey/js/${f}.js`)));
    const map = $('#isleMap'), sheet = document.createElement('canvas'), input = $('#isleSeed'), note = $('#isleNote'), open = $('#isleOpen'), home = open.getAttribute('href');
    let isle = null, route = null, began = 0;
    const size = () => [map.clientWidth, map.clientHeight, Math.min(2, devicePixelRatio || 1)];
    const spot = share => {
      if (!route || route.points.length < 2) return null;
      const m = share * route.distance, k = Math.max(1, route.along.findIndex(d => d >= m)), a = route.points[k - 1], b = route.points[k], t = (m - route.along[k - 1]) / (route.along[k] - route.along[k - 1]);
      const y = i => Math.floor(i / COLS); return {x: a % COLS + (b % COLS - a % COLS) * t, y: y(a) + (y(b) - y(a)) * t};
    };
    const top = share => { const [w, h, d] = size(); if (w && sheet.width) drawRoute(map, sheet, route?.points ?? null, w, h, d, share === null ? null : spot(share)); };
    const all = () => { const [w, h, d] = size(); if (!isle || !w) return; drawSheet(sheet, isle, w, h, d); top(still.matches ? null : 0); };
    const grow = text => {
      const slug = text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), seed = slug.replace(/-/g, ' ') || text.trim() || randomSeed();
      isle = makeIsland(seed, 1);
      const homes = isle.places.filter(p => p.kind === 'village'); let pair = [isle.places[0], isle.places[1] ?? isle.places[0]], far = -1;
      for (const a of homes) for (const b of homes){ const d = Math.hypot(a.x - b.x, a.y - b.y); if (a.x <= b.x && d > far){ far = d; pair = [a, b]; } }
      const at = p => nearestLand(isle, p?.x ?? COLS / 2, p?.y ?? ROWS / 2);
      route = findRoute(isle, at(pair[0]), at(pair[1]), 'quick'); began = performance.now(); all();
      open.href = home + (slug ? `#${slug}-1` : '');
      note.textContent = `${isle.name}: ${isle.area.toFixed(0)} km² of made-up land.` + (route && route.points.length > 1 && far > 0 ? ` The pink line is the quickest walk from ${pair[0].name} to ${pair[1].name}: ${(route.distance / 1000).toFixed(1)} km in about ${readTime(route.minutes)}.` : '');
      if (!still.matches){ map.classList.remove('redraw'); void map.offsetWidth; map.classList.add('redraw'); }
    };
    $('#isleForm').addEventListener('submit', e => { e.preventDefault(); grow(input.value); });
    $('#isleLuck').addEventListener('click', () => { input.value = randomSeed(); grow(input.value); });
    const anim = loop((s, now) => top(((now - began) / 9000) % 1));
    let timer = 0; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (world === 'isle') all(); }, 150); });
    onShow.isle = () => { if (!isle) grow(input.value); else all(); if (!still.matches) anim.on(); };
    onHide.isle = () => anim.off();
    document.fonts?.load('600 13px Overpass').then(() => { if (world === 'isle') all(); }, () => {});
  },
};

/* ---------- Sebenza CV: before and after ---------- */
const cv = $('#cv'), cut = $('#cvCut');
const setCut = v => { cv.style.setProperty('--cut', v + '%'); cut.setAttribute('aria-valuetext', Math.round(v) + '% before'); };
let sweep = 0;
cut.addEventListener('input', () => { cancelAnimationFrame(sweep); setCut(+cut.value); });
/* The first look tells the story by itself: the old page wipes away to the new one. */
onShow.sebenza = () => {
  if (still.matches || sweep) return; let t0 = 0; setCut(100);
  const step = now => { t0 ||= now + 900; const p = Math.min(1, Math.max(0, (now - t0) / 1700)), v = 100 - 95 * (p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2); setCut(v); cut.value = v; if (p < 1) sweep = requestAnimationFrame(step); };
  sweep = requestAnimationFrame(step);
};

/* ---------- Player window ---------- */
const player = $('#player'), frame = $('#playerFrame');
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-launch]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  const url = new URL(a.href, location.href), ours = url.origin === location.origin, embeds = /(^|\.)(github\.io|githack\.com)$/.test(location.hostname);
  if (!player.showModal || !(ours || !a.getAttribute('href').includes('://') || embeds)) return; // elsewhere the link opens a new tab
  e.preventDefault(); onHide.rondo?.();
  $('#playerTitle').textContent = a.dataset.launch; $('#playerTab').href = a.href; frame.title = a.dataset.launch; frame.src = a.href;
  player.showModal(); document.documentElement.style.overflow = 'hidden'; window.TMReel?.pause();
});
$('#playerClose').addEventListener('click', () => player.close());
player.addEventListener('click', e => { if (e.target === player) player.close(); });
player.addEventListener('close', () => { frame.src = 'about:blank'; document.documentElement.style.overflow = ''; });

/* ---------- Contact: a skyline that keeps Johannesburg time ---------- */
const night = $('#night');
new IntersectionObserver((es, o) => { if (es.at(-1).isIntersecting){ o.disconnect(); skyline().catch(() => { night.hidden = true; }); } }, {rootMargin: '500px 0px'}).observe($('#contact'));
async function skyline(){
  const {Scene, DAYS, newGrid, conditions} = await loadHertz();
  night.hidden = false;
  const canvas = $('#nightCity'), grid = newGrid(DAYS[0]), scene = new Scene(canvas), clockNow = new Intl.DateTimeFormat('en-GB', {timeZone: 'Africa/Johannesburg', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const set = () => { const t = clockNow.format(new Date()), [h, m] = t.split(':').map(Number); $('#nightTime').textContent = t; const c = conditions(DAYS[0], h * 60 + m); Object.assign(grid, {minute: h * 60 + m, solar: c.solar, wind: c.wind}); };
  set(); scene.draw(grid, 0); setInterval(() => { set(); if (still.matches) scene.draw(grid, 0); }, 15000);
  addEventListener('resize', () => scene.draw(grid, 0));
  if (still.matches) return;
  const anim = loop(s => scene.draw(grid, s)); new IntersectionObserver(es => es.at(-1).isIntersecting ? anim.on() : anim.off()).observe(canvas);
}
fromHash();
