const EDGE = 1e-9;
/** Every hit from `from` (included) up to `to` (left out), in order. */
export function hitsBetween(pattern, from, to) {
    const found = [];
    pattern.rings.forEach((ring, r) => {
        if (ring.muted)
            return;
        const n = ring.steps.length;
        for (let k = Math.ceil(from * n - EDGE) + 0; k < to * n - EDGE; k++) {
            const step = ((k % n) + n) % n;
            if (!ring.steps[step])
                continue;
            const order = ring.steps.slice(0, step).filter(Boolean).length;
            found.push({ ring: r, step, order, at: k / n });
        }
    });
    return found.sort((a, b) => a.at - b.at || a.ring - b.ring);
}
export const secondsPerTurn = (tempo) => 240 / tempo;
/** Keeps the place in the music, also while the tempo changes. */
export class Transport {
    time = 0;
    turns = 0;
    handedOut = 0;
    tempo;
    constructor(tempo, now = 0) {
        this.tempo = tempo;
        this.time = now;
    }
    position(now) {
        return this.turns + (now - this.time) / secondsPerTurn(this.tempo);
    }
    timeOf(at) {
        return this.time + (at - this.turns) * secondsPerTurn(this.tempo);
    }
    setTempo(tempo, now) {
        this.turns = this.position(now);
        this.time = now;
        this.tempo = tempo;
    }
    /** The hits due before `until` that haven't been handed out yet, with the second each one sounds. */
    due(pattern, until) {
        const to = this.position(until);
        if (to <= this.handedOut)
            return [];
        const hits = hitsBetween(pattern, this.handedOut, to);
        this.handedOut = to;
        return hits.map((h) => ({ ...h, time: this.timeOf(h.at) }));
    }
}
