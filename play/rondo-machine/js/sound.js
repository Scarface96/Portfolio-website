/** The five instruments, made from oscillators and noise. No samples to load. */
import { MOODS } from "./pattern.js";
/** The tune each melodic ring walks through, as places in the mood's scale. */
const TUNE = {
    marimba: [0, 2, 4, 3, 5, 4, 1, 2, 6, 4, 3, 1],
    bass: [0, 0, 3, 2, 0, 4],
};
export function noteFor(voice, order, turn, mood) {
    const scale = MOODS[mood].scale;
    const tune = TUNE[voice] ?? [0];
    // Every second turn starts further along the tune, so short rings don't repeat themselves.
    const place = tune[(order + (turn % 2) * 3) % tune.length];
    const octave = Math.floor(place / scale.length);
    const root = voice === 'bass' ? 55 : 220;
    return root * 2 ** ((scale[place % scale.length] + 12 * octave) / 12);
}
export class Band {
    audio = new AudioContext();
    out;
    echo;
    noise;
    constructor() {
        const a = this.audio;
        this.out = a.createGain();
        this.out.gain.value = 0.8;
        const squeeze = a.createDynamicsCompressor();
        this.out.connect(squeeze).connect(a.destination);
        this.echo = a.createGain();
        this.echo.gain.value = 0.3;
        const delay = a.createDelay(1);
        delay.delayTime.value = 0.27;
        const back = a.createGain();
        back.gain.value = 0.35;
        const soft = a.createBiquadFilter();
        soft.frequency.value = 2200;
        this.echo.connect(delay).connect(soft).connect(this.out);
        soft.connect(back).connect(delay);
        this.noise = a.createBuffer(1, a.sampleRate * 0.25, a.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++)
            data[i] = Math.random() * 2 - 1;
    }
    setVolume(v) {
        this.out.gain.setTargetAtTime(v, this.audio.currentTime, 0.02);
    }
    play(voice, frequency, time, accent) {
        const loud = accent ? 1 : 0.72;
        switch (voice) {
            case 'kick':
                this.tone('sine', 130, 44, 0.09, time, 0.38, 0.95 * loud);
                this.tone('triangle', 320, 90, 0.02, time, 0.03, 0.3 * loud);
                break;
            case 'bass':
                this.tone('triangle', frequency, frequency, 0, time, 0.42, 0.55 * loud);
                this.tone('sine', frequency * 2, frequency * 2, 0, time, 0.18, 0.16 * loud);
                break;
            case 'block':
                this.tone('triangle', 910, 860, 0.03, time, 0.07, 0.42 * loud, true);
                this.tone('sine', 1370, 1330, 0.03, time, 0.04, 0.2 * loud);
                break;
            case 'marimba':
                this.tone('sine', frequency, frequency, 0, time, 0.5, 0.42 * loud, true);
                this.tone('sine', frequency * 4, frequency * 4, 0, time, 0.09, 0.12 * loud);
                this.tone('sine', frequency * 9.2, frequency * 9.2, 0, time, 0.03, 0.05 * loud);
                break;
            case 'shaker':
                this.hiss(time, 0.055, 0.2 * loud);
        }
    }
    tone(type, from, to, slide, time, length, level, echo = false) {
        const o = this.audio.createOscillator();
        const g = this.audio.createGain();
        o.type = type;
        o.frequency.setValueAtTime(from, time);
        if (slide)
            o.frequency.exponentialRampToValueAtTime(to, time + slide);
        this.shape(g, time, length, level);
        o.connect(g).connect(this.out);
        if (echo)
            g.connect(this.echo);
        o.start(time);
        o.stop(time + length + 0.05);
    }
    hiss(time, length, level) {
        const s = this.audio.createBufferSource();
        s.buffer = this.noise;
        const f = this.audio.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 7200;
        f.Q.value = 0.9;
        const g = this.audio.createGain();
        this.shape(g, time, length, level);
        s.connect(f).connect(g).connect(this.out);
        s.start(time, Math.random() * 0.1, length + 0.05);
    }
    shape(g, time, length, level) {
        g.gain.setValueAtTime(0.0001, time);
        g.gain.exponentialRampToValueAtTime(level, time + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, time + length);
    }
}
