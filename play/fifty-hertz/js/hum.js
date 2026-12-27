/** An optional hum whose pitch leans with the frequency, so you can hear trouble before you see it. */
export class Hum {
    audio = null;
    tones = [];
    gain = null;
    on = false;
    toggle() {
        if (!this.audio) {
            this.audio = new AudioContext();
            this.gain = this.audio.createGain();
            this.gain.gain.value = 0;
            this.gain.connect(this.audio.destination);
            for (const type of ['triangle', 'sine']) {
                const o = this.audio.createOscillator();
                o.type = type;
                o.connect(this.gain);
                o.start();
                this.tones.push(o);
            }
        }
        this.on = !this.on;
        void this.audio.resume();
        return this.on;
    }
    set(frequency, playing) {
        if (!this.audio || !this.gain)
            return;
        const now = this.audio.currentTime;
        const base = 100 * 2 ** ((frequency - 50) * 0.4);
        this.tones[0]?.frequency.setTargetAtTime(base, now, 0.08);
        this.tones[1]?.frequency.setTargetAtTime(base * 2, now, 0.08);
        const off = Math.min(1, Math.abs(frequency - 50));
        this.gain.gain.setTargetAtTime(this.on && playing ? 0.05 + off * 0.08 : 0, now, 0.1);
    }
}
