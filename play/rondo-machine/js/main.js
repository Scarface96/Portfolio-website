import { clear, countHits, decode, encode, MAX_STEPS, MIN_STEPS, MOODS, PRESETS, setHits, setMood, setSteps, setTempo, shuffle, toggleMute, toggleStep, turnRing, VOICES, } from "./pattern.js";
import { Band, noteFor } from "./sound.js";
import { Transport } from "./transport.js";
import { COLOURS, drawWheel, flash, NAMES, nearestBead } from "./wheel.js";
const $ = (selector) => {
    const found = document.querySelector(selector);
    if (!found)
        throw new Error(`Missing ${selector}`);
    return found;
};
const KEEP = 'rondo-machine:last';
const remembered = () => {
    try {
        return decode(localStorage.getItem(KEEP) ?? '');
    }
    catch {
        return null;
    }
};
let pattern = decode(location.hash) ?? remembered() ?? PRESETS[0].pattern;
let past = [];
let future = [];
let focus = { ring: 0, step: 0 };
let band = null;
let transport = null;
let timer = 0;
let seen = [];
const wheel = $('#wheel');
const rings = $('#rings');
const hand = $('#hand');
/* ---------- Building the panel ---------- */
const stepper = (r, what, label) => `
  <div class="stepper" role="group" aria-label="${NAMES[r]} ${label.toLowerCase()}">
    <span>${label}</span>
    <button type="button" data-act="${what}" data-by="-1" aria-label="Fewer ${what}">−</button>
    <output id="${what}-${r}"></output>
    <button type="button" data-act="${what}" data-by="1" aria-label="More ${what}">+</button>
  </div>`;
$('#voices').innerHTML = VOICES.map((_, r) => `<li data-ring="${r}" style="--c:${COLOURS[r]}">
    <button type="button" class="name" data-act="mute" id="mute-${r}" aria-pressed="false"><i></i><b>${NAMES[r]}</b><small></small></button>
    ${stepper(r, 'steps', 'Steps')}${stepper(r, 'hits', 'Hits')}
    <div class="stepper turn" role="group" aria-label="Turn ${NAMES[r].toLowerCase()}">
      <span>Turn</span>
      <button type="button" data-act="turn" data-by="-1" aria-label="Back one step">↺</button>
      <button type="button" data-act="turn" data-by="1" aria-label="On one step">↻</button>
    </div>
  </li>`).join('');
