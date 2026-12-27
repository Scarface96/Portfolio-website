/** What a pattern is, and every way it can change. Nothing here touches the page or the sound. */
export const VOICES = ['shaker', 'marimba', 'block', 'bass', 'kick'];
export const MIN_STEPS = 2;
export const MAX_STEPS = 16;
export const MIN_TEMPO = 50;
export const MAX_TEMPO = 160;
export const MOODS = [
    { name: 'Sunny', scale: [0, 2, 4, 7, 9] },
    { name: 'Dusk', scale: [0, 3, 5, 7, 10] },
    { name: 'Open sea', scale: [0, 2, 5, 7, 10] },
];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
/** Spreads `hits` as evenly as they will go over `steps`, always starting on the first step. */
export function spread(hits, steps) {
    const k = clamp(hits, 0, steps);
    return Array.from({ length: steps }, (_, i) => (i * k) % steps < k);
}
/** Turns a ring by whole steps; positive is clockwise. */
export function turn(steps, by) {
    const n = steps.length;
    return steps.map((_, i) => steps[(((i - by) % n) + n) % n]);
}
export const countHits = (ring) => ring.steps.filter(Boolean).length;
const withRing = (p, index, change) => ({
    ...p,
    rings: p.rings.map((r, i) => (i === index ? change(r) : r)),
});
export const toggleStep = (p, ring, step) => withRing(p, ring, (r) => ({ ...r, steps: r.steps.map((on, i) => (i === step ? !on : on)) }));
export const setHits = (p, ring, hits) => withRing(p, ring, (r) => ({ ...r, steps: spread(hits, r.steps.length) }));
/** Changes how many steps a ring has and spreads its hits over them again. */
export const setSteps = (p, ring, count) => withRing(p, ring, (r) => {
    const n = clamp(count, MIN_STEPS, MAX_STEPS);
    return n === r.steps.length ? r : { ...r, steps: spread(Math.min(countHits(r), n), n) };
});
export const turnRing = (p, ring, by) => withRing(p, ring, (r) => ({ ...r, steps: turn(r.steps, by) }));
export const toggleMute = (p, ring) => withRing(p, ring, (r) => ({ ...r, muted: !r.muted }));
export const setTempo = (p, tempo) => ({ ...p, tempo: clamp(tempo, MIN_TEMPO, MAX_TEMPO) });
export const setMood = (p, mood) => ({ ...p, mood: clamp(mood, 0, MOODS.length - 1) });
export const clear = (p) => ({ ...p, rings: p.rings.map((r) => ({ ...r, steps: r.steps.map(() => false) })) });
/** A new pattern that is random but always playable: a steady low end and busier rims. */
export function shuffle(p, random = Math.random) {
    const pick = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
    const ranges = [
        [8, 16, 0.45, 0.8],
        [5, 13, 0.4, 0.7],
        [5, 12, 0.25, 0.5],
        [4, 9, 0.3, 0.55],
        [2, 8, 0.25, 0.5],
    ];
    return {
        ...p,
        mood: pick(0, MOODS.length - 1),
        rings: ranges.map(([lo, hi, thin, full], i) => {
            const n = pick(lo, hi);
            const hits = Math.max(1, Math.round(n * (thin + random() * (full - thin))));
            const even = spread(hits, n);
            // The kick keeps the first beat, so every pattern has somewhere to land.
            return { steps: i === 4 ? even : turn(even, pick(0, n - 1)), muted: false };
        }),
    };
}
/* ---------- Short codes, for saving and sharing ---------- */
/** Something like `r1-2o-0-og1ekf-o86d-…`: letters, digits and hyphens only, so it fits in a link. */
export function encode(p) {
    const rings = p.rings.map((r) => {
        const mask = r.steps.reduce((m, on, i) => m + (on ? 2 ** i : 0), 0);
        return (r.muted ? 'x' : 'o') + r.steps.length.toString(36) + mask.toString(36);
    });
    return ['r1', p.tempo.toString(36), p.mood, ...rings].join('-');
}
/** Reads a code back, or returns null when it isn't one. */
export function decode(code) {
    const parts = code.trim().toLowerCase().replace(/^.*#/, '').split('-');
    if (parts.length !== 3 + VOICES.length || parts[0] !== 'r1' || !parts.every((s) => /^[0-9a-z]+$/.test(s)))
        return null;
    const tempo = parseInt(parts[1], 36);
    const mood = Number(parts[2]);
    if (!(tempo >= MIN_TEMPO && tempo <= MAX_TEMPO) || !MOODS[mood])
        return null;
    const rings = [];
    for (const s of parts.slice(3)) {
        const n = parseInt(s[1] ?? '', 36);
        const mask = parseInt(s.slice(2), 36);
        if (!/^[ox]/.test(s) || !(n >= MIN_STEPS && n <= MAX_STEPS) || !(mask >= 0 && mask < 2 ** n))
            return null;
        rings.push({ muted: s[0] === 'x', steps: Array.from({ length: n }, (_, i) => Math.floor(mask / 2 ** i) % 2 === 1) });
    }
    return { tempo, mood, rings };
}
/** hits, steps, turn for each voice from the rim in. */
const make = (tempo, mood, rings) => ({
    tempo,
    mood,
    rings: rings.map(([k, n, by]) => ({ steps: turn(spread(k, n), by), muted: false })),
});
export const PRESETS = [
    { name: 'First turn', about: 'Three, five and eight over a steady four', pattern: make(96, 0, [[8, 16, 0], [5, 8, 0], [3, 8, 2], [3, 8, 0], [4, 4, 0]]) },
    { name: 'Three on four', about: 'Two pulses that only meet at the top', pattern: make(84, 1, [[12, 12, 0], [3, 3, 0], [4, 4, 0], [3, 6, 0], [2, 4, 0]]) },
    { name: 'Seven bridges', about: 'A lopsided walk in seven', pattern: make(112, 2, [[7, 14, 1], [4, 7, 0], [3, 7, 2], [2, 7, 0], [3, 7, 0]]) },
    { name: 'Quiet rain', about: 'Five rings that hardly ever agree', pattern: make(66, 2, [[5, 13, 3], [4, 11, 0], [2, 9, 4], [2, 7, 1], [1, 5, 0]]) },
    { name: 'Night bus', about: 'Low, round and moving', pattern: make(122, 1, [[11, 16, 2], [7, 16, 3], [5, 16, 4], [5, 8, 1], [4, 4, 0]]) },
];
