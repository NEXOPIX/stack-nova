/**
 * Fallback synthesizer (pure Web Audio, no files). Used only when an audio
 * asset is missing or failed to decode, so the game is never silent.
 */
export class ProceduralSynth {
    constructor(ctx, out, musicOut) {
        this.ctx = ctx;
        this.out = out;
        this.musicOut = musicOut;
        this.padNodes = [];
        this.theme = null;
        const c = ctx;
        this.delay = c.createDelay(1);
        this.delay.delayTime.value = 0.19;
        const fb = c.createGain();
        fb.gain.value = 0.32;
        const dl = c.createBiquadFilter();
        dl.type = 'lowpass';
        dl.frequency.value = 3200;
        this.delay.connect(dl).connect(fb).connect(this.delay);
        const wet = c.createGain();
        wet.gain.value = 0.35;
        this.delay.connect(wet).connect(out);
        const len = c.sampleRate;
        this.noise = c.createBuffer(1, len, c.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++)
            d[i] = Math.random() * 2 - 1;
    }
    note(semi) {
        return (this.theme?.root ?? 261.63) * Math.pow(2, semi / 12);
    }
    /* ------------------------------------------------------------ ambient pad */
    startPad(theme) {
        this.stopPad();
        const c = this.ctx;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 520;
        const g = c.createGain();
        g.gain.value = 0;
        g.gain.setTargetAtTime(0.045, c.currentTime, 2.5);
        lp.connect(g).connect(this.musicOut);
        const lfo = c.createOscillator();
        lfo.frequency.value = 0.05;
        const amt = c.createGain();
        amt.gain.value = 260;
        lfo.connect(amt).connect(lp.frequency);
        lfo.start();
        this.padNodes.push(lfo, amt, lp, g);
        theme.pad.forEach((semi, i) => {
            for (const det of [-6, 6]) {
                const o = c.createOscillator();
                o.type = i === 0 ? 'sine' : 'sawtooth';
                o.frequency.value = (theme.root / 2) * Math.pow(2, semi / 12);
                o.detune.value = det + i * 1.5;
                const og = c.createGain();
                og.gain.value = i === 0 ? 0.9 : 0.22;
                o.connect(og).connect(lp);
                o.start();
                this.padNodes.push(o, og);
            }
        });
    }
    stopPad() {
        for (const n of this.padNodes) {
            try {
                n.stop?.();
            }
            catch { /* already stopped */ }
            n.disconnect();
        }
        this.padNodes = [];
    }
    /* ------------------------------------------------------------ primitives */
    env(g, t, peak, attack, decay) {
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    }
    noiseHit(t, freq, q, peak, decay, type = 'bandpass') {
        const c = this.ctx;
        const s = c.createBufferSource();
        s.buffer = this.noise;
        s.playbackRate.value = 0.8 + Math.random() * 0.4;
        const f = c.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        const g = c.createGain();
        this.env(g, t, peak, 0.002, decay);
        s.connect(f).connect(g).connect(this.out);
        s.start(t, Math.random() * 0.5);
        s.stop(t + decay + 0.05);
    }
    tone(t, freq, type, peak, attack, decay, toDelay = false, glideTo) {
        const c = this.ctx;
        const o = c.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (glideTo)
            o.frequency.exponentialRampToValueAtTime(glideTo, t + attack + decay);
        const g = c.createGain();
        this.env(g, t, peak, attack, decay);
        o.connect(g).connect(this.out);
        if (toDelay)
            g.connect(this.delay);
        o.start(t);
        o.stop(t + attack + decay + 0.05);
    }
    /* ------------------------------------------------------------ sounds */
    place(height) {
        const t = this.ctx.currentTime;
        const v = Math.floor(Math.random() * 4);
        const base = [150, 170, 135, 190][v] * (1 + Math.min(height, 60) * 0.004);
        this.tone(t, base * 1.6, 'sine', 0.5, 0.002, 0.16, false, base);
        this.noiseHit(t, 2200 + v * 400, 1.2, 0.18, 0.05);
    }
    slice() {
        const t = this.ctx.currentTime;
        this.noiseHit(t + 0.01, 1300, 0.9, 0.35, 0.12);
        this.noiseHit(t + 0.05, 500, 0.7, 0.2, 0.18, 'lowpass');
    }
    perfect(combo) {
        const t = this.ctx.currentTime;
        const sc = this.theme?.scale ?? [0, 2, 4, 7, 9, 12];
        const f = this.note(sc[Math.min(combo - 1, sc.length - 1)] + 12);
        this.tone(t, f, 'sine', 0.38, 0.003, 0.9, true);
        this.tone(t, f * 2, 'sine', 0.1, 0.002, 0.5, true);
        this.tone(t, 120, 'sine', 0.35, 0.002, 0.12, false, 70);
    }
    arp(semis, gap) {
        const t = this.ctx.currentTime;
        semis.forEach((s, i) => this.tone(t + i * gap, this.note(s + 12), 'sine', 0.16, 0.004, 0.8, true));
    }
    miss() {
        const t = this.ctx.currentTime;
        this.tone(t, 330, 'sawtooth', 0.12, 0.01, 0.7, false, 70);
        this.noiseHit(t, 300, 0.6, 0.4, 0.5, 'lowpass');
        this.tone(t + 0.1, 62, 'sine', 0.4, 0.01, 0.6);
    }
    thud(strength) {
        const t = this.ctx.currentTime;
        this.tone(t, 90, 'sine', 0.3 * strength + 0.05, 0.003, 0.25, false, 50);
    }
    click() {
        this.tone(this.ctx.currentTime, 880, 'sine', 0.1, 0.002, 0.08);
    }
    sweep(from, to) {
        this.tone(this.ctx.currentTime, from, 'sine', 0.14, 0.01, 0.5, true, to);
    }
}
