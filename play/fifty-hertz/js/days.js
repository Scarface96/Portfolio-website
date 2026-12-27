/** The three days you can run, and the shape of demand, sun and wind through each of them. */
export const DAY_MINUTES = 24 * 60;
export const DAYS = [
    {
        id: 'spring',
        name: 'Clear spring day',
        blurb: 'Plenty of sun, one known rush. A good first shift.',
        seed: 11,
        demand: 0.94,
        evening: 0,
        sun: 260,
        wind: 90,
        water: 1500,
        events: [
            { at: 15 * 60 + 45, lasts: 35, title: 'Half-time kettles', note: 'The derby reaches half-time and the whole city puts the kettle on.', demand: 75, forecast: true },
        ],
    },
    {
        id: 'winter',
        name: 'Cold snap',
        blurb: 'Heaters everywhere, little sun, and a steep evening peak.',
        seed: 23,
        demand: 1.04,
        evening: 90,
        sun: 130,
        wind: 110,
        water: 1500,
        events: [
            { at: 10 * 60 + 20, lasts: 70, title: 'Fog bank', note: 'Fog rolls over the solar farm.', solar: 0.25, forecast: true },
            { at: 17 * 60 + 10, lasts: 100, title: 'Coal unit trips', note: 'A boiler tube leaks and one coal unit drops off.', coalLoss: 170, forecast: false },
        ],
    },
    {
        id: 'storm',
        name: 'Storm season',
        blurb: 'Fast clouds, a gale, and trouble you can’t plan for.',
        seed: 37,
        demand: 0.98,
        evening: 40,
        sun: 230,
        wind: 170,
        water: 1650,
        events: [
            { at: 8 * 60 + 30, lasts: 45, title: 'Gale warning', note: 'Gusts are too strong, so the turbines feather their blades.', wind: 0.1, forecast: false },
            { at: 12 * 60 + 40, lasts: 80, title: 'Thunderhead', note: 'A storm cell sits over the solar farm.', solar: 0.12, forecast: false },
            { at: 16 * 60 + 30, lasts: 60, title: 'Coal unit trips', note: 'Lightning takes a coal unit off the grid.', coalLoss: 150, forecast: false },
            { at: 20 * 60 + 15, lasts: 40, title: 'Festival lights', note: 'The night market switches on its stage.', demand: 80, forecast: true },
        ],
    },
];
const bump = (t, centre, width) => Math.exp(-(((t - centre) / width) ** 2));
/** Demand in MW before events, from a smooth two-peak curve. */
export function baseDemand(day, minute) {
    const h = minute / 60;
    const night = 470;
    const daytime = 190 / (1 + Math.exp(-(h - 6.2) * 1.6)) / (1 + Math.exp((h - 22) * 1.3));
    const morning = 130 * bump(h, 7.6, 1.5);
    const evening = (270 + day.evening) * bump(h, 19, 2.1);
    return (night + daytime + morning + evening) * day.demand;
}
/** Solar output in MW before events. */
export function baseSolar(day, minute) {
    const h = minute / 60;
    if (h <= 6 || h >= 18.5)
        return 0;
    return day.sun * Math.sin((Math.PI * (h - 6)) / 12.5) ** 1.3;
}
/** Wind output in MW before events: slow waves whose phases come from the day's seed. */
export function baseWind(day, minute) {
    const h = minute / 60;
    const s = day.seed;
    const wave = Math.sin(h * 0.55 + s) * 0.34 + Math.sin(h * 1.7 + s * 2.3) * 0.16 + Math.sin(h * 4.1 + s * 0.7) * 0.07;
    return Math.max(4, day.wind * (1 + wave));
}
export function activeEvents(day, minute) {
    return day.events.filter((e) => minute >= e.at && minute < e.at + e.lasts);
}
/** 0 to 1 as an event fades in and out, so nothing changes in a single step. */
export function eventStrength(e, minute) {
    const fade = 6;
    const into = (minute - e.at) / fade;
    const left = (e.at + e.lasts - minute) / fade;
    return Math.max(0, Math.min(1, into, left));
}
const blend = (factor, strength) => 1 - (1 - (factor ?? 1)) * strength;
/** What the day asks of the grid at a given minute. With `forecastOnly`, surprises are left out. */
export function conditions(day, minute, forecastOnly = false) {
    let demand = baseDemand(day, minute);
    let solar = baseSolar(day, minute);
    let wind = baseWind(day, minute);
    let coalLoss = 0;
    for (const e of activeEvents(day, minute)) {
        if (forecastOnly && !e.forecast)
            continue;
        const s = eventStrength(e, minute);
        demand += (e.demand ?? 0) * s;
        solar *= blend(e.solar, s);
        wind *= blend(e.wind, s);
        // A trip is sudden: capacity goes at once and comes back at the end.
        coalLoss += e.coalLoss ?? 0;
    }
    return { demand, solar, wind, coalLoss };
}
