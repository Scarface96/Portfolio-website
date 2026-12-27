/** Marching squares: turns a grid of heights into joined-up contour lines. */
export function contour(values, cols, rows, level) {
    // Each crossing sits on a grid edge. Edges are numbered: 2i goes right from point i, 2i+1 goes down.
    const where = new Map();
    const links = new Map();
    const high = (i) => values[i] > level;
    const cross = (edge) => {
        if (!where.has(edge)) {
            const a = edge >> 1;
            const down = edge & 1;
            const b = down ? a + cols : a + 1;
            const t = (level - values[a]) / (values[b] - values[a]);
            where.set(edge, [(a % cols) + (down ? 0 : t), Math.floor(a / cols) + (down ? t : 0)]);
        }
        return edge;
    };
    const join = (p, q) => {
        cross(p);
        cross(q);
        links.set(p, [...(links.get(p) ?? []), q]);
        links.set(q, [...(links.get(q) ?? []), p]);
    };
    for (let y = 0; y < rows - 1; y++)
        for (let x = 0; x < cols - 1; x++) {
            const i = y * cols + x;
            const kind = (high(i) ? 8 : 0) | (high(i + 1) ? 4 : 0) | (high(i + cols + 1) ? 2 : 0) | (high(i + cols) ? 1 : 0);
            if (kind === 0 || kind === 15)
                continue;
            const top = i * 2;
            const left = i * 2 + 1;
            const right = (i + 1) * 2 + 1;
            const low = (i + cols) * 2;
            if (kind === 5 || kind === 10) {
                // A saddle: the middle decides which corners belong together.
                const middle = (values[i] + values[i + 1] + values[i + cols] + values[i + cols + 1]) / 4 > level;
                if ((kind === 10) === middle) {
                    join(top, right);
                    join(left, low);
                }
                else {
                    join(top, left);
                    join(right, low);
                }
            }
            else {
                const sides = [];
                if (high(i) !== high(i + 1))
                    sides.push(top);
                if (high(i + 1) !== high(i + cols + 1))
                    sides.push(right);
                if (high(i + cols) !== high(i + cols + 1))
                    sides.push(low);
                if (high(i) !== high(i + cols))
                    sides.push(left);
                join(sides[0], sides[1]);
            }
        }
    const done = new Set();
    const lines = [];
    const walk = (start, closed) => {
        const points = [];
        let at = start;
        while (at !== undefined) {
            done.add(at);
            points.push(...where.get(at));
            at = links.get(at).find((n) => !done.has(n));
        }
        if (closed)
            points.push(points[0], points[1]);
        lines.push({ points, closed });
    };
    for (const [edge, next] of links)
        if (next.length === 1 && !done.has(edge))
            walk(edge, false);
    for (const edge of links.keys())
        if (!done.has(edge))
            walk(edge, true);
    return lines;
}
/** Rounds the corners of a line by cutting them, twice by default. */
export function smooth(points, times = 2) {
    let p = [...points];
    for (let t = 0; t < times && p.length > 4; t++) {
        const q = [p[0], p[1]];
        for (let i = 0; i < p.length - 2; i += 2) {
            const [x, y, u, v] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
            q.push(x * 0.75 + u * 0.25, y * 0.75 + v * 0.25, x * 0.25 + u * 0.75, y * 0.25 + v * 0.75);
        }
        q.push(p[p.length - 2], p[p.length - 1]);
        p = q;
    }
    return p;
}
