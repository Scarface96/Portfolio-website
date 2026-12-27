/** Finds the way across the island with A*, using Tobler's hiking function for walking speed. */
import { Heap } from "./heap.js";
import { CELL, COLS, walkable } from "./island.js";
export const WAYS = ['quick', 'gentle', 'short'];
/** Eight neighbours and eight knight's moves, so routes can bend smoothly. */
const MOVES = [];
for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
        const [a, b] = [Math.abs(dx), Math.abs(dy)];
        if (Math.max(a, b) === 1)
            MOVES.push({ dx, dy, d: dy * COLS + dx, via: [] });
        else if (a + b === 3) {
            // A long move passes between two points; both must be dry land too.
            const half = a === 2 ? [Math.sign(dx), Math.sign(dy) * COLS + Math.sign(dx)] : [Math.sign(dy) * COLS, Math.sign(dy) * COLS + Math.sign(dx)];
            MOVES.push({ dx, dy, d: dy * COLS + dx, via: half });
        }
    }
const WADE_MINUTES = 6;
const TOO_STEEP = 1.1;
/** Kilometres per hour on a slope (rise over run): 6 at best, going gently downhill. */
export const hikingSpeed = (slope) => 6 * Math.exp(-3.5 * Math.abs(slope + 0.05));
const wades = (isle, from, to) => isle.wet[to] === 1 && isle.wet[from] === 0;
const minutesFor = (length, rise) => (length / 1000 / hikingSpeed(rise / length)) * 60;
function cost(way, length, rise, wade) {
    const m = minutesFor(length, rise) + (wade ? WADE_MINUTES : 0);
    if (way === 'quick')
        return m;
    // Shortest still counts metres, in minutes at top speed, so all three share one estimate.
    if (way === 'short')
        return (length / 6000) * 60;
    const slope = rise / length;
    return m * (1 + (slope * 7) ** 2);
}
export function describe(isle, points) {
    const r = { points, distance: 0, climb: 0, descent: 0, minutes: 0, crossings: 0, along: [0] };
    for (let k = 1; k < points.length; k++) {
        const [a, b] = [points[k - 1], points[k]];
        const length = Math.hypot((b % COLS) - (a % COLS), Math.floor(b / COLS) - Math.floor(a / COLS)) * CELL;
        const rise = isle.height[b] - isle.height[a];
        r.distance += length;
        if (rise > 0)
            r.climb += rise;
        else
            r.descent -= rise;
        r.minutes += minutesFor(length, rise);
        if (wades(isle, a, b)) {
            r.crossings++;
            r.minutes += WADE_MINUTES;
        }
        r.along.push(r.distance);
    }
    return r;
}
/** Null only when there is no way at all. `estimate` can be switched off to check the answer. */
export function findRoute(isle, from, to, way = 'quick', estimate = true) {
    if (!walkable(isle, from) || !walkable(isle, to))
        return null;
    const n = isle.height.length;
    const best = new Float64Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const tx = to % COLS;
    const ty = Math.floor(to / COLS);
    const guess = (i) => estimate ? ((Math.hypot((i % COLS) - tx, Math.floor(i / COLS) - ty) * CELL) / 6000) * 60 : 0;
    const heap = new Heap();
    best[from] = 0;
    heap.push(from, guess(from));
    while (heap.size) {
        const i = heap.pop();
        if (i === to)
            break;
        if (closed[i])
            continue;
        closed[i] = 1;
        for (const m of MOVES) {
            const j = i + m.d;
            if (closed[j] || !walkable(isle, j) || m.via.some((v) => !walkable(isle, i + v)))
                continue;
            const length = Math.hypot(m.dx, m.dy) * CELL;
            const rise = isle.height[j] - isle.height[i];
            if (Math.abs(rise) / length > TOO_STEEP)
                continue;
            const c = best[i] + cost(way, length, rise, wades(isle, i, j));
            if (c < best[j]) {
                best[j] = c;
                came[j] = i;
                heap.push(j, c + guess(j));
            }
        }
    }
    if (from !== to && came[to] < 0)
        return null;
    const points = [to];
    while (points[points.length - 1] !== from)
        points.push(came[points[points.length - 1]]);
    return describe(isle, points.reverse());
}
export function readTime(minutes) {
    const m = Math.round(minutes / 5) * 5;
    if (m < 5)
        return 'under 5 min';
    const h = Math.floor(m / 60);
    return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
}
