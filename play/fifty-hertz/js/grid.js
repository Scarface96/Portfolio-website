/**
 * The grid itself: four plants you steer, a demand you don't, and the frequency
 * that shows whether the two agree. No drawing and no timers in here, so all of
 * it can be tested.
 */
import { conditions, DAY_MINUTES } from "./days.js";
import { rng } from "./rng.js";
export const PLANTS = ['coal', 'hydro', 'gas', 'battery'];
export const SPECS = {
    coal: { name: 'Coal', min: 180, max: 640, ramp: 1.6, cost: 600, carbon: 1 },
    hydro: { name: 'Hydro', min: 0, max: 240, ramp: 24, cost: 150, carbon: 0 },
    gas: { name: 'Gas', min: 0, max: 220, ramp: 9, cost: 3200, carbon: 0.45 },
    battery: { name: 'Battery', min: -120, max: 120, ramp: 60, cost: 100, carbon: 0 },
};
export const BATTERY_MWH = 360;
const BATTERY_EFFICIENCY = 0.9;
const RIVER_MW = 25;
export const DISTRICTS = [
    { name: 'Harbour', share: 0.14 },
    { name: 'Mills', share: 0.18 },
    { name: 'Old town', share: 0.1 },
    { name: 'Market', share: 0.12 },
    { name: 'Hospital', share: 0.08 },
    { name: 'Stadium', share: 0.09 },
    { name: 'Hillside', share: 0.15 },
    { name: 'Suburbs', share: 0.14 },
];
export const NOMINAL = 50;
export const BAND = 0.2;
export const RELAY_AT = 48.8;
export const COLLAPSE_LOW = 47.5;
export const COLLAPSE_HIGH = 52.5;
export const START_MINUTE = 5 * 60;
/** How hard a mismatch pulls on the frequency, and how strongly it settles, per minute. */
const PULL = 0.55;
const SETTLE = 1 / 18;
const RELAY_WAIT = 8;
/** The governor: hydro trims itself by a little, against the frequency, as real turbines do. */
export const GOVERNOR_MW = 40;
const GOVERNOR_GAIN = 180;
export function newGrid(day) {
    const now = conditions(day, START_MINUTE);
    const coal = Math.min(SPECS.coal.max, Math.max(SPECS.coal.min, now.demand - now.wind - now.solar - 60));
    const hydro = Math.max(0, now.demand - now.wind - now.solar - coal);
    return {
        day,
        minute: START_MINUTE,
        frequency: NOMINAL,
        target: { coal, hydro, gas: 0, battery: 0 },
        output: { coal, hydro, gas: 0, battery: 0 },
        governor: 0,
        solar: now.solar,
        wind: now.wind,
        demand: now.demand,
        served: now.demand,
        water: day.water,
        charge: BATTERY_MWH / 2,
        connected: DISTRICTS.map(() => true),
        relayWait: 0,
        coalMax: SPECS.coal.max,
        totals: { asked: 0, unserved: 0, cost: 0, carbon: 0, minutes: 0, minutesInBand: 0 },
        phase: 'running',
        log: [],
        random: rng(day.seed),
        flicker: 0,
    };
}
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export function setLever(grid, plant, mw) {
    const spec = SPECS[plant];
    grid.target[plant] = clamp(mw, spec.min, spec.max);
}
export function toggleDistrict(grid, index) {
    const district = DISTRICTS[index];
    if (!district || grid.phase !== 'running')
        return;
    grid.connected[index] = !grid.connected[index];
    grid.log.push({ minute: grid.minute, text: `${district.name} ${grid.connected[index] ? 'back on' : 'switched off'}` });
}
export const generation = (g) => g.output.coal + g.output.hydro + g.output.gas + g.output.battery + g.governor + g.solar + g.wind;
/** Moves the grid forward by `dt` minutes. Keep `dt` at a minute or less. */
export function step(grid, dt) {
    if (grid.phase !== 'running')
        return;
    const hours = dt / 60;
    grid.minute = Math.min(DAY_MINUTES, grid.minute + dt);
    const now = conditions(grid.day, grid.minute);
    // Demand never sits quite still: a slow random wander of about one percent.
    grid.flicker = clamp(grid.flicker + (grid.random() - 0.5) * 0.004 * Math.sqrt(dt) - grid.flicker * 0.05 * dt, -0.015, 0.015);
    grid.demand = now.demand * (1 + grid.flicker);
    grid.solar = now.solar;
    grid.wind = now.wind;
    const coalMax = SPECS.coal.max - now.coalLoss;
    if (now.coalLoss > 0 && grid.coalMax === SPECS.coal.max) {
        // The unit that trips was carrying its share, so output falls at once.
        grid.output.coal = Math.max(SPECS.coal.min, grid.output.coal * (coalMax / SPECS.coal.max));
    }
    grid.coalMax = coalMax;
    for (const id of PLANTS) {
        const spec = SPECS[id];
        let want = clamp(grid.target[id], spec.min, id === 'coal' ? coalMax : spec.max);
        if (id === 'hydro' && grid.water <= 0)
            want = Math.min(want, RIVER_MW);
        if (id === 'battery') {
            if (grid.charge <= 0)
                want = Math.min(0, want);
            if (grid.charge >= BATTERY_MWH)
                want = Math.max(0, want);
        }
        const reach = spec.ramp * dt;
        grid.output[id] = clamp(want, grid.output[id] - reach, grid.output[id] + reach);
    }
    grid.governor = grid.water > 0 ? clamp((NOMINAL - grid.frequency) * GOVERNOR_GAIN, -GOVERNOR_MW, GOVERNOR_MW) : 0;
    grid.water = clamp(grid.water + (RIVER_MW - grid.output.hydro - grid.governor) * hours, 0, grid.day.water);
    const flow = grid.output.battery;
    grid.charge = clamp(grid.charge - (flow > 0 ? flow : flow * BATTERY_EFFICIENCY) * hours, 0, BATTERY_MWH);
    const share = DISTRICTS.reduce((sum, d, i) => sum + (grid.connected[i] ? d.share : 0), 0);
    grid.served = grid.demand * share;
    const mismatch = (generation(grid) - grid.served) / Math.max(grid.served, 100);
    grid.frequency += (mismatch * PULL - (grid.frequency - NOMINAL) * SETTLE) * dt;
    const t = grid.totals;
    t.asked += grid.demand * hours;
    t.unserved += (grid.demand - grid.served) * hours;
    t.minutes += dt;
    if (Math.abs(grid.frequency - NOMINAL) <= BAND)
        t.minutesInBand += dt;
    for (const id of PLANTS) {
        const mwh = Math.max(0, grid.output[id]) * hours;
        t.cost += mwh * SPECS[id].cost;
        t.carbon += mwh * SPECS[id].carbon;
    }
    // The relay is the last guard: when frequency sags too far it cuts one district by itself.
    grid.relayWait = Math.max(0, grid.relayWait - dt);
    if (grid.frequency < RELAY_AT && grid.relayWait === 0) {
        const order = [1, 0, 5, 7, 6, 3, 2, 4];
        const pick = order.find((i) => grid.connected[i]);
        if (pick !== undefined) {
            grid.connected[pick] = false;
            grid.relayWait = RELAY_WAIT;
            grid.log.push({ minute: grid.minute, text: `Safety relay cut ${DISTRICTS[pick].name}` });
        }
    }
    if (grid.frequency <= COLLAPSE_LOW || grid.frequency >= COLLAPSE_HIGH) {
        grid.phase = 'collapsed';
        grid.connected = grid.connected.map(() => false);
        grid.served = 0;
    }
    else if (grid.minute >= DAY_MINUTES) {
        grid.phase = 'finished';
    }
}
/** Out of 1000: half for a steady 50 Hz, 300 for keeping the lights on, 200 for a cheap, clean mix. */
export function report(grid) {
    const t = grid.totals;
    const inBand = t.minutes ? t.minutesInBand / t.minutes : 0;
    const kept = t.asked ? 1 - t.unserved / t.asked : 1;
    const averageCost = t.asked ? t.cost / t.asked : 0;
    const thrift = clamp((720 - averageCost) / 450, 0, 1);
    let score = 500 * inBand + 300 * clamp((kept - 0.8) / 0.2, 0, 1) + 200 * thrift;
    if (grid.phase === 'collapsed')
        score *= (0.5 * (grid.minute - START_MINUTE)) / (DAY_MINUTES - START_MINUTE);
    score = Math.round(score);
    const grade = grid.phase === 'collapsed' ? 'Blackout' : score >= 880 ? 'Chief controller' : score >= 740 ? 'Steady hands' : score >= 560 ? 'Lights stayed on' : 'Rough shift';
    return { score, grade, inBand, kept, cost: t.cost, carbon: t.carbon };
}
export function clock(minute) {
    const m = Math.floor(minute) % DAY_MINUTES;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
