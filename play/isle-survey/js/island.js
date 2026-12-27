/** Makes the land: heights, lakes, rivers, woods and the places on it. */
import { Heap } from "./heap.js";
import { islandName, nameMaker } from "./names.js";
import { gradientNoise, hash, layered, rng } from "./noise.js";
/** Grid points across and down, and the metres between them: a sheet of 10 by 7.5 km. */
export const COLS = 201;
export const ROWS = 151;
export const CELL = 50;
export const RELIEFS = [
    { name: 'Low', peak: 260 },
    { name: 'Rolling', peak: 580 },
    { name: 'Steep', peak: 1040 },
];
const RIVER_FROM = 150;
const AROUND = [-1, 1, -COLS, COLS, -COLS - 1, -COLS + 1, COLS - 1, COLS + 1];
const onEdge = (i) => i % COLS === 0 || i % COLS === COLS - 1 || i < COLS || i >= COLS * (ROWS - 1);
function shape(seed, peak) {
    const bend = gradientNoise(seed ^ 0x51ab);
    const bulk = gradientNoise(seed);
    const crest = gradientNoise(seed ^ 0x9e37);
    const random = rng(seed ^ 0x77);
    const tilt = random() * Math.PI;
    const long = 0.74 + random() * 0.2;
    const wide = 0.52 + random() * 0.17;
    const raw = new Float32Array(COLS * ROWS);
    let top = 0;
    let deep = 0;
    for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
            const u = (x / (COLS - 1)) * 2 - 1;
            const v = ((y / (ROWS - 1)) * 2 - 1) * 0.75;
            const bu = u + 0.2 * layered(bend, u * 2.1, v * 2.1, 3);
            const bv = v + 0.2 * layered(bend, u * 2.1 + 40, v * 2.1 + 40, 3);
            const a = (bu * Math.cos(tilt) + bv * Math.sin(tilt)) / long;
            const b = (bv * Math.cos(tilt) - bu * Math.sin(tilt)) / wide;
            const dome = 1 - (a * a + b * b);
            const rim = Math.hypot(u ** 3, (v / 0.75) ** 3) ** (1 / 3) + 0.05 * layered(bend, u * 3 + 9, v * 3 + 9, 2);
            const edge = Math.max(0, (rim - 0.84) / 0.16);
            let h = dome * 0.62 - 0.05 + layered(bulk, u * 2.6, v * 2.6, 5) * 0.42 - edge * edge * 1.1;
            if (onEdge(y * COLS + x))
                h = Math.min(h, -0.3);
            if (h > 0)
                h = h * (0.55 + 0.75 * Math.max(0, layered(crest, u * 1.9, v * 1.9, 4, true)));
            raw[y * COLS + x] = h;
            top = Math.max(top, h);
            deep = Math.min(deep, h);
        }
    return raw.map((h) => (h > 0 ? (h / top) ** 1.22 * peak + 0.5 : (h / -deep) * 180 - 0.5));
}
/** Marks the biggest piece of joined-up land. */
function mainland(height) {
    const label = new Int32Array(height.length);
    let best = 0;
    let bestSize = 0;
    let next = 0;
    for (let s = 0; s < height.length; s++) {
        if (height[s] <= 0 || label[s])
            continue;
        const id = ++next;
        const queue = [s];
        label[s] = id;
        for (let q = 0; q < queue.length; q++)
            for (const d of AROUND) {
                const n = queue[q] + d;
                if (height[n] > 0 && !label[n]) {
                    label[n] = id;
                    queue.push(n);
                }
            }
        if (queue.length > bestSize) {
            bestSize = queue.length;
            best = id;
        }
    }
    return Uint8Array.from(label, (l) => (l === best && best ? 1 : 0));
}
/**
 * Fills every hollow until water can leave it, working inland from the sea, and notes
 * which way each point drains. Deep hollows become lakes.
 */
