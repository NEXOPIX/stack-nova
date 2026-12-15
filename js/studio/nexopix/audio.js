/**
 * NEXOPIX intro: the two original tracks (music, effects), started together on the audio clock.
 *
 * Files are fetched as soon as the intro is created (no gesture needed); they are decoded once an AudioContext
 * exists (it can only be started by a gesture on mobile). Each track has its own volume, so a game can map them
 * to its "music" and "effects" settings. Any failure leaves the intro silent: it never blocks it.
 */
export class IntroAudio {
    /** time of the first sound of the effects track (from intro.json): detects a decoder delay */
    constructor(urls, firstSound = 0) {
        this.firstSound = firstSound;
        this.ctx = null;
        this.out = null;
        this.sources = [];
        /** audio-clock time of the start of the intro */
        this.t0 = 0;
        this.files = Promise.all(urls.map((u) => fetch(u, { priority: 'low' }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)));
    }
    decode(ctx, data) {
        return new Promise((res) => {
            try {
                const p = ctx.decodeAudioData(data.slice(0), (b) => res(b), () => res(null));
                if (p && typeof p.then === 'function')
                    p.then(res, () => res(null));
            }
            catch {
                res(null);
            }
        });
    }
    /**
     * Decodes the tracks (at most `timeoutMs`) and schedules them `lead` seconds from now.
     * Returns false when the intro has to stay silent.
     */
    async start(ctx, volumes, timeoutMs = 1000, lead = 0.08) {
        if (!ctx || (volumes.music <= 0 && volumes.sfx <= 0))
            return false;
        this.ctx = ctx;
        const timeout = new Promise((r) => setTimeout(() => r(null), timeoutMs));
        // on iOS the context runs only from the RELEASE of the touch that started the intro: wait for it (same budget)
        const running = waitRunning(ctx, timeoutMs);
        const decoded = await Promise.race([
            this.files.then((f) => Promise.all(f.map((d) => (d ? this.decode(ctx, d) : Promise.resolve(null))))),
            timeout,
        ]);
        if (!decoded || !(await running))
            return false;
        this.out = ctx.createGain();
        this.out.connect(ctx.destination);
        this.t0 = ctx.currentTime + lead;
        // some decoders add silence at the start of an MP3: measured on the effects track, skipped in both tracks
        let skip = 0;
        const fx = decoded[1];
        if (fx && this.firstSound > 0) {
            const d = fx.getChannelData(0), lim = Math.min(d.length, Math.floor((this.firstSound + 0.15) * fx.sampleRate));
            for (let i = 0; i < lim; i++)
                if (Math.abs(d[i]) > 0.01) {
                    const delta = i / fx.sampleRate - this.firstSound;
                    if (delta > 0.003 && delta < 0.12)
                        skip = delta;
                    break;
                }
        }
        const vol = [volumes.music, volumes.sfx];
        decoded.forEach((b, i) => {
            if (!b || vol[i] <= 0)
                return;
            const g = ctx.createGain();
            g.gain.value = vol[i];
            g.connect(this.out);
            const s = ctx.createBufferSource();
            s.buffer = b;
            s.connect(g);
            s.start(this.t0, skip);
            this.sources.push(s);
        });
        return this.sources.length > 0;
    }
    /** seconds since the start of the intro on the audio clock (output latency compensated) */
    now() {
        const c = this.ctx;
        const lat = c.outputLatency ?? c.baseLatency ?? 0;
        return c.currentTime - this.t0 - (Number.isFinite(lat) ? lat : 0);
    }
    fadeOut(seconds) {
        if (!this.ctx || !this.out)
            return;
        const t = this.ctx.currentTime;
        this.out.gain.cancelScheduledValues(t);
        this.out.gain.setValueAtTime(this.out.gain.value, t);
        this.out.gain.linearRampToValueAtTime(0, t + seconds);
        setTimeout(() => this.stop(), seconds * 1000 + 50);
    }
    stop() {
        for (const s of this.sources) {
            try {
                s.stop();
            }
            catch { /* already stopped */ }
            s.disconnect();
        }
        this.sources = [];
        this.out?.disconnect();
        this.out = null;
    }
}
/** true as soon as the context runs (already, or within `ms`); false if it is still suspended after that */
function waitRunning(ctx, ms) {
    if (ctx.state === 'running')
        return Promise.resolve(true);
    return new Promise((resolve) => {
        const done = (v) => { clearTimeout(timer); ctx.removeEventListener('statechange', on); resolve(v); };
        const on = () => { if (ctx.state === 'running')
            done(true); };
        const timer = setTimeout(() => done(ctx.state === 'running'), ms);
        ctx.addEventListener('statechange', on);
    });
}
