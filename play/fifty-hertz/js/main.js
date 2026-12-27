import { drawChart } from "./chart.js";
import { activeEvents, DAYS } from "./days.js";
import { BAND, BATTERY_MWH, clamp, clock, DISTRICTS, generation, newGrid, NOMINAL, PLANTS, report, setLever, SPECS, START_MINUTE, step, toggleDistrict, } from "./grid.js";
import { Hum } from "./hum.js";
import { Scene } from "./scene.js";
const $ = (selector) => {
    const found = document.querySelector(selector);
    if (!found)
        throw new Error(`Missing ${selector}`);
    return found;
};
/** Real seconds for one hour on the grid at normal speed. */
const SECONDS_PER_HOUR = 11;
const KEYS = { coal: ['q', 'a'], hydro: ['w', 's'], gas: ['e', 'd'], battery: ['r', 'f'] };
const HINTS = {
    coal: 'Cheap but slow: about an hour and a half to climb 150 MW',
    hydro: 'Fast, until the dam runs dry',
    gas: 'Quick and dear',
    battery: 'Left to charge, right to give back',
};
let day = DAYS[0];
let grid = newGrid(day);
let running = false;
let started = false;
let speed = 1;
let past = [];
let seenLog = 0;
let seenEvents = new Set();
const still = matchMedia('(prefers-reduced-motion: reduce)');
const scene = new Scene($('#city'));
const hum = new Hum();
/* ---------- Building the desk ---------- */
$('#levers').innerHTML = PLANTS.map((id) => {
    const s = SPECS[id];
    const [up, down] = KEYS[id];
    return `<div class="lever" data-plant="${id}">
    <label for="lever-${id}">${s.name}</label>
    <output id="out-${id}" for="lever-${id}"></output>
    <div class="rail"><i></i><input type="range" id="lever-${id}" min="${s.min}" max="${s.max}" step="5" aria-describedby="hint-${id}"></div>
    <small id="hint-${id}">${HINTS[id]} <span><kbd>${up.toUpperCase()}</kbd><kbd>${down.toUpperCase()}</kbd></span></small>
    ${id === 'hydro' || id === 'battery' ? `<div class="store"><b id="store-${id}"></b><span id="store-text-${id}"></span></div>` : ''}
  </div>`;
}).join('');
$('#districts').innerHTML = DISTRICTS.map((d, i) => `<button type="button" aria-pressed="true" data-i="${i}" id="district-${i}"><span>${d.name}</span><small>${Math.round(d.share * 100)}%</small></button>`).join('');
$('#days').innerHTML = DAYS.map((d, i) => `<label><input type="radio" name="day" id="day-${d.id}" value="${i}" ${i === 0 ? 'checked' : ''}><span><b>${d.name}</b>${d.blurb}<em data-best="${d.id}"></em></span></label>`).join('');
// Ticks of the dial, 49 to 51 Hz.
$('#ticks').innerHTML = Array.from({ length: 21 }, (_, i) => {
    const a = -100 + i * 10;
    const big = i % 5 === 0;
    return `<line x1="0" y1="${big ? -74 : -80}" x2="0" y2="-88" transform="rotate(${a})" stroke-width="${big ? 3 : 1.5}"/>${big ? `<text transform="rotate(${a}) translate(0 -56) rotate(${-a})" dy="5">${(49 + i / 10).toFixed(1).replace('.0', '')}</text>` : ''}`;
}).join('');
/* ---------- Best scores, kept in this browser only ---------- */
function best(id, score) {
    try {
        const old = Number(localStorage.getItem(`fifty-hertz:${id}`) ?? 0);
        if (score !== undefined && score > old)
            localStorage.setItem(`fifty-hertz:${id}`, String(score));
        return Math.max(old, score ?? 0);
    }
    catch {
        return score ?? 0;
    }
}
function showBests() {
    for (const el of document.querySelectorAll('[data-best]')) {
        const b = best(el.dataset.best ?? '');
        el.textContent = b ? `Your best: ${b}` : '';
    }
}
/* ---------- Showing the state ---------- */
const levers = Object.fromEntries(PLANTS.map((id) => [id, $(`#lever-${id}`)]));
const setText = (selector, text) => {
    const el = $(selector);
    if (el.textContent !== text)
        el.textContent = text;
};
function say(text, tone = 'note') {
    const box = $('#news');
    box.textContent = text;
    box.dataset.tone = tone;
}
function render() {
    const off = grid.frequency - NOMINAL;
    const angle = clamp(off, -1.12, 1.12) * 100;
    $('#needle').setAttribute('transform', `rotate(${angle.toFixed(2)})`);
    setText('#hz', grid.frequency.toFixed(2));
    setText('#clock', clock(grid.minute));
    setText('#day-name', day.name);
    const size = Math.abs(off);
    document.body.dataset.state = grid.phase === 'collapsed' ? 'out' : size <= BAND ? 'good' : size <= 0.6 ? 'warn' : 'bad';
    const gap = generation(grid) - grid.served;
    setText('#advice', grid.phase === 'collapsed' ? 'The grid is down' : size <= BAND ? 'Steady' : off < 0 ? `Too little power: ${Math.max(5, Math.round(-gap / 5) * 5)} MW short` : `Too much power: ${Math.max(5, Math.round(gap / 5) * 5)} MW over`);
    setText('#demand', `${Math.round(grid.served)} MW`);
    setText('#free', `${Math.round(grid.solar)} + ${Math.round(grid.wind)} MW`);
    for (const id of PLANTS) {
        const spec = SPECS[id];
        const out = grid.output[id];
        const input = levers[id];
        if (Number(input.value) !== grid.target[id])
            input.value = String(grid.target[id]);
        const pos = (v) => ((v - spec.min) / (spec.max - spec.min)) * 100;
        const fill = input.previousElementSibling;
        if (id === 'battery') {
            fill.style.left = `${Math.min(50, pos(out))}%`;
            fill.style.width = `${Math.abs(pos(out) - 50)}%`;
        }
        else
            fill.style.width = `${pos(out)}%`;
        const now = Math.round(out);
        setText(`#out-${id}`, id === 'battery' && now < 0 ? `charging ${-now} MW` : `${now} MW`);
        input.setAttribute('aria-valuetext', `set to ${Math.round(grid.target[id])} megawatts, giving ${now}`);
    }
    const coalBox = $('[data-plant="coal"]');
    coalBox.toggleAttribute('data-tripped', grid.coalMax < SPECS.coal.max);
    const water = grid.water / day.water;
    const charge = grid.charge / BATTERY_MWH;
    $('#store-hydro').style.width = `${water * 100}%`;
    $('#store-battery').style.width = `${charge * 100}%`;
    setText('#store-text-hydro', `Dam ${Math.round(water * 100)}%`);
    setText('#store-text-battery', `Charge ${Math.round(charge * 100)}%`);
    DISTRICTS.forEach((d, i) => {
        const b = $(`#district-${i}`);
        const on = String(grid.connected[i]);
        if (b.getAttribute('aria-pressed') !== on) {
            b.setAttribute('aria-pressed', on);
            b.setAttribute('aria-label', `${d.name}, ${Math.round(d.share * 100)}% of demand, ${on === 'true' ? 'on' : 'off'}`);
        }
    });
    setText('#play', running ? 'Pause' : grid.minute > START_MINUTE ? 'Carry on' : 'Start');
}
function news() {
    for (const e of activeEvents(day, grid.minute))
        if (!seenEvents.has(e.title + e.at)) {
            seenEvents.add(e.title + e.at);
            say(`${e.title}. ${e.note}`, e.coalLoss || e.wind ? 'bad' : 'note');
        }
    while (seenLog < grid.log.length) {
        const entry = grid.log[seenLog++];
        if (entry.text.startsWith('Safety'))
            say(`${entry.text}. Raise power, then switch it back on.`, 'bad');
    }
}
/* ---------- The shift ---------- */
const dialog = $('#panel');
function begin(index) {
    day = DAYS[index];
    grid = newGrid(day);
    past = [];
    seenLog = 0;
    seenEvents = new Set();
    started = true;
    running = true;
    dialog.close();
    say('Shift started. Demand climbs from 6:00, so raise coal early.');
    levers.coal.focus({ preventScroll: true });
    render();
}
function finish() {
    running = false;
    const r = report(grid);
    const id = day.id;
    const before = best(id);
    best(id, r.score);
    const down = grid.phase === 'collapsed';
    $('#panel-title').textContent = down ? `Blackout at ${clock(grid.minute)}` : r.grade;
    $('#brief').hidden = true;
    $('#result').hidden = false;
    $('#score').textContent = String(r.score);
    $('#score-note').textContent = down
        ? grid.frequency < NOMINAL
            ? 'Demand outran supply and the frequency fell too far.'
            : 'There was more power than the city could use, and the frequency ran away.'
        : r.score > before && before > 0
            ? `Your best on this day so far. It was ${before}.`
            : `Out of 1000, for ${day.name.toLowerCase()}.`;
    const row = (name, share, text) => `<li><span>${name}</span><b>${text}</b><i style="--v:${clamp(share, 0, 1) * 100}%"></i></li>`;
    $('#bars').innerHTML =
        row('Time near 50 Hz', r.inBand, `${Math.round(r.inBand * 100)}%`) +
            row('Power delivered', r.kept, `${(r.kept * 100).toFixed(1)}%`) +
            row('Cost to run', r.cost / 9e6, `R${(r.cost / 1e6).toFixed(1)} million`) +
            row('Carbon', r.carbon / 13000, `${Math.round(r.carbon).toLocaleString('en-ZA')} t`);
    $('#go').textContent = 'Run this shift';
    showBests();
    dialog.showModal();
}
$('#go').addEventListener('click', (e) => {
    e.preventDefault();
    begin(Number($('input[name=day]:checked').value));
});
dialog.addEventListener('cancel', (e) => {
    if (!started)
        return;
    e.preventDefault();
    if (grid.phase === 'running')
        dialog.close();
});
function openBrief() {
    running = false;
    $('#panel-title').textContent = 'Keep the city at 50 hertz';
    $('#brief').hidden = false;
    $('#result').hidden = true;
    $('#go').textContent = 'Start the shift';
    showBests();
    dialog.showModal();
}
function playPause() {
    if (grid.phase !== 'running')
        return openBrief();
    running = !running;
    render();
}
$('#play').addEventListener('click', playPause);
$('#new').addEventListener('click', openBrief);
$('#hum').addEventListener('click', () => $('#hum').setAttribute('aria-pressed', String(hum.toggle())));
$('#speeds').addEventListener('change', (e) => (speed = Number(e.target.value)));
$('#levers').addEventListener('input', (e) => {
    const input = e.target;
    setLever(grid, input.id.replace('lever-', ''), Number(input.value));
    render();
});
$('#districts').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b)
        toggleDistrict(grid, Number(b.dataset.i));
    render();
});
addEventListener('keydown', (e) => {
    if (dialog.open || e.ctrlKey || e.metaKey || e.altKey)
        return;
    const key = e.key.toLowerCase();
    if (key === ' ' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        return playPause();
    }
    for (const id of PLANTS) {
        const way = KEYS[id].indexOf(key);
        if (way >= 0) {
            setLever(grid, id, grid.target[id] + (way === 0 ? 10 : -10));
            return render();
        }
    }
    if (/^[1-8]$/.test(key)) {
        toggleDistrict(grid, Number(key) - 1);
        render();
    }
});
document.addEventListener('visibilitychange', () => {
    if (document.hidden && running)
        playPause();
});
/* ---------- The loop ---------- */
let last = 0;
let owed = 0;
let chartAt = 0;
function frame(now) {
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (running) {
        owed += (seconds * speed * 60) / SECONDS_PER_HOUR;
        while (owed >= 0.1 && grid.phase === 'running') {
            step(grid, 0.1);
            owed -= 0.1;
        }
        const tail = past[past.length - 1];
        if (!tail || grid.minute - tail.minute >= 5)
            past.push({ minute: grid.minute, need: grid.served, made: generation(grid) - grid.solar - grid.wind });
        news();
        render();
        if (grid.phase !== 'running')
            finish();
    }
    hum.set(grid.frequency, running);
    scene.draw(grid, still.matches ? 0 : seconds);
    if (now - chartAt > 250) {
        chartAt = now;
        drawChart($('#plan'), day, grid, past);
    }
    requestAnimationFrame(frame);
}
render();
openBrief();
requestAnimationFrame(frame);