function drainage(height) {
    const n = height.length;
    const drain = new Int32Array(n).fill(-1);
    const seen = new Uint8Array(n);
    const level = Float64Array.from(height);
    const lake = new Uint8Array(n);
    const heap = new Heap();
    const order = [];
    for (let i = 0; i < n; i++)
        if (height[i] <= 0) {
            seen[i] = 1;
            if (!onEdge(i) && AROUND.some((d) => height[i + d] > 0))
                heap.push(i, 0);
        }
    while (heap.size) {
        const i = heap.pop();
        if (height[i] > 0)
            order.push(i);
        for (const d of AROUND) {
            const j = i + d;
            if (seen[j])
                continue;
            seen[j] = 1;
            drain[j] = i;
            const floor = Math.max(0, level[i]) + 0.01;
            if (height[j] < floor) {
                if (floor - height[j] > 5)
                    lake[j] = 1;
                level[j] = floor;
            }
            heap.push(j, level[j]);
        }
    }
    for (const i of order)
        height[i] = level[i];
    return { drain, order, lake };
}
function traceRivers(flow, drain, height) {
    const fed = new Uint8Array(flow.length);
    const big = (i) => height[i] > 0 && flow[i] >= RIVER_FROM;
    for (let i = 0; i < flow.length; i++)
        if (big(i) && drain[i] >= 0)
            fed[drain[i]] = 1;
    const sources = [...flow.keys()].filter((i) => big(i) && !fed[i]);
    const used = new Uint8Array(flow.length);
    // Longest first, so the main stem is one line and the others join it.
    const down = (s) => {
        const line = [s];
        let i = s;
        while (height[i] > 0 && drain[i] >= 0)
            line.push((i = drain[i]));
        return line;
    };
    return sources
        .map(down)
        .sort((a, b) => b.length - a.length)
        .map((line) => {
        const stop = line.findIndex((i) => used[i]);
        const part = stop < 0 ? line : line.slice(0, stop + 1);
        for (const i of part)
            used[i] = 1;
        return part;
    })
        .filter((line) => line.length > 6);
}
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function findPlaces(isle, names) {
    const { height, main, lake, flow } = isle;
    const places = [];
    const at = (i, kind, name) => ({ kind, name, x: i % COLS, y: Math.floor(i / COLS), height: height[i] });
    const land = [...main.keys()].filter((i) => main[i]);
    const tops = land
        .filter((i) => height[i] > isle.peak * 0.3 && AROUND.every((d) => height[i + d] <= height[i]))
        .sort((a, b) => height[b] - height[a]);
    for (const i of tops) {
        const p = at(i, 'peak', '');
        const peaks = places.filter((q) => q.kind === 'peak');
        if (peaks.length >= 5)
            break;
        if (peaks.every((q) => apart(p, q) > 24))
            places.push({ ...p, name: names.peak() });
    }
    // Villages like gentle ground by the sea, best of all beside a river mouth.
    const slope = (i) => Math.hypot(height[i + 1] - height[i - 1], height[i + COLS] - height[i - COLS]) / (2 * CELL);
    const shore = land
        .filter((i) => !lake[i] && AROUND.some((d) => height[i + d] <= 0))
        .map((i) => {
        let water = 0;
        for (let dy = -4; dy <= 4; dy++)
            for (let dx = -4; dx <= 4; dx++)
                if (height[i + dy * COLS + dx] <= 0)
                    water++;
        const river = Math.max(...AROUND.map((d) => flow[i + d]), flow[i]);
        // Sheltered means less open water around.
        return { i, score: Math.min(1, river / 600) * 1.2 - slope(i) * 4 - Math.abs(water - 28) / 40 };
    })
        .sort((a, b) => b.score - a.score);
    for (const { i } of shore) {
        const p = at(i, 'village', '');
        const villages = places.filter((q) => q.kind === 'village');
        if (villages.length >= 5)
            break;
        if (villages.every((q) => apart(p, q) > 34) && places.every((q) => apart(p, q) > 9))
            places.push({ ...p, name: names.village() });
    }
    // Only the three widest hollows are drawn as lakes; the rest are boggy flats you can cross.
    const seen = new Uint8Array(lake.length);
    const pools = [];
    for (const s of land) {
        if (!lake[s] || seen[s])
            continue;
        const pool = [s];
        seen[s] = 1;
        for (let q = 0; q < pool.length; q++)
            for (const d of AROUND) {
                const j = pool[q] + d;
                if (lake[j] && !seen[j]) {
                    seen[j] = 1;
                    pool.push(j);
                }
            }
        pools.push(pool);
    }
    pools.sort((a, b) => b.length - a.length);
    pools.forEach((pool, rank) => {
        if (rank >= 3 || pool.length < 14) {
            for (const i of pool)
                lake[i] = 0;
            return;
        }
        const cx = pool.reduce((t, i) => t + (i % COLS), 0) / pool.length;
        const cy = pool.reduce((t, i) => t + Math.floor(i / COLS), 0) / pool.length;
        places.push({ kind: 'lake', name: names.lake(), x: cx, y: cy, height: height[pool[0]] });
    });
    return places;
}
export function makeIsland(seed, relief = 1) {
    const key = hash(seed.trim().toLowerCase());
    const level = RELIEFS[relief] ?? RELIEFS[1];
    const height = shape(key, level.peak);
    const main = mainland(height);
    // Specks of land that aren't the main island stay as skerries, but tiny ones sink.
    const { drain, order, lake } = drainage(height);
    const flow = new Float32Array(height.length);
    for (let k = order.length - 1; k >= 0; k--) {
        const i = order[k];
        flow[i] += 1;
        flow[drain[i]] += flow[i];
    }
    const rivers = traceRivers(flow, drain, height);
    const wet = new Uint8Array(height.length);
    for (const line of rivers)
        for (const i of line)
            if (height[i] > 0)
                wet[i] = 1;
    const damp = gradientNoise(key ^ 0x3c6e);
    const wood = Float32Array.from(height, (h, i) => {
        const n = layered(damp, (i % COLS) * 0.034, Math.floor(i / COLS) * 0.034, 4);
        const share = h / level.peak;
        return n + 0.08 - Math.max(0, share - 0.38) * 2.6 - Math.max(0, 0.03 - share) * 9;
    });
    let peak = 0;
    let count = 0;
    for (let i = 0; i < height.length; i++)
        if (main[i]) {
            count++;
            peak = Math.max(peak, height[i]);
        }
    const names = nameMaker(key);
    const base = { seed, relief, height, main, lake, drain, flow, rivers, wet, wood, peak, area: (count * CELL * CELL) / 1e6 };
    return { ...base, name: islandName(key), places: findPlaces(base, names) };
}
/** Height between grid points. */
export function heightAt(isle, x, y) {
    const ix = Math.min(COLS - 2, Math.max(0, Math.floor(x)));
    const iy = Math.min(ROWS - 2, Math.max(0, Math.floor(y)));
    const fx = Math.min(1, Math.max(0, x - ix));
    const fy = Math.min(1, Math.max(0, y - iy));
    const i = iy * COLS + ix;
    const h = isle.height;
    return (h[i] * (1 - fx) + h[i + 1] * fx) * (1 - fy) + (h[i + COLS] * (1 - fx) + h[i + COLS + 1] * fx) * fy;
}
export const walkable = (isle, i) => isle.main[i] === 1 && !isle.lake[i];
/** The nearest grid point you can stand on. */
export function nearestLand(isle, x, y) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < isle.height.length; i++) {
        if (!walkable(isle, i))
            continue;
        const d = ((i % COLS) - x) ** 2 + (Math.floor(i / COLS) - y) ** 2;
        if (d < bestD) {
            bestD = d;
            best = i;
        }
    }
    return best;
}
