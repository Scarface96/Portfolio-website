/** The wheel: five rings of beads as SVG, with the shapes their hits draw between them. */
import { VOICES } from "./pattern.js";
export const RADII = [178, 150, 122, 94, 66];
export const COLOURS = ['#fff3d6', '#ff6b4a', '#2fc4b2', '#ff9cc2', '#ffd23f'];
export const NAMES = ['Shaker', 'Marimba', 'Wood block', 'Bass', 'Kick'];
export function beadAt(ring, step, count) {
    const a = (step / count) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * RADII[ring], y: Math.sin(a) * RADII[ring] };
}
/** The bead nearest to a point, or null when the point isn't close to any. */
export function nearestBead(pattern, x, y, reach = 17) {
    let best = null;
    let bestDistance = reach;
    pattern.rings.forEach((r, ring) => {
        const n = r.steps.length;
        const step = (Math.round(((Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2)) * n) + n) % n;
        const p = beadAt(ring, step, n);
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestDistance) {
            bestDistance = d;
            best = { ring, step };
        }
    });
    return best;
}
const f = (v) => v.toFixed(2);
/** Redraws all rings. `focus` is the one bead the Tab key reaches. */
export function drawWheel(host, pattern, focus) {
    host.innerHTML = pattern.rings
        .map((ring, r) => {
        const n = ring.steps.length;
        const colour = COLOURS[r];
        const corners = ring.steps.flatMap((on, i) => (on ? [beadAt(r, i, n)] : []));
        const shape = corners.length > 1
            ? `<polygon points="${corners.map((p) => `${f(p.x)},${f(p.y)}`).join(' ')}" fill="${colour}" fill-opacity=".1" stroke="${colour}" stroke-opacity=".75" stroke-width="2" stroke-linejoin="round"/>`
            : '';
        const beads = ring.steps
            .map((on, i) => {
            const p = beadAt(r, i, n);
            const here = focus.ring === r && focus.step === i;
            return `<g class="bead" id="bead-${r}-${i}" role="checkbox" aria-checked="${on}" aria-label="${NAMES[r]}, step ${i + 1} of ${n}" tabindex="${here ? 0 : -1}" transform="translate(${f(p.x)} ${f(p.y)})"><circle class="halo" r="14"/><circle class="dot" r="${on ? 9 : 4}" fill="${on ? colour : '#8a5f86'}"/></g>`;
        })
            .join('');
        return `<g class="ring" data-ring="${r}" data-voice="${VOICES[r]}" opacity="${ring.muted ? 0.28 : 1}"><circle r="${RADII[r]}" fill="none" stroke="#5a2f58" stroke-width="1.5"/>${shape}${beads}</g>`;
    })
        .join('');
}
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
/** A hit seen: its bead jumps and a ripple leaves it. */
export function flash(ring, step) {
    const bead = document.getElementById(`bead-${ring}-${step}`);
    const dot = bead?.querySelector('.dot');
    const halo = bead?.querySelector('.halo');
    if (!dot?.animate)
        return;
    if (quiet.matches) {
        dot.animate([{ fillOpacity: 0.3 }, { fillOpacity: 1 }], 260);
        return;
    }
    dot.animate([{ transform: 'scale(1.7)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1)' });
    halo?.animate([{ transform: 'scale(.6)', strokeOpacity: 0.9 }, { transform: 'scale(1.9)', strokeOpacity: 0 }], { duration: 520, easing: 'ease-out' });
}
