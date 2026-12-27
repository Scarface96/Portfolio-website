/** Repeatable randomness: the same words always give the same island. */
export function hash(text) {
    let h = 2166136261;
    for (const ch of text) {
        h ^= ch.codePointAt(0);
        h = Math.imul(h, 16777619);
    }
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995);
    return (h ^ (h >>> 15)) >>> 0;
}
export function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/** Smooth gradient noise, roughly between -1 and 1. */
export function gradientNoise(seed) {
    const random = rng(seed);
    const order = Uint8Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }
    const angles = Float64Array.from({ length: 256 }, () => random() * Math.PI * 2);
    const slope = (ix, iy, dx, dy) => {
        const a = angles[order[(ix + order[iy & 255]) & 255]];
        return Math.cos(a) * dx + Math.sin(a) * dy;
    };
    const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    return (x, y) => {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const u = ease(fx);
        const v = ease(fy);
        const top = slope(ix, iy, fx, fy) * (1 - u) + slope(ix + 1, iy, fx - 1, fy) * u;
        const low = slope(ix, iy + 1, fx, fy - 1) * (1 - u) + slope(ix + 1, iy + 1, fx - 1, fy - 1) * u;
        return (top * (1 - v) + low * v) * 1.5;
    };
}
/** Several sizes of noise added together. With `ridged`, valleys fold up into sharp crests. */
export function layered(noise, x, y, octaves, ridged = false) {
    let sum = 0;
    let size = 1;
    let total = 0;
    for (let o = 0; o < octaves; o++) {
        const n = noise(x * 2 ** o + o * 17.3, y * 2 ** o - o * 9.1);
        sum += (ridged ? 1 - 2 * Math.abs(n) : n) * size;
        total += size;
        size *= 0.5;
    }
    return sum / total;
}
