/** The planning strip: what the forecast says you must cover, and what your plants have really given so far. */
import { conditions, DAY_MINUTES } from "./days.js";
import { START_MINUTE } from "./grid.js";
const TOP = 1050;
export function drawChart(canvas, day, grid, past) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h)
        return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const left = 4;
    const base = h - 20;
    const x = (m) => left + ((m - START_MINUTE) / (DAY_MINUTES - START_MINUTE)) * (w - left - 8);
    const y = (mw) => base - (mw / TOP) * (base - 8);
    const need = (m) => {
        const c = conditions(day, m, true);
        return c.demand - c.solar - c.wind;
    };
    ctx.font = '500 13px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.fillStyle = '#123c42';
    ctx.strokeStyle = 'rgb(18 60 66 / .16)';
    ctx.lineWidth = 1;
    for (const hour of [6, 9, 12, 15, 18, 21]) {
        ctx.beginPath();
        ctx.moveTo(x(hour * 60), 4);
        ctx.lineTo(x(hour * 60), base);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillText(`${hour}:00`, x(hour * 60), h - 5);
    }
    // Forecast need as a solid field.
    ctx.beginPath();
    ctx.moveTo(x(START_MINUTE), base);
    for (let m = START_MINUTE; m <= DAY_MINUTES; m += 10)
        ctx.lineTo(x(m), y(need(m)));
    ctx.lineTo(x(DAY_MINUTES), base);
    ctx.closePath();
    ctx.fillStyle = '#9fcfcb';
    ctx.fill();
    // What was really made.
    if (past.length > 1) {
        ctx.beginPath();
        for (const p of past)
            ctx.lineTo(x(p.minute), y(p.made));
        ctx.strokeStyle = '#c93218';
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }
    const nx = x(grid.minute);
    ctx.fillStyle = '#123c42';
    ctx.fillRect(nx - 1, 4, 2, base - 4);
    ctx.beginPath();
    ctx.moveTo(nx - 6, 2);
    ctx.lineTo(nx + 6, 2);
    ctx.lineTo(nx, 10);
    ctx.fill();
}
