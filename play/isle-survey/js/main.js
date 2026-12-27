import { drawRoute, drawSheet, interval } from "./draw.js";
import { CELL, COLS, heightAt, makeIsland, nearestLand, RELIEFS, ROWS } from "./island.js";
import { randomSeed } from "./names.js";
import { findRoute, readTime } from "./route.js";
const $ = (selector) => {
    const found = document.querySelector(selector);
    if (!found)
        throw new Error(`Missing ${selector}`);
    return found;
};
const ENDS = ['from', 'to'];
const map = $('#map');
const frame = $('#frame');
const sheet = document.createElement('canvas');
const chart = $('#profile');
let isle;
let ends = { from: 0, to: 0 };
let way = 'quick';
let route = null;
let marker = null;
let next = 'to';
let queued = false;
/* ---------- Addresses like #quiet-otter-2 ---------- */
const slug = (seed) => seed.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function fromAddress() {
    const m = /^#([a-z0-9-]+)-([0-2])$/.exec(location.hash);
    return m ? { seed: m[1].replace(/-/g, ' '), relief: Number(m[2]) } : null;
}
/* ---------- Drawing ---------- */
const sizeNow = () => [map.clientWidth, map.clientHeight, Math.min(2, window.devicePixelRatio || 1)];
function drawAll() {
    const [w, h, dpr] = sizeNow();
    if (!w || !h)
        return;
    drawSheet(sheet, isle, w, h, dpr);
    drawTop();
}
function drawTop() {
    const [w, h, dpr] = sizeNow();
    const spot = marker === null ? null : placeAlong(marker);
    drawRoute(map, sheet, route?.points ?? null, w, h, dpr, spot);
    for (const end of ENDS) {
        const pin = $(`#pin-${end}`);
        pin.style.left = `${((ends[end] % COLS) / (COLS - 1)) * 100}%`;
        pin.style.top = `${(Math.floor(ends[end] / COLS) / (ROWS - 1)) * 100}%`;
    }
}
/** The spot a given share of the way along the route. */
function placeAlong(share) {
    if (!route || route.points.length < 2)
        return null;
    const metres = share * route.distance;
    const k = Math.max(1, route.along.findIndex((d) => d >= metres));
    const [a, b] = [route.points[k - 1], route.points[k]];
    const t = (metres - route.along[k - 1]) / (route.along[k] - route.along[k - 1]);
    const x = (a % COLS) + ((b % COLS) - (a % COLS)) * t;
    const y = Math.floor(a / COLS) + (Math.floor(b / COLS) - Math.floor(a / COLS)) * t;
    return { x, y, height: isle.height[a] + (isle.height[b] - isle.height[a]) * t };
}
function drawProfile() {
    const w = chart.clientWidth || 320;
    const h = 130;
    chart.setAttribute('viewBox', `0 0 ${w} ${h}`);
    if (!route || route.points.length < 2) {
        chart.innerHTML = '';
        return;
    }
    const r = route;
    const top = Math.max(60, ...r.points.map((i) => isle.height[i])) * 1.08;
    const base = h - 20;
    const x = (d) => 2 + (d / r.distance) * (w - 4);
    const y = (m) => base - (m / top) * (base - 16);
    const line = r.points.map((i, k) => `${x(r.along[k]).toFixed(1)},${y(isle.height[i]).toFixed(1)}`).join(' ');
    const step = r.distance > 8000 ? 2000 : r.distance > 2500 ? 1000 : 500;
    let marks = '';
    for (let d = step; d < r.distance - step * 0.4; d += step)
        marks += `<line x1="${x(d)}" x2="${x(d)}" y1="${base}" y2="${base + 4}"/><text x="${x(d)}" y="${h - 3}" text-anchor="middle">${d / 1000} km</text>`;
    const summit = r.points.reduce((best, i, k) => (isle.height[i] > isle.height[r.points[best]] ? k : best), 0);
    const sx = x(r.along[summit]);
    marks += `<text class="high" x="${Math.min(w - 26, Math.max(26, sx))}" y="${y(isle.height[r.points[summit]]) - 5}" text-anchor="middle">${Math.round(isle.height[r.points[summit]])} m</text>`;
    const spot = marker === null ? null : placeAlong(marker);
    const at = spot && marker !== null ? `<line class="at" x1="${x(marker * r.distance)}" x2="${x(marker * r.distance)}" y1="14" y2="${base}"/><circle cx="${x(marker * r.distance)}" cy="${y(spot.height)}" r="5"/>` : '';
    chart.innerHTML = `<polygon points="${x(0)},${base} ${line} ${x(r.distance)},${base}"/><polyline points="${line}"/>${marks}${at}`;
}
/* ---------- The route ---------- */
const where = (i) => {
    const [x, y] = [i % COLS, Math.floor(i / COLS)];
    const near = isle.places.find((p) => p.kind !== 'lake' && Math.hypot(p.x - x, p.y - y) < 2);
    return near ? near.name : `${((x * CELL) / 1000).toFixed(1)} km east, ${(((ROWS - 1 - y) * CELL) / 1000).toFixed(1)} km north, ${Math.round(isle.height[i])} m up`;
};
function solve() {
    route = findRoute(isle, ends.from, ends.to, way);
    const told = route && route.points.length > 1;
    $('#time').textContent = told ? readTime(route.minutes) : 'No walk';
    $('#facts').innerHTML = told
        ? [
            ['Distance', `${(route.distance / 1000).toFixed(1)} km`],
            ['Climb', `${Math.round(route.climb)} m`],
            ['Descent', `${Math.round(route.descent)} m`],
            ['Rivers', String(route.crossings)],
        ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
        : '';
    $('#hint').textContent = told ? '' : route ? 'Start and end are the same spot. Move one of the pins.' : 'There is no way through. Every line between these spots is too steep or under water.';
    for (const end of ENDS) {
        const pin = $(`#pin-${end}`);
        pin.setAttribute('aria-label', `${end === 'from' ? 'Start' : 'End'} of the route: ${where(ends[end])}. Arrow keys move it.`);
        const select = $(`#${end}`);
        const match = isle.places.findIndex((p) => p.kind !== 'lake' && nearestLand(isle, p.x, p.y) === ends[end]);
        select.value = String(match);
    }
    drawProfile();
    drawTop();
}
/** At most one search per frame, however fast a pin is dragged. */
function solveSoon() {
    if (queued)
        return;
    queued = true;
    requestAnimationFrame(() => {
        queued = false;
        solve();
    });
}
function move(end, x, y) {
    const i = nearestLand(isle, x, y);
    if (i < 0 || i === ends[end])
        return;
    ends = { ...ends, [end]: i };
    marker = null;
    solveSoon();
}
/* ---------- A new island ---------- */
function open(seed, relief, remember = true) {
    isle = makeIsland(seed, relief);
    marker = null;
    $('#seed').value = seed;
    $(`#relief-${relief}`).checked = true;
    $('#name').textContent = isle.name;
    const top = isle.places.find((p) => p.kind === 'peak');
    $('#about').textContent = `${isle.area.toFixed(0)} km² of made-up land. ${top ? `${top.name} is the highest point, at ${Math.round(isle.peak)} m.` : ''} Contours every ${interval(isle.peak)} m.`;
    const options = isle.places
        .map((p, i) => (p.kind === 'lake' ? '' : `<option value="${i}">${p.name}</option>`))
        .join('');
    for (const end of ENDS)
        $(`#${end}`).innerHTML = `<option value="-1">A spot on the map</option>${options}`;
    // Open with the two villages that are furthest apart.
    const homes = isle.places.filter((p) => p.kind === 'village');
    let pair = [isle.places[0], isle.places[1] ?? isle.places[0]];
    let far = -1;
    for (const a of homes)
        for (const b of homes) {
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (a.x <= b.x && d > far) {
                far = d;
                pair = [a, b];
            }
        }
    ends = {
        from: nearestLand(isle, pair[0]?.x ?? COLS / 2, pair[0]?.y ?? ROWS / 2),
        to: nearestLand(isle, pair[1]?.x ?? COLS / 2, pair[1]?.y ?? ROWS / 2),
    };
    next = 'to';
    if (remember) {
        const address = slug(seed);
        if (address)
            location.hash = `${address}-${relief}`;
    }
    drawAll();
    solve();
}
const reliefNow = () => Number($('input[name=relief]:checked').value);
$('#reliefs').innerHTML += RELIEFS.map((r, i) => `<label><input type="radio" name="relief" id="relief-${i}" value="${i}" ${i === 1 ? 'checked' : ''}><span>${r.name}</span></label>`).join('');
$('#maker').addEventListener('submit', (e) => {
    e.preventDefault();
    open($('#seed').value.trim() || randomSeed(), reliefNow());
});
$('#surprise').addEventListener('click', () => open(randomSeed(), reliefNow()));
$('#reliefs').addEventListener('change', () => open(isle.seed, reliefNow()));
$('#ways').addEventListener('change', (e) => {
    way = e.target.value;
    solve();
});
for (const end of ENDS)
    $(`#${end}`).addEventListener('change', (e) => {
        const p = isle.places[Number(e.target.value)];
        if (p)
            move(end, p.x, p.y);
    });
$('#swap').addEventListener('click', () => {
    ends = { from: ends.to, to: ends.from };
    marker = null;
    solve();
});
/* ---------- Pins and map ---------- */
function gridPoint(e) {
    const box = map.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * (COLS - 1), ((e.clientY - box.top) / box.height) * (ROWS - 1)];
}
for (const end of ENDS) {
    const pin = $(`#pin-${end}`);
    let held = false;
    pin.addEventListener('pointerdown', (e) => {
        held = true;
        pin.setPointerCapture(e.pointerId);
    });
    pin.addEventListener('pointermove', (e) => {
        if (held)
            move(end, ...gridPoint(e));
    });
    for (const type of ['pointerup', 'pointercancel'])
        pin.addEventListener(type, () => (held = false));
    pin.addEventListener('keydown', (e) => {
        const step = e.shiftKey ? 10 : 2;
        const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
        const d = by[e.key];
        if (!d)
            return;
        e.preventDefault();
        move(end, (ends[end] % COLS) + d[0], Math.floor(ends[end] / COLS) + d[1]);
    });
}
// A tap on the map moves the end, then the start, turn about.
map.addEventListener('click', (e) => {
    move(next, ...gridPoint(e));
    next = next === 'to' ? 'from' : 'to';
});
map.addEventListener('pointermove', (e) => {
    const [x, y] = gridPoint(e);
    const h = heightAt(isle, x, y);
    $('#readout').textContent = h > 0 ? `${Math.round(h)} m` : `Sea, ${Math.max(1, Math.round(-h))} m deep`;
});
map.addEventListener('pointerleave', () => ($('#readout').textContent = ''));
function scrub(e) {
    if (!route)
        return;
    const box = chart.getBoundingClientRect();
    marker = Math.min(1, Math.max(0, (e.clientX - box.left - 2) / (box.width - 4)));
    drawProfile();
    drawTop();
}
chart.addEventListener('pointermove', scrub);
chart.addEventListener('pointerdown', scrub);
chart.addEventListener('pointerleave', () => {
    marker = null;
    drawProfile();
    drawTop();
});
addEventListener('hashchange', () => {
    const a = fromAddress();
    if (a && (slug(isle.seed) !== slug(a.seed) || isle.relief !== a.relief))
        open(a.seed, a.relief, false);
});
/* ---------- Start ---------- */
const start = fromAddress() ?? { seed: 'quiet otter', relief: 1 };
open(start.seed, start.relief, false);
let width = map.clientWidth;
const watch = new ResizeObserver(() => {
    if (map.clientWidth === width)
        return;
    width = map.clientWidth;
    drawAll();
    drawProfile();
});
watch.observe(frame);
// Names are drawn on the canvas, so draw again once the map font has arrived.
void document.fonts?.load('600 14px Overpass').then(drawAll, () => undefined);
