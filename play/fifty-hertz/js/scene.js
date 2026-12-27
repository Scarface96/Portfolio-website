/** Draws the city: sky by the hour, the plants on the hills, and eight districts that light up or go dark. */
import { DAY_MINUTES } from "./days.js";
import { BATTERY_MWH, DISTRICTS, SPECS } from "./grid.js";
import { rng } from "./rng.js";
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t);
const css = (c, alpha = 1) => `rgb(${c.map(Math.round).join(' ')} / ${alpha})`;
/** Sky colours through the day: hour, top, bottom, how dark the land is. */
const SKY = [
    [0, hex('#17193f'), hex('#3d3a78'), 1],
    [4.8, hex('#1f2150'), hex('#6a4c86'), 1],
    [6.2, hex('#5d6fb5'), hex('#ffb08a'), 0.55],
    [8, hex('#4fa8dc'), hex('#fde3b8'), 0.12],
    [12, hex('#3f9fdc'), hex('#c9ecf5'), 0],
    [16, hex('#4c9fd4'), hex('#fbe2b4'), 0.05],
    [18.2, hex('#5a4f9c'), hex('#ff8a5c'), 0.45],
    [19.6, hex('#262659'), hex('#a5507c'), 0.85],
    [21, hex('#17193f'), hex('#3d3a78'), 1],
    [24, hex('#17193f'), hex('#3d3a78'), 1],
];
function sky(hour) {
    let i = SKY.findIndex((s) => s[0] > hour);
    if (i <= 0)
        i = SKY.length - 1;
    const a = SKY[i - 1];
    const b = SKY[i];
    const t = (hour - a[0]) / (b[0] - a[0]);
    return { top: mix(a[1], b[1], t), low: mix(a[2], b[2], t), dark: a[3] + (b[3] - a[3]) * t };
}
const HEIGHT = 420;
const GROUND = 366;
export class Scene {
    ctx;
    canvas;
    spin = 0;
    drift = 0;
    glow = DISTRICTS.map(() => 1);
    stars;
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        const r = rng(5);
        this.stars = Array.from({ length: 90 }, () => [r(), r() * 0.55, 0.6 + r() * 1.3]);
    }
    /** `seconds` is the real time since the last frame; 0 draws a still. */
    draw(grid, seconds) {
        const { canvas, ctx } = this;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h)
            return;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        }
        const k = (h / HEIGHT) * dpr;
        const W = (w * dpr) / k;
        ctx.setTransform(k, 0, 0, k, 0, 0);
        const hour = (grid.minute % DAY_MINUTES) / 60;
        const s = sky(grid.minute >= DAY_MINUTES ? 0 : hour);
        this.spin += seconds * (0.2 + grid.wind / 60);
        this.drift += seconds * (3 + grid.wind / 20);
        const g = ctx.createLinearGradient(0, 0, 0, GROUND);
        g.addColorStop(0, css(s.top));
        g.addColorStop(1, css(s.low));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, HEIGHT);
        if (s.dark > 0.5) {
            ctx.fillStyle = css([255, 250, 230], (s.dark - 0.5) * 1.6);
            for (const [x, y, r] of this.stars)
                ctx.fillRect(x * W, y * GROUND, r, r);
        }
        this.sunAndMoon(W, hour, s.dark);
        this.clouds(W, grid, s);
        const land = (day, night) => css(mix(hex(day), hex(night), s.dark));
        this.hills(W, grid, s.low, s.dark, land);
        // Ground and the eight districts standing on it.
        ctx.fillStyle = land('#5f8f74', '#1a2a3e');
        ctx.fillRect(0, GROUND - 2, W, HEIGHT - GROUND + 2);
        const slot = W / DISTRICTS.length;
        const size = Math.min(1.12, slot / 122);
        DISTRICTS.forEach((_, i) => {
            const goal = grid.connected[i] ? 1 : 0;
            const lit = this.glow[i];
            this.glow[i] = seconds === 0 ? goal : lit + (goal - lit) * Math.min(1, seconds * 5);
            ctx.save();
            ctx.translate(slot * (i + 0.5), GROUND);
            ctx.scale(size, size);
            this.district(i, this.glow[i], s.dark, hour);
            ctx.restore();
        });
        ctx.fillStyle = land('#3f6d5a', '#121d30');
        ctx.fillRect(0, GROUND + 6, W, HEIGHT);
        ctx.fillStyle = css(mix(hex('#f6efdc'), hex('#6d6a8a'), s.dark), 0.8);
        for (let x = 10; x < W; x += 46)
            ctx.fillRect(x, GROUND + 28, 22, 3);
    }
    sunAndMoon(W, hour, dark) {
        const { ctx } = this;
        const t = (hour - 5.6) / 13.2;
        if (t > 0 && t < 1) {
            const x = W * (0.06 + 0.88 * t);
            const y = 300 - Math.sin(Math.PI * t) * 245;
            ctx.fillStyle = 'rgb(255 240 190 / .28)';
            disc(ctx, x, y, 44);
            ctx.fillStyle = '#fff3c4';
            disc(ctx, x, y, 27);
        }
        if (dark > 0.6) {
            const m = ((hour + 6) % 24) / 13;
            const x = W * (0.1 + 0.8 * Math.min(1, m));
            const y = 120 - Math.sin(Math.PI * Math.min(1, m)) * 65;
            ctx.fillStyle = css([246, 239, 220], (dark - 0.6) * 2.5);
            // A crescent: the outer edge of one circle, closed by a flatter curve.
            ctx.beginPath();
            ctx.arc(x, y, 18, -0.9, 2.3);
            ctx.quadraticCurveTo(x + 9, y + 7, x + 18 * Math.cos(-0.9), y + 18 * Math.sin(-0.9));
            ctx.fill();
        }
    }
    clouds(W, grid, s) {
        const { ctx } = this;
        const event = grid.day.events.find((e) => e.solar !== undefined && grid.minute >= e.at - 25 && grid.minute < e.at + e.lasts + 15);
        const n = event ? 9 : 4;
        const body = mix(mix([255, 255, 255], s.low, 0.25), hex('#2c2d5e'), Math.min(0.85, s.dark * 0.8 + (event ? 0.45 : 0)));
        ctx.fillStyle = css(body, event ? 0.92 : 0.75);
        for (let i = 0; i < n; i++) {
            const span = W + 320;
            const x = ((i * 397 + this.drift * (0.7 + (i % 3) * 0.3)) % span) - 160;
            const y = 46 + ((i * 53) % 90);
            const z = 0.7 + ((i * 7) % 5) * 0.14;
            ctx.beginPath();
            ctx.ellipse(x, y, 74 * z, 15 * z, 0, 0, 7);
            ctx.ellipse(x - 22 * z, y - 12 * z, 30 * z, 20 * z, 0, 0, 7);
            ctx.ellipse(x + 18 * z, y - 16 * z, 34 * z, 25 * z, 0, 0, 7);
            ctx.fill();
        }
    }
    hills(W, grid, low, dark, land) {
        const { ctx } = this;
        const far = mix(mix(hex('#7fb3b8'), hex('#2f3568'), dark), low, 0.35);
        ctx.fillStyle = css(far);
        ridge(ctx, W, 236, 34, 0.0052, 1);
        // Wind turbines on the far ridge.
        const pole = css(mix([255, 255, 255], hex('#8f8db8'), dark));
        for (let i = 0; i < 5; i++) {
            const x = W * (0.4 + i * 0.075);
            turbine(ctx, x, ridgeY(x, 236, 34, 0.0052, 1) + 4, 50 + (i % 2) * 12, this.spin + i * 1.3, pole);
        }
        ctx.fillStyle = land('#5fa28e', '#232c55');
        ridge(ctx, W, 282, 26, 0.0071, 3.6);
        // Dam on the left: the water behind it falls as you use it.
        const dx = W * 0.13;
        const level = grid.water / grid.day.water;
        ctx.fillStyle = land('#4c8a7a', '#1d2549');
        poly(ctx, [dx - 100, 310, dx - 66, 212, dx + 66, 212, dx + 104, 310]);
        ctx.fillStyle = land('#37798a', '#1a2447');
        poly(ctx, [dx - 58, 222, dx + 58, 222, dx + 42, 268, dx - 42, 268]);
        ctx.fillStyle = land('#7fd3ea', '#4a6fb0');
        const top = 262 - 38 * level;
        const half = 44 + 12 * level;
        poly(ctx, [dx - half, top, dx + half, top, dx + 42, 268, dx - 42, 268]);
        ctx.fillStyle = land('#efe6cf', '#6f6c93');
        poly(ctx, [dx - 60, 258, dx + 60, 258, dx + 42, 312, dx - 42, 312]);
        ctx.fillStyle = land('#cbbfa1', '#565380');
        poly(ctx, [dx + 8, 258, dx + 60, 258, dx + 42, 312, dx + 8, 312]);
        const jet = (grid.output.hydro / SPECS.hydro.max) * 34;
        ctx.fillStyle = land('#d9f5fb', '#8fb3df');
        if (jet > 1)
            for (const o of [-24, 0, 24])
                poly(ctx, [dx + o - 3, 276, dx + o + 3, 276, dx + o + 5, 278 + jet, dx + o - 5, 278 + jet]);
        // Solar farm on the middle slope.
        const sx = W * 0.35;
        const shine = grid.day.sun ? grid.solar / grid.day.sun : 0;
        for (let r = 0; r < 3; r++)
            for (let c = 0; c < 5; c++) {
                ctx.fillStyle = css(mix(mix(hex('#23407e'), hex('#7cc6f2'), shine), hex('#1a2150'), dark * 0.7));
                const x = sx + c * 25 - r * 7;
                const y = 246 + r * 15;
                poly(ctx, [x, y, x + 20, y, x + 16, y + 11, x - 4, y + 11]);
            }
        // Coal station on the right, with steam that follows its output.
        const cx = W * 0.86;
        const push = grid.output.coal / SPECS.coal.max;
        ctx.fillStyle = css(mix([255, 255, 255], hex('#5a5688'), 0.15 + dark * 0.7), 0.5);
        for (let i = 0; i < 6; i++) {
            const a = (this.drift * 0.02 + i / 6) % 1;
            for (const o of [-40, 14])
                disc(ctx, cx + o + a * 46, 198 - a * 92 * (0.4 + push), (8 + a * 24) * (0.35 + push * 0.8));
        }
        for (const o of [-40, 14]) {
            ctx.fillStyle = land('#e8dcc4', '#625f8a');
            tower(ctx, cx + o, 312, 25);
            ctx.fillStyle = land('#c3b191', '#4a4776');
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx + o + 5, 190, 40, 130);
            ctx.clip();
            tower(ctx, cx + o, 312, 25);
            ctx.restore();
        }
        ctx.fillStyle = land('#b5523b', '#4b2f5a');
        ctx.fillRect(cx + 44, 268, 46, 46);
        ctx.fillStyle = land('#e2452b', '#7a3a58');
        ctx.fillRect(cx + 74, 206, 9, 70);
        ctx.fillStyle = land('#4b8f78', '#1b2548');
        ridge(ctx, W, 324, 10, 0.012, 0.4);
        // Gas turbine hall and battery bank between the market and the hospital.
        const gx = W * 0.475;
        ctx.fillStyle = land('#efe6cf', '#5d5a86');
        ctx.fillRect(gx, 288, 60, 32);
        ctx.fillStyle = land('#cbbfa1', '#474572');
        ctx.fillRect(gx + 42, 288, 18, 32);
        ctx.fillStyle = land('#8d8674', '#3b3a63');
        ctx.fillRect(gx + 10, 262, 8, 28);
        const gas = grid.output.gas / SPECS.gas.max;
        if (gas > 0.02) {
            ctx.fillStyle = 'rgb(255 170 70 / .9)';
            ctx.beginPath();
            ctx.ellipse(gx + 14, 260 - gas * 9, 4 + gas * 3, 5 + gas * 12, 0, 0, 7);
            ctx.fill();
        }
        const cells = Math.round((grid.charge / BATTERY_MWH) * 5);
        for (let i = 0; i < 5; i++) {
            ctx.fillStyle = i < cells ? land('#ffd76a', '#ffcf5e') : land('#7d9b93', '#34375f');
            ctx.fillRect(W * 0.735 + i * 10, 300, 7, 20);
        }
    }
    district(i, lit, dark, hour) {
        const { ctx } = this;
        const r = rng(100 + i);
        /** Building colour: warm by day, dim at night, slate when the power is off. */
        const paint = (c) => css(mix(mix(hex(c), hex('#241f4d'), dark * 0.62), mix(hex('#6b7480'), hex('#15172f'), dark), 1 - lit));
        const evening = hour > 16.5 || hour < 7.5;
        const awake = hour < 5 || hour > 23 ? 0.35 : evening ? 0.82 : 0.3;
        const block = (x, w, h, c, windows = true) => {
            ctx.fillStyle = paint(c);
            ctx.fillRect(x, -h, w, h);
            ctx.fillStyle = 'rgb(20 16 50 / .2)';
            ctx.fillRect(x + w * 0.68, -h, w * 0.32, h);
            ctx.fillStyle = `rgb(255 255 255 / ${0.28 * (1 - dark)})`;
            ctx.fillRect(x, -h, 2, h);
            if (!windows)
                return;
            const cols = Math.max(1, Math.floor((w - 5) / 9));
            const gap = (w - cols * 5) / (cols + 1);
            for (let y = -h + 7; y < -9; y += 11)
                for (let c2 = 0; c2 < cols; c2++) {
                    const on = r() < awake && lit > 0.5;
                    ctx.fillStyle = on ? css(mix(hex('#fff6d8'), hex('#ffd36b'), dark), 0.55 + 0.45 * dark) : `rgb(24 26 66 / ${0.35 + 0.25 * dark})`;
                    ctx.fillRect(x + gap + c2 * (5 + gap), y, 5, 6);
                }
        };
        const roof = (x, w, h, rise, c) => {
            ctx.fillStyle = paint(c);
            poly(ctx, [x - 2, -h, x + w / 2, -h - rise, x + w + 2, -h]);
            ctx.fillStyle = 'rgb(20 16 50 / .2)';
            poly(ctx, [x + w / 2, -h - rise, x + w + 2, -h, x + w / 2, -h]);
        };
        const tree = (x, z) => {
            ctx.fillStyle = css(mix(hex('#3f7d5f'), hex('#142038'), dark));
            disc(ctx, x, -15 * z, 10 * z);
            ctx.fillRect(x - 1.5, -10 * z, 3, 10 * z);
        };
        switch (i) {
            case 0: // Harbour: sheds, a gantry crane and containers.
                block(-54, 40, 30, '#d9694a', false);
                roof(-54, 40, 30, 10, '#a94a36');
                block(20, 30, 62, '#f0c987');
                ctx.strokeStyle = paint('#e2452b');
                ctx.lineWidth = 4;
                line(ctx, [-10, 0, -10, -92, 14, 0]);
                line(ctx, [-34, -84, 44, -84]);
                ctx.lineWidth = 1.5;
                line(ctx, [-10, -104, -34, -84]);
                line(ctx, [-10, -104, 44, -84]);
                line(ctx, [32, -84, 32, -70]);
                ['#2f8f9b', '#f2b134', '#e2452b'].forEach((c, n) => {
                    ctx.fillStyle = paint(c);
                    ctx.fillRect(-12 + (n % 2) * 6, -10 - n * 10, 26, 9);
                });
                break;
            case 1: // Mills: saw-tooth roofs and a brick chimney.
                block(-54, 78, 34, '#c9694b');
                for (let n = 0; n < 3; n++) {
                    ctx.fillStyle = paint('#8f3f35');
                    poly(ctx, [-54 + n * 26, -34, -54 + n * 26, -54, -28 + n * 26, -34]);
                    ctx.fillStyle = paint('#f6d9a4');
                    poly(ctx, [-54 + n * 26, -37, -54 + n * 26, -50, -49 + n * 26, -46, -49 + n * 26, -37]);
                }
                block(32, 13, 104, '#b0523f', false);
                ctx.fillStyle = paint('#f6efdc');
                ctx.fillRect(32, -98, 13, 6);
                break;
            case 2: // Old town: narrow gables and a clock tower.
                ['#f0b35f', '#e88b6d', '#f4dfb6', '#7db7b0'].forEach((c, n) => {
                    const h = 40 + ((n * 13) % 22);
                    block(-52 + n * 20, 19, h, c);
                    roof(-52 + n * 20, 19, h, 14, '#9c4338');
                });
                block(30, 18, 84, '#efe0c0', false);
                roof(30, 18, 84, 26, '#37708a');
                ctx.fillStyle = lit > 0.5 ? '#fff6d8' : '#555b70';
                disc(ctx, 39, -70, 6);
                break;
            case 3: // Market: arcades under striped awnings.
                block(-50, 34, 70, '#8fc3c0');
                block(12, 40, 54, '#f3c55e');
                for (let n = 0; n < 11; n++) {
                    ctx.fillStyle = paint(n % 2 ? '#f6efdc' : '#e2452b');
                    poly(ctx, [-52 + n * 9.6, -22, -42.4 + n * 9.6, -22, -41 + n * 9.6, -12, -53 + n * 9.6, -12]);
                }
                break;
            case 4: // Hospital: a tall white block with an H.
                block(-42, 34, 58, '#dfe9e6');
                block(-8, 46, 96, '#f7f4ea');
                ctx.fillStyle = lit > 0.5 ? '#1f8a86' : '#4d5668';
                ctx.fillRect(1, -118, 28, 24);
                ctx.fillStyle = '#fff';
                ctx.fillRect(8, -113, 4, 14);
                ctx.fillRect(18, -113, 4, 14);
                ctx.fillRect(10, -108, 10, 4);
                break;
            case 5: // Stadium: a bowl between four floodlights.
                for (const x of [-52, 48]) {
                    ctx.fillStyle = paint('#d8d3c4');
                    ctx.fillRect(x, -88, 3, 88);
                    ctx.fillStyle = lit > 0.5 && dark > 0.3 ? '#fff8dc' : paint('#eee7d5');
                    ctx.fillRect(x - 6, -96, 15, 10);
                    if (lit > 0.5 && dark > 0.4) {
                        ctx.fillStyle = 'rgb(255 248 214 / .16)';
                        poly(ctx, x < 0 ? [x, -92, 34, -34, -20, -34] : [x, -92, 20, -34, -34, -34]);
                    }
                }
                ctx.fillStyle = paint('#f1ede0');
                poly(ctx, [-50, -34, 50, -34, 38, 0, -38, 0]);
                ctx.fillStyle = paint('#c7bfa8');
                for (let n = -3; n <= 3; n++)
                    poly(ctx, [n * 14 - 2, -30, n * 14 + 3, -30, n * 11 + 2, 0, n * 11 - 2, 0]);
                ctx.fillStyle = paint('#e2452b');
                ctx.beginPath();
                ctx.ellipse(0, -34, 50, 8, 0, 0, 7);
                ctx.fill();
                ctx.fillStyle = paint('#58a86f');
                ctx.beginPath();
                ctx.ellipse(0, -34, 40, 5, 0, 0, 7);
                ctx.fill();
                break;
            case 6: // Hillside: stacked, bright flat-roofed houses.
                ctx.fillStyle = css(mix(hex('#5b9a7d'), hex('#1b2944'), dark));
                ctx.beginPath();
                ctx.moveTo(-60, 0);
                ctx.quadraticCurveTo(0, -120, 60, 0);
                ctx.fill();
                ctx.translate(0, -34);
                block(-26, 24, 24, '#f59a7c');
                block(2, 26, 22, '#f7d774');
                ctx.translate(0, 18);
                block(-40, 26, 24, '#7cc0c4');
                block(-12, 24, 26, '#f6efdc');
                block(16, 24, 22, '#ea6f52');
                ctx.translate(0, 16);
                block(-52, 26, 22, '#f2b46a');
                block(-24, 24, 24, '#e88fa0');
                block(4, 24, 22, '#9fd0b5');
                block(30, 24, 24, '#f0dcae');
                break;
            default: // Suburbs: small houses and trees.
                tree(-50, 1.5);
                block(-40, 28, 24, '#f6e3bd');
                roof(-40, 28, 24, 15, '#c9563f');
                tree(-4, 1.1);
                block(6, 26, 26, '#a9d2cf');
                roof(6, 26, 26, 14, '#3d6f86');
                tree(42, 1.7);
                block(36, 22, 20, '#f3b88f');
                roof(36, 22, 20, 12, '#8d4640');
        }
    }
}
function disc(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    ctx.fill();
}
function poly(ctx, p) {
    ctx.beginPath();
    for (let i = 0; i < p.length; i += 2)
        ctx.lineTo(p[i], p[i + 1]);
    ctx.closePath();
    ctx.fill();
}
function line(ctx, p) {
    ctx.beginPath();
    for (let i = 0; i < p.length; i += 2)
        ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
}
const ridgeY = (x, base, amp, f, p) => base + Math.sin(x * f + p) * amp + Math.sin(x * f * 2.7 + p * 2) * amp * 0.35;
function ridge(ctx, W, base, amp, f, p) {
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);
    for (let x = 0; x <= W + 12; x += 12)
        ctx.lineTo(x, ridgeY(x, base, amp, f, p));
    ctx.lineTo(W + 12, HEIGHT);
    ctx.fill();
}
function turbine(ctx, x, y, h, angle, colour) {
    ctx.fillStyle = colour;
    poly(ctx, [x - 2, y, x - 1, y - h, x + 1, y - h, x + 2, y]);
    for (let b = 0; b < 3; b++) {
        const a = angle + (b * Math.PI * 2) / 3;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        poly(ctx, [x - s * 2, y - h + c * 2, x + c * h * 0.52, y - h + s * h * 0.52, x + s * 1.2, y - h - c * 1.2]);
    }
}
function tower(ctx, x, base, half) {
    ctx.beginPath();
    ctx.moveTo(x - half, base);
    ctx.quadraticCurveTo(x - half * 0.55, base - 70, x - half * 0.72, base - 112);
    ctx.lineTo(x + half * 0.72, base - 112);
    ctx.quadraticCurveTo(x + half * 0.55, base - 70, x + half, base);
    ctx.fill();
}
