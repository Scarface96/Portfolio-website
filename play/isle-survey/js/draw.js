/** Draws the survey sheet on a canvas: sea, land, woods, contours, rivers, names and the grid. */
import { contour, smooth } from "./contours.js";
import { CELL, COLS, heightAt, ROWS } from "./island.js";
const INK = '#13242e';
const BROWN = '#a8551b';
const WATER = '#2f86ad';
const FONT = 'Overpass, "Segoe UI", sans-serif';
const SEA = [[191, 227, 238], [174, 217, 232], [154, 204, 223]];
const LAND = [[0, [251, 251, 242]], [0.35, [250, 243, 220]], [0.7, [244, 226, 192]], [1, [236, 206, 168]]];
const WOOD = [205, 226, 178];
/** Metres between contour lines, chosen so a sheet gets about a dozen. */
export const interval = (peak) => (peak > 800 ? 50 : peak > 400 ? 25 : 10);
function landColour(share) {
    let i = 1;
    while (i < LAND.length - 1 && LAND[i][0] < share)
        i++;
    const [a, from] = LAND[i - 1];
    const [b, to] = LAND[i];
    const t = Math.min(1, Math.max(0, (share - a) / (b - a)));
    return [0, 1, 2].map((c) => from[c] + (to[c] - from[c]) * t);
}
/** Colour fields and hill shading, one pixel at a time so every coast is crisp. */
function paintGround(isle, w, h) {
    const image = new ImageData(w, h);
    const sx = (COLS - 1) / w;
    const sy = (ROWS - 1) / h;
    const { height, wood, lake } = isle;
    // Light from the north-west, softly: worked out at grid points, then blended between them.
    const light = Float32Array.from(height, (h, i) => {
        const east = (height[i + 1] ?? h) - (height[i - 1] ?? h);
        const south = (height[i + COLS] ?? h) - (height[i - COLS] ?? h);
        return Math.max(-0.2, Math.min(0.05, (-(east + south) / (2 * CELL)) * 0.36));
    });
    for (let py = 0; py < h; py++) {
        const y = py * sy;
        const iy = Math.min(ROWS - 2, Math.floor(y));
        const fy = y - iy;
        for (let px = 0; px < w; px++) {
            const x = px * sx;
            const ix = Math.min(COLS - 2, Math.floor(x));
            const fx = x - ix;
            const i = iy * COLS + ix;
            const [a, b, c, d] = [height[i], height[i + 1], height[i + COLS], height[i + COLS + 1]];
            const v = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
            let colour;
            if (v <= 0)
                colour = v > -22 ? SEA[0] : v > -75 ? SEA[1] : SEA[2];
            else {
                const pool = (lake[i] * (1 - fx) + lake[i + 1] * fx) * (1 - fy) + (lake[i + COLS] * (1 - fx) + lake[i + COLS + 1] * fx) * fy;
                if (pool > 0.5)
                    colour = SEA[0];
                else {
                    const trees = (wood[i] * (1 - fx) + wood[i + 1] * fx) * (1 - fy) + (wood[i + COLS] * (1 - fx) + wood[i + COLS + 1] * fx) * fy;
                    colour = trees > 0 ? WOOD : landColour(v / isle.peak);
                    const shade = 1 + (light[i] * (1 - fx) + light[i + 1] * fx) * (1 - fy) + (light[i + COLS] * (1 - fx) + light[i + COLS + 1] * fx) * fy;
                    colour = [colour[0] * shade, colour[1] * shade, colour[2] * shade];
                }
            }
            const o = (py * w + px) * 4;
            image.data[o] = colour[0];
            image.data[o + 1] = colour[1];
            image.data[o + 2] = colour[2];
            image.data[o + 3] = 255;
        }
    }
    return image;
}
/** Rivers as drawn: broken where they cross a lake, and ending exactly on the coast. */
function stretches(isle) {
    const out = [];
    for (const line of isle.rivers) {
        let now = { points: [], flow: [] };
        line.forEach((i, k) => {
            let [x, y] = [i % COLS, Math.floor(i / COLS)];
            const h = isle.height[i];
            const before = line[k - 1];
            if (h <= 0 && before !== undefined) {
                const t = isle.height[before] / (isle.height[before] - h);
                x = (before % COLS) + (x - (before % COLS)) * t;
                y = Math.floor(before / COLS) + (y - Math.floor(before / COLS)) * t;
            }
            now.points.push(x, y);
            now.flow.push(isle.flow[i]);
            if (isle.lake[i]) {
                if (now.flow.length > 2)
                    out.push(now);
                now = { points: [x, y], flow: [isle.flow[i]] };
            }
        });
        if (now.flow.length > 2)
            out.push(now);
    }
    return out;
}
/** Draws the whole sheet. `w` and `h` are CSS pixels; `dpr` makes it sharp. */
export function drawSheet(canvas, isle, w, h, dpr) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.putImageData(paintGround(isle, canvas.width, canvas.height), 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = ctx.lineCap = 'round';
    const kx = w / (COLS - 1);
    const ky = h / (ROWS - 1);
    const small = w < 560;
    const trace = (points) => {
        ctx.beginPath();
        for (let i = 0; i < points.length; i += 2)
            ctx.lineTo(points[i] * kx, points[i + 1] * ky);
    };
    // One line per kilometre.
    ctx.strokeStyle = 'rgb(47 134 173 / .3)';
    ctx.lineWidth = 1;
    for (let k = 20; k < COLS - 1; k += 20) {
        trace([k, 0, k, ROWS]);
        ctx.stroke();
        if (k < ROWS - 1) {
            trace([0, ROWS - 1 - k, COLS, ROWS - 1 - k]);
            ctx.stroke();
        }
    }
    // Ripples along the shore, then depth lines.
    for (const [level, alpha] of [[-8, 0.55], [-22, 0.4], [-75, 0.35]]) {
        ctx.strokeStyle = `rgb(47 134 173 / ${alpha})`;
        ctx.lineWidth = 0.8;
        for (const l of contour(isle.height, COLS, ROWS, level)) {
            trace(smooth(l.points, 1));
            ctx.stroke();
        }
    }
    const taken = [];
    const free = (b) => b.x > 4 && b.y > 4 && b.x + b.w < w - 4 && b.y + b.h < h - 4 && taken.every((t) => b.x > t.x + t.w || t.x > b.x + b.w || b.y > t.y + t.h || t.y > b.y + b.h);
    const gap = interval(isle.peak);
    const labels = [];
    for (let level = gap; level < isle.peak; level += gap) {
        const index = level % (gap * 5) === 0;
        if (small && !index && gap !== 50 && level % (gap * 2))
            continue;
        ctx.strokeStyle = BROWN;
        ctx.globalAlpha = index ? 0.95 : 0.6;
        ctx.lineWidth = index ? (small ? 1 : 1.4) : small ? 0.5 : 0.7;
        for (const l of contour(isle.height, COLS, ROWS, level)) {
            if (l.points.length < 16)
                continue;
            const p = smooth(l.points, 1);
            trace(p);
            ctx.stroke();
            if (index && p.length > 260) {
                const i = Math.floor(p.length * 0.31) & ~1;
                const [x, y] = [p[i] * kx, p[i + 1] * ky];
                let angle = Math.atan2((p[i + 7] - p[i - 5]) * ky, (p[i + 6] - p[i - 6]) * kx);
                if (Math.abs(angle) > Math.PI / 2)
                    angle += Math.PI;
                labels.push({ x, y, angle, text: String(level) });
            }
        }
    }
    ctx.globalAlpha = 1;
    // Rivers widen as they gather water.
    ctx.strokeStyle = WATER;
    for (const stretch of stretches(isle)) {
        const p = smooth(stretch.points, 2);
        const parts = Math.min(6, Math.ceil(p.length / 16));
        for (let k = 0; k < parts; k++) {
            const flow = stretch.flow[Math.floor(((k + 0.5) / parts) * stretch.flow.length)];
            const a = Math.floor((k / parts) * (p.length / 2)) * 2;
            const b = Math.ceil(((k + 1) / parts) * (p.length / 2)) * 2 + 2;
            ctx.lineWidth = Math.min(4.2, 0.7 + Math.sqrt(flow) * 0.045) * (small ? 0.65 : 1);
            trace(p.slice(a, b));
            ctx.stroke();
        }
    }
    // Lake shores and the coast itself.
    ctx.strokeStyle = WATER;
    ctx.lineWidth = 1;
    for (const l of contour(isle.lake, COLS, ROWS, 0.5)) {
        trace(smooth(l.points, 2));
        ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = small ? 0.9 : 1.3;
    for (const l of contour(isle.height, COLS, ROWS, 0)) {
        trace(l.points);
        ctx.stroke();
    }
    // Marks first, so that no name covers one.
    const size = small ? 11 : 14;
    for (const p of isle.places) {
        const [x, y] = [p.x * kx, p.y * ky];
        if (p.kind === 'lake')
            continue;
        const r = small ? 4 : 5;
        ctx.fillStyle = INK;
        ctx.beginPath();
        if (p.kind === 'peak') {
            ctx.moveTo(x, y - r - 1);
            ctx.lineTo(x + r, y + r - 1);
            ctx.lineTo(x - r, y + r - 1);
        }
        else {
            ctx.rect(x - r, y - r + 2, r, r);
            ctx.rect(x + 1, y - r + 1, r - 1, r - 1);
            ctx.rect(x - 1, y + 3, r, r - 2);
        }
        ctx.fill();
        taken.push({ x: x - r, y: y - r, w: r * 2, h: r * 2 });
    }
    const write = (text, x, y, colour, font) => {
        ctx.font = font;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgb(251 251 242 / .85)';
        ctx.strokeText(text, x, y);
        ctx.fillStyle = colour;
        ctx.fillText(text, x, y);
    };
    for (const p of [...isle.places].sort((a, b) => 'pvl'.indexOf(a.kind[0]) - 'pvl'.indexOf(b.kind[0]) || b.height - a.height)) {
        const style = p.kind === 'lake' ? 'italic 600 ' : p.kind === 'village' ? '700 ' : '600 ';
        const font = `${style}${p.kind === 'village' ? size + 1 : size}px ${FONT}`;
        const text = p.kind === 'peak' ? `${p.name} ${Math.round(p.height)}` : p.name;
        ctx.font = font;
        const tw = ctx.measureText(text).width;
        const th = size + 4;
        const [x, y] = [p.x * kx, p.y * ky];
        const spots = [[x + 9, y], [x - 9 - tw, y], [x - tw / 2, y - 15], [x - tw / 2, y + 17], [x + 9, y - 13], [x + 9, y + 14], [x - 9 - tw, y - 13], [x - 9 - tw, y + 14]];
        if (p.kind === 'lake')
            spots.unshift([x - tw / 2, y]);
        const spot = spots.find(([a, b]) => free({ x: a - 2, y: b - th / 2, w: tw + 4, h: th }));
        if (!spot)
            continue;
        taken.push({ x: spot[0] - 2, y: spot[1] - th / 2, w: tw + 4, h: th });
        write(text, spot[0], spot[1], p.kind === 'lake' ? '#1c678a' : INK, font);
    }
    if (!small)
        for (const l of labels) {
            const box = { x: l.x - 13, y: l.y - 13, w: 26, h: 26 };
            if (!free(box))
                continue;
            taken.push(box);
            ctx.save();
            ctx.translate(l.x, l.y);
            ctx.rotate(l.angle);
            ctx.font = `600 12px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#f8f1dc';
            ctx.strokeText(l.text, 0, 1);
            ctx.fillStyle = '#8a4212';
            ctx.fillText(l.text, 0, 1);
            ctx.restore();
        }
    // Scale bar and north, in whichever bottom corner has more sea.
    const seaIn = (from) => {
        let n = 0;
        for (let y = ROWS - 26; y < ROWS - 2; y += 3)
            for (let x = from; x < from + 52; x += 3)
                if (heightAt(isle, x, y) <= 0)
                    n++;
        return n;
    };
    const km = 20 * kx;
    const bx = seaIn(4) >= seaIn(COLS - 58) ? 16 : w - 16 - km * 2;
    const by = h - 20;
    for (let k = 0; k < 4; k++) {
        ctx.fillStyle = k % 2 ? '#fbfbf2' : INK;
        ctx.fillRect(bx + (k * km) / 2, by, km / 2, 5);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, km * 2, 5);
    write('0', bx - 2, by - 10, INK, `600 13px ${FONT}`);
    write('1', bx + km - 4, by - 10, INK, `600 13px ${FONT}`);
    write('2 km', bx + km * 2 - 28, by - 10, INK, `600 13px ${FONT}`);
}
/** The route in magenta over the finished sheet. */
export function drawRoute(canvas, sheet, points, w, h, dpr, marker) {
    if (canvas.width !== sheet.width || canvas.height !== sheet.height) {
        canvas.width = sheet.width;
        canvas.height = sheet.height;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sheet, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (points && points.length > 1) {
        const p = smooth(points.flatMap((i) => [i % COLS, Math.floor(i / COLS)]), 2);
        ctx.lineJoin = ctx.lineCap = 'round';
        for (const [colour, width] of [['rgb(255 255 255 / .85)', 7], ['#d6127e', 3.6]]) {
            ctx.beginPath();
            for (let i = 0; i < p.length; i += 2)
                ctx.lineTo((p[i] / (COLS - 1)) * w, (p[i + 1] / (ROWS - 1)) * h);
            ctx.strokeStyle = colour;
            ctx.lineWidth = width;
            ctx.stroke();
        }
    }
    if (marker) {
        ctx.beginPath();
        ctx.arc((marker.x / (COLS - 1)) * w, (marker.y / (ROWS - 1)) * h, 7, 0, 7);
        ctx.fillStyle = '#d6127e';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.fill();
        ctx.stroke();
    }
}