$('#presets').innerHTML = PRESETS.map((p, i) => `<button type="button" data-i="${i}" id="preset-${i}"><b>${p.name}</b><span>${p.about}</span></button>`).join('');
$('#moods').innerHTML += MOODS.map((m, i) => `<label><input type="radio" name="mood" id="mood-${i}" value="${i}"><span>${m.name}</span></label>`).join('');
/* ---------- Changing the pattern ---------- */
function show() {
    const active = document.activeElement?.classList.contains('bead');
    const count = pattern.rings[focus.ring].steps.length;
    if (focus.step >= count)
        focus = { ...focus, step: count - 1 };
    drawWheel(rings, pattern, focus);
    if (active)
        document.getElementById(`bead-${focus.ring}-${focus.step}`)?.focus();
    pattern.rings.forEach((ring, r) => {
        const n = ring.steps.length;
        const hits = countHits(ring);
        $(`#steps-${r}`).textContent = String(n);
        $(`#hits-${r}`).textContent = String(hits);
        const mute = $(`#mute-${r}`);
        mute.setAttribute('aria-pressed', String(!ring.muted));
        mute.setAttribute('aria-label', `${NAMES[r]}, ${ring.muted ? 'silent' : 'sounding'}`);
        mute.querySelector('small').textContent = ring.muted ? 'silent' : `${hits} over ${n}`;
        const row = mute.closest('li');
        const off = (act, by, disabled) => {
            row.querySelector(`[data-act=${act}][data-by="${by}"]`).disabled = disabled;
        };
        off('steps', -1, n <= MIN_STEPS);
        off('steps', 1, n >= MAX_STEPS);
        off('hits', -1, hits <= 0);
        off('hits', 1, hits >= n);
    });
    $('#tempo').value = String(pattern.tempo);
    $('#tempo-out').textContent = `${pattern.tempo} bpm`;
    $(`#mood-${pattern.mood}`).checked = true;
    $('#undo').disabled = !past.length;
    $('#redo').disabled = !future.length;
    const code = encode(pattern);
    $('#code').value = code;
    PRESETS.forEach((p, i) => $(`#preset-${i}`).toggleAttribute('data-on', encode(p.pattern) === code));
}
function change(next, remember = true) {
    const before = encode(pattern);
    const after = encode(next);
    if (before === after)
        return;
    if (remember) {
        past = [...past.slice(-99), before];
        future = [];
    }
    if (next.tempo !== pattern.tempo && band && transport)
        transport.setTempo(next.tempo, band.audio.currentTime);
    pattern = next;
    try {
        localStorage.setItem(KEEP, after);
    }
    catch {
        /* Private windows may refuse; the pattern still plays. */
    }
    show();
}
function travel(from, to) {
    const code = from.pop();
    const next = code ? decode(code) : null;
    if (!next)
        return;
    to.push(encode(pattern));
    change(next, false);
    show();
}
const tell = (text) => void ($('#note').textContent = text);
/* ---------- Playing ---------- */
/** Sounds are booked this far ahead. A hidden tab only wakes about once a second, so it books further. */
const ahead = () => (document.hidden ? 1.6 : 0.14);
function book() {
    if (!band || !transport)
        return;
    const now = band.audio.currentTime;
    for (const hit of transport.due(pattern, now + ahead())) {
        const voice = VOICES[hit.ring];
        const turnNumber = Math.floor(hit.at + 1e-9);
        band.play(voice, noteFor(voice, hit.order, turnNumber, pattern.mood), Math.max(now, hit.time), hit.step === 0);
        seen.push({ ring: hit.ring, step: hit.step, time: hit.time });
    }
}
function setPlaying(on) {
    if (on === Boolean(transport))
        return;
    if (on) {
        band ??= new Band();
        void band.audio.resume();
        band.setVolume(Number($('#volume').value) / 100);
        transport = new Transport(pattern.tempo, band.audio.currentTime + 0.06);
        timer = window.setInterval(book, 25);
        book();
        requestAnimationFrame(frame);
    }
    else {
        clearInterval(timer);
        transport = null;
        seen = [];
        hand.setAttribute('transform', 'rotate(0)');
    }
    const button = $('#play');
    button.setAttribute('aria-label', on ? 'Stop' : 'Play');
    button.toggleAttribute('data-playing', on);
}
function frame() {
    if (!band || !transport)
        return;
    const now = band.audio.currentTime;
    hand.setAttribute('transform', `rotate(${(((transport.position(now) % 1) + 1) % 1) * 360})`);
    while (seen.length && seen[0].time <= now) {
        const hit = seen.shift();
        if (now - hit.time < 0.2)
            flash(hit.ring, hit.step);
    }
    requestAnimationFrame(frame);
}
/** Lets you hear a bead as you switch it on while the wheel is still. */
function preview(ring, step) {
    if (transport || !pattern.rings[ring].steps[step])
        return;
    band ??= new Band();
    void band.audio.resume();
    const voice = VOICES[ring];
    const order = pattern.rings[ring].steps.slice(0, step).filter(Boolean).length;
    band.play(voice, noteFor(voice, order, 0, pattern.mood), band.audio.currentTime + 0.01, true);
    flash(ring, step);
}
/* ---------- Listening to the person ---------- */
function press(bead) {
    focus = bead;
    change(toggleStep(pattern, bead.ring, bead.step));
    preview(bead.ring, bead.step);
}
wheel.addEventListener('click', (e) => {
    if (e.target.closest('#play'))
        return;
    const box = wheel.getBoundingClientRect();
    const scale = 400 / box.width;
    const bead = nearestBead(pattern, (e.clientX - box.left) * scale - 200, (e.clientY - box.top) * scale - 200);
    if (bead)
        press(bead);
});
rings.addEventListener('keydown', (e) => {
    const n = pattern.rings[focus.ring].steps.length;
    let { ring, step } = focus;
    if (e.key === 'ArrowRight')
        step = (step + 1) % n;
    else if (e.key === 'ArrowLeft')
        step = (step + n - 1) % n;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        ring = Math.min(4, Math.max(0, ring + (e.key === 'ArrowDown' ? 1 : -1)));
        step = Math.round((step / n) * pattern.rings[ring].steps.length) % pattern.rings[ring].steps.length;
    }
    else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        return press(focus);
    }
    else
        return;
    e.preventDefault();
    document.getElementById(`bead-${focus.ring}-${focus.step}`)?.setAttribute('tabindex', '-1');
    focus = { ring, step };
    const next = document.getElementById(`bead-${ring}-${step}`);
    next?.setAttribute('tabindex', '0');
    next?.focus();
});
$('#play').addEventListener('click', () => setPlaying(!transport));
$('#play').addEventListener('keydown', (e) => {
    if (e.key === 'Enter')
        setPlaying(!transport);
});
$('#voices').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    const r = Number(b?.closest('li')?.dataset.ring);
    if (!b || Number.isNaN(r))
        return;
    const by = Number(b.dataset.by);
    const ring = pattern.rings[r];
    if (b.dataset.act === 'mute')
        change(toggleMute(pattern, r));
    if (b.dataset.act === 'steps')
        change(setSteps(pattern, r, ring.steps.length + by));
    if (b.dataset.act === 'hits')
        change(setHits(pattern, r, countHits(ring) + by));
    if (b.dataset.act === 'turn')
        change(turnRing(pattern, r, by));
});
$('#presets').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b)
        change(PRESETS[Number(b.dataset.i)].pattern);
});
$('#tempo').addEventListener('input', () => change(setTempo(pattern, Number($('#tempo').value))));
$('#volume').addEventListener('input', () => band?.setVolume(Number($('#volume').value) / 100));
$('#moods').addEventListener('change', (e) => change(setMood(pattern, Number(e.target.value))));
$('#shuffle').addEventListener('click', () => change(shuffle(pattern)));
$('#clear').addEventListener('click', () => change(clear(pattern)));
$('#undo').addEventListener('click', () => travel(past, future));
$('#redo').addEventListener('click', () => travel(future, past));
$('#copy').addEventListener('click', () => {
    const field = $('#code');
    const text = encode(pattern);
    field.value = text;
    const done = navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('no clipboard'));
    done.then(() => tell('Copied. Paste it here or after # in the address to get this pattern back.'), () => {
        field.select();
        tell('Select the code and copy it.');
    });
});
$('#share').addEventListener('submit', (e) => {
    e.preventDefault();
    const next = decode($('#code').value);
    if (!next)
        return tell('That isn’t a Rondo Machine code. One looks like r1-2o-0-ogg75-…');
    change(next);
    tell('Loaded.');
});
addEventListener('hashchange', () => {
    const next = decode(location.hash);
    if (next)
        change(next);
});
addEventListener('keydown', (e) => {
    const at = e.target;
    if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey) && !at.matches('#code')) {
        e.preventDefault();
        return e.shiftKey ? travel(future, past) : travel(past, future);
    }
    if (e.ctrlKey || e.metaKey || e.altKey || at.matches('#code'))
        return;
    if (e.key === ' ' && !at.closest('button, input, a')) {
        e.preventDefault();
        setPlaying(!transport);
    }
    else if (/^[1-5]$/.test(e.key))
        change(toggleMute(pattern, Number(e.key) - 1));
});
show();
