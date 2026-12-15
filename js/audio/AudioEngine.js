import { ProceduralSynth } from './ProceduralSynth.js';
const STEMS = ['pad', 'bass', 'lead', 'perc'];
const BASE = 'audio/';
const MAX_VOICES = 28;
/** Career victory cues (1★, 2★, 3★): durations used only until the manifest is known */
const VICTORY_FALLBACK_S = [0, 2.8, 3.4, 3.5];
/** notification sounds that wait for the end of a victory cue (their toasts stay visible) */
const HELD_DURING_VICTORY = new Set(['achievement', 'levelup']);
/* ------------------------------------------------------------------ helpers */
function decodeWith(ctx, data) {
    // old Safari only supports the callback form
    return new Promise((res, rej) => {
        const p = ctx.decodeAudioData(data, res, rej);
        if (p && typeof p.then === 'function')
            p.then(res, rej);
    });
}
/**
 * Decodes at the file's own rate/channel count through an OfflineAudioContext
 * (decodeAudioData on the live context would resample everything to 48 kHz
 * stereo: ~2x-4x the memory). Falls back to the live context.
 */
function decode(live, data, def) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (OAC) {
        try {
            const off = new OAC(def.ch, 1, def.sr);
            return decodeWith(off, data.slice(0)).catch(() => decodeWith(live, data));
        }
        catch { /* rate not supported: use the live context */ }
    }
    return decodeWith(live, data);
}
/** A decoded sprite: sound slots inside one buffer. */
class Sprite {
    constructor(def, buffer) {
        this.def = def;
        this.buffer = buffer;
        /** decoder offset (MP3 priming not trimmed by some browsers), measured on the first sound */
        this.offset = 0;
        const d = buffer.getChannelData(0);
        const sr = buffer.sampleRate;
        const lim = Math.min(d.length, Math.floor((def.lead + 0.2) * sr));
        for (let i = 0; i < lim; i++) {
            if (Math.abs(d[i]) > 0.004) {
                const found = i / sr;
                const delta = found - def.lead;
                this.offset = delta > -0.02 && delta < 0.15 ? Math.max(0, delta) : 0;
                break;
            }
        }
    }
    has(k) { return k in this.def.slots; }
}
/** One world's music: 4 synchronized looping stems + 2 ambience beds. */
class WorldSet {
    constructor(id, ctx, musicIn, ambIn) {
        this.id = id;
        this.layers = [];
        this.beds = [];
        /** shared loop clock (context time when the first stem started) */
        this.t0 = 0;
        this.started = false;
        this.out = ctx.createGain();
        this.out.gain.value = 0;
        this.out.connect(musicIn);
        this.ambOut = ctx.createGain();
        this.ambOut.gain.value = 0;
        this.ambOut.connect(ambIn);
    }
    stop(ctx, fade) {
        const t = ctx.currentTime;
        for (const g of [this.out.gain, this.ambOut.gain]) {
            g.cancelScheduledValues(t);
            g.setValueAtTime(g.value, t);
            g.linearRampToValueAtTime(0, t + fade);
        }
        const end = t + fade + 0.05;
        for (const l of this.layers)
            l.src?.stop(end);
        for (const b of this.beds)
            b.src?.stop(end);
        setTimeout(() => { this.out.disconnect(); this.ambOut.disconnect(); }, (fade + 0.3) * 1000);
    }
}
/* ------------------------------------------------------------------ engine */
export class AudioEngine {
    constructor() {
        this.ctx = null;
        this.synth = null;
        this.sound = true;
        this.sfxVol = 0.85;
        this.musicVol = 0.7;
        this.ambVol = 0.6;
        this.theme = null;
        this.bank = '';
        // assets
        this.manifest = null;
        this.manifestP = null;
        this.raw = new Map();
        this.buffers = new Map();
        this.sprites = new Map();
        this.errors = [];
        // music direction
        this.set = null;
        this.mode = 'menu';
        this.height = 0;
        this.comboHold = 0;
        this.comboUntil = 0;
        this.altitude = 0;
        this.padFallback = false;
        // voices & variation
        this.voices = [];
        this.lastVariant = new Map();
        this.lastPlay = new Map();
        this.userSuspended = false;
        /** Career: the « objective reached » sting, faded out when the victory cue starts */
        this.sting = null;
        /** Career: the victory cue being played (one at a time) */
        this.vic = null;
        /** context time until which notification sounds are held back (end of the victory cue) */
        this.holdUntil = 0;
        /** Career city screen ambience (Aubefort): world shown, night 0..1 asked, and the playing loops */
        this.cityAmb = null;
        this.playedCount = 0;
        /**
         * The page's ONE AudioContext (0.24.2): created on demand, shared with the NEXOPIX intro, adopted by the game
         * (its mixing graph built, its music started) only once nothing holds it back (the intro plays).
         */
        this.live = null;
        this.held = false;
        // iOS 16.4+: behave like a game (respect the silent switch, mix with the user's music)
        try {
            const s = navigator.audioSession;
            if (s && 'type' in s)
                s.type = 'ambient';
        }
        catch { /* not supported */ }
        // Sound may only start inside a gesture the browser counts as a user activation. On iOS Safari the START of a
        // touch (touchstart / pointerdown) does NOT count: the release does (touchend, pointerup), and so do a click and
        // a key. Every one of them unlocks (or resumes after an interruption), for the whole life of the page.
        const kick = () => this.unlock();
        for (const t of ['pointerup', 'touchend', 'click', 'mousedown', 'keydown'])
            window.addEventListener(t, kick, { capture: true, passive: true });
        // back to the page: resume an existing context (never create one outside a gesture)
        window.addEventListener('pageshow', () => { if (this.live)
            kick(); });
        window.addEventListener('focus', () => { if (this.live && !document.hidden)
            kick(); });
    }
    /** The shared AudioContext (created now if needed; it may stay suspended until a gesture unlocks it). */
    context() {
        if (this.live && this.live.state !== 'closed')
            return this.live;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC)
            return null;
        try {
            this.live = new AC({ latencyHint: 'interactive' });
        }
        catch {
            return null;
        }
        this.prime(this.live);
        return this.live;
    }
    /** While held (the intro plays), the game's own sounds and music wait; released: they start at once. */
    hold(on) {
        this.held = on;
        if (!on && this.live)
            this.unlock();
    }
    /** a one-sample silent sound started inside a gesture fully unlocks iOS */
    prime(c) {
        try {
            const b = c.createBuffer(1, 1, c.sampleRate);
            const s = c.createBufferSource();
            s.buffer = b;
            s.connect(c.destination);
            s.start(0);
        }
        catch { /* ignore */ }
    }
    /* ============================================================ lifecycle */
    /** Fetch the manifest + the files of a world ahead of time (no gesture required). */
    prefetch(bank) {
        void this.loadManifest().then((m) => {
            if (!m)
                return;
            this.fetchRaw(m.ui.file);
            const w = m.worlds[bank];
            if (!w)
                return;
            if (w.sfx)
                this.fetchRaw(w.sfx.file);
            if (w.music)
                for (const k of STEMS)
                    if (w.music.stems[k])
                        this.fetchRaw(w.music.stems[k].file);
            if (w.ambience)
                for (const f of Object.values(w.ambience.beds))
                    this.fetchRaw(f.file);
        });
    }
    /** Called from every gesture (and when the intro releases the sound): resume, then adopt the context. */
    unlock() {
        const c = this.context();
        if (!c)
            return;
        if (c.state !== 'running' && !this.userSuspended) {
            c.resume().catch(() => { });
            this.prime(c);
        }
        if (!this.ctx && !this.held)
            this.adopt(c);
    }
    /** builds the game's mixing graph on the shared context, then starts the world (once) */
    adopt(c) {
        this.ctx = c;
        this.master = c.createGain();
        this.master.gain.value = 0.95;
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 6;
        comp.ratio.value = 3;
        comp.attack.value = 0.003;
        comp.release.value = 0.25;
        this.master.connect(comp).connect(c.destination);
        this.sfxVolNode = c.createGain();
        this.sfxVolNode.gain.value = gainCurve(this.sfxVol);
        this.sfxVolNode.connect(this.master);
        this.musicVolNode = c.createGain();
        this.musicVolNode.gain.value = gainCurve(this.musicVol);
        this.musicVolNode.connect(this.master);
        this.musicDuck = c.createGain();
        this.musicDuck.connect(this.musicVolNode);
        this.musicFilter = c.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = 20000;
        this.musicFilter.Q.value = 0.5;
        this.musicFilter.connect(this.musicDuck);
        this.musicIn = c.createGain();
        this.musicIn.connect(this.musicFilter);
        this.ambVolNode = c.createGain();
        this.ambVolNode.gain.value = gainCurve(this.ambVol);
        this.ambVolNode.connect(this.master);
        this.ambIn = c.createGain();
        this.ambIn.connect(this.ambVolNode);
        this.synth = new ProceduralSynth(c, this.sfxVolNode, this.musicIn);
        this.synth.theme = this.theme;
        // interruptions (phone call, Siri, other app taking the audio focus…)
        c.onstatechange = () => {
            if (!this.ctx)
                return;
            if (this.ctx.state !== 'running' && !this.userSuspended && document.visibilityState === 'visible') {
                // try right away; if the browser refuses, the next tap/key resumes (unlock)
                this.ctx.resume().catch(() => { });
            }
        };
        void this.loadManifest().then(() => {
            void this.ensureSprite('ui');
            if (this.bank)
                this.startWorld(this.bank, 0.1);
            // the Career city screen was opened before the first gesture: its ambience starts now
            if (this.cityAmb && !this.cityAmb.out) {
                const a = this.cityAmb;
                this.cityAmb = null;
                this.setCityAmbience(a.world, a.night);
            }
        });
    }
    /** page hidden: silence everything (also saves battery) */
    suspend() {
        this.userSuspended = true;
        this.ctx?.suspend().catch(() => { });
    }
    resume() {
        this.userSuspended = false;
        this.ctx?.resume().catch(() => { });
    }
    /* ============================================================ volumes */
    setSfxVolume(v) {
        this.sfxVol = v;
        this.sound = v > 0.001;
        if (this.ctx)
            this.sfxVolNode.gain.setTargetAtTime(gainCurve(v), this.ctx.currentTime, 0.03);
    }
    setMusicVolume(v) {
        this.musicVol = v;
        if (this.ctx)
            this.musicVolNode.gain.setTargetAtTime(gainCurve(v), this.ctx.currentTime, 0.15);
    }
    setAmbienceVolume(v) {
        this.ambVol = v;
        if (this.ctx)
            this.ambVolNode.gain.setTargetAtTime(gainCurve(v), this.ctx.currentTime, 0.15);
    }
    /* ============================================================ assets */
    loadManifest() {
        if (!this.manifestP) {
            this.manifestP = fetch(`${BASE}manifest.json`)
                .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`manifest ${r.status}`))))
                .then((m) => (this.manifest = m))
                .catch((e) => { this.errors.push(String(e)); return null; });
        }
        return this.manifestP;
    }
    fetchRaw(file) {
        let p = this.raw.get(file);
        if (!p) {
            p = fetch(BASE + file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${file} ${r.status}`))));
            p.catch(() => { });
            this.raw.set(file, p);
        }
        return p;
    }
    buffer(def) {
        const file = def.file;
        let p = this.buffers.get(file);
        if (!p) {
            const ctx = this.ctx;
            p = this.fetchRaw(file)
                .then((ab) => { this.raw.delete(file); return decode(ctx, ab, def); })
                .catch((e) => { this.errors.push(`${file}: ${e?.message ?? e}`); this.buffers.delete(file); return null; });
            this.buffers.set(file, p);
        }
        return p;
    }
    /** frees a world's decoded audio (only the current world stays in memory) */
    release(bank) {
        const w = this.manifest?.worlds[bank];
        if (!w)
            return;
        const files = [w.sfx?.file, ...Object.values(w.music?.stems ?? {}).map((f) => f.file), ...Object.values(w.ambience?.beds ?? {}).map((f) => f.file)];
        for (const f of files)
            if (f) {
                this.buffers.delete(f);
                this.raw.delete(f);
            }
        this.sprites.delete(bank);
    }
    ensureSprite(group) {
        const m = this.manifest;
        const def = !m ? undefined : group === 'ui' ? m.ui : group === 'victory' ? m.victory : group.startsWith('victory:') ? m.victoryCity?.[group.slice(8)] : m.worlds[group]?.sfx;
        if (!def || !this.ctx)
            return Promise.resolve(null);
        const have = this.sprites.get(group);
        if (have)
            return Promise.resolve(have);
        return this.buffer(def).then((b) => {
            if (!b)
                return null;
            const s = this.sprites.get(group) ?? new Sprite(def, b);
            this.sprites.set(group, s);
            return s;
        });
    }
    /* ============================================================ worlds & music */
    setTheme(theme) {
        this.theme = theme;
        if (this.synth)
            this.synth.theme = theme;
        const bank = theme.bank ?? '';
        if (bank === this.bank)
            return;
        this.bank = bank;
        if (!this.ctx) {
            this.prefetch(bank);
            return;
        }
        this.startWorld(bank, 1.6);
    }
    startWorld(bank, fade) {
        const c = this.ctx;
        const old = this.set;
        if (old && old.id === bank)
            return;
        if (old) {
            old.stop(c, fade);
            const oldId = old.id;
            setTimeout(() => { if (this.bank !== oldId)
                this.release(oldId); }, (fade + 0.5) * 1000);
        }
        this.set = null;
        void this.ensureSprite(bank);
        const def = this.manifest?.worlds[bank];
        if (!def?.music) {
            // no files for this world: procedural pad keeps the world alive
            this.padFallback = true;
            if (this.theme)
                this.synth?.startPad(this.theme);
            return;
        }
        this.padFallback = false;
        this.synth?.stopPad();
        const set = new WorldSet(bank, c, this.musicIn, this.ambIn);
        this.set = set;
        const music = def.music;
        const amb = def.ambience;
        for (let i = 0; i < STEMS.length; i++) {
            const gain = c.createGain();
            gain.gain.value = 0;
            gain.connect(set.out);
            set.layers.push({ src: null, gain, target: -1 });
        }
        for (let i = 0; i < 2; i++) {
            const gain = c.createGain();
            gain.gain.value = 0;
            gain.connect(set.ambOut);
            set.beds.push({ src: null, gain });
        }
        set.started = true;
        const t = c.currentTime;
        set.out.gain.setValueAtTime(0, t);
        set.out.gain.linearRampToValueAtTime(1, t + fade);
        set.ambOut.gain.setValueAtTime(0, t);
        set.ambOut.gain.linearRampToValueAtTime(1, t + fade * 1.5);
        this.direct(true);
        // every loop shares one clock: a stem decoded later joins exactly in sync
        const loop = (b, gain, ls, le) => {
            const src = c.createBufferSource();
            src.buffer = b;
            src.loop = true;
            src.loopStart = ls;
            src.loopEnd = Math.min(le, b.duration);
            src.connect(gain);
            const now = c.currentTime + 0.05;
            if (!set.t0)
                set.t0 = now;
            const len = src.loopEnd - ls;
            src.start(now, ls + (((now - set.t0) % len) + len) % len);
            return src;
        };
        const jobs = [
            { f: music.stems.pad, run: (b) => { set.layers[0].src = loop(b, set.layers[0].gain, music.loopStart, music.loopEnd); } },
            { f: music.stems.bass, run: (b) => { set.layers[1].src = loop(b, set.layers[1].gain, music.loopStart, music.loopEnd); } },
            { f: amb?.beds.ground, run: (b) => { set.beds[0].src = loop(b, set.beds[0].gain, amb.loopStart, amb.loopEnd); } },
            { f: music.stems.lead, run: (b) => { set.layers[2].src = loop(b, set.layers[2].gain, music.loopStart, music.loopEnd); } },
            { f: music.stems.perc, run: (b) => { set.layers[3].src = loop(b, set.layers[3].gain, music.loopStart, music.loopEnd); } },
            { f: amb?.beds.sky, run: (b) => { set.beds[1].src = loop(b, set.beds[1].gain, amb.loopStart, amb.loopEnd); } },
        ];
        const next = (i) => {
            if (i >= jobs.length || this.set !== set)
                return;
            const j = jobs[i];
            if (!j.f) {
                next(i + 1);
                return;
            }
            void this.buffer(j.f).then((b) => {
                if (this.set !== set)
                    return; // world changed meanwhile
                if (b)
                    j.run(b);
                else if (i === 0) {
                    this.padFallback = true;
                    if (this.theme)
                        this.synth?.startPad(this.theme);
                }
                next(i + 1);
            });
        };
        next(0);
    }
    /** menu / play / pause / over: shapes the mix */
    setMode(mode) {
        // a new run never starts over a victory cue
        if (mode === 'play')
            this.stopVictory(0.12);
        if (mode === this.mode)
            return;
        this.mode = mode;
        if (mode === 'play') {
            this.height = 0;
            this.comboHold = 0;
            this.comboUntil = 0;
        }
        this.direct(false);
    }
    /** called after every placement during a run */
    setProgress(height, combo) {
        this.height = height;
        const now = performance.now();
        if (combo >= this.comboHold || now > this.comboUntil)
            this.comboHold = combo;
        if (combo >= 3)
            this.comboUntil = now + 9000; // keep the energy a little after the combo ends
        this.direct(false);
    }
    /** cheap: call every frame; only touches the graph when a target changes */
    update() {
        if (this.comboHold && performance.now() > this.comboUntil) {
            this.comboHold = 0;
            this.direct(false);
        }
    }
    /** layer targets for the current situation (0..1 per stem) */
    layerTargets() {
        const h = this.height;
        const c = this.comboHold;
        switch (this.mode) {
            case 'menu': return [1, 0.3, 0.55, 0];
            case 'over': return [1, 0, 0.25, 0];
            default: {
                const bass = h >= 3 ? 1 : 0;
                const lead = h >= 15 || c >= 3 ? 1 : h >= 9 ? 0.45 : 0;
                const perc = h >= 30 || c >= 5 ? 1 : h >= 22 ? 0.5 : 0;
                return [1, bass, lead, perc];
            }
        }
    }
    direct(immediate) {
        const c = this.ctx;
        if (!c)
            return;
        const t = c.currentTime;
        const set = this.set;
        if (set?.started) {
            const tg = this.layerTargets();
            set.layers.forEach((l, i) => {
                if (l.target === tg[i])
                    return;
                const up = tg[i] > l.target;
                l.target = tg[i];
                l.gain.gain.cancelScheduledValues(t);
                l.gain.gain.setTargetAtTime(tg[i], t, immediate ? 0.05 : up ? 0.9 : 1.8);
            });
            // ambience: ground bed fades out, sky bed in, as the tower rises
            const alt = this.mode === 'play' || this.mode === 'pause' || this.mode === 'over' ? clamp01((this.height - 4) / 32) : 0.12;
            if (alt !== this.altitude || immediate) {
                this.altitude = alt;
                set.beds[0]?.gain.gain.setTargetAtTime(Math.cos(alt * Math.PI / 2), t, 1.5);
                set.beds[1]?.gain.gain.setTargetAtTime(Math.sin(alt * Math.PI / 2) * 0.9 + 0.1, t, 1.5);
            }
        }
        // pause: muffled + quieter; game over: slightly muffled
        const cut = this.mode === 'pause' ? 650 : this.mode === 'over' ? 2200 : 20000;
        this.musicFilter.frequency.setTargetAtTime(cut, t, this.mode === 'play' || this.mode === 'menu' ? 0.25 : 0.12);
        const lvl = this.mode === 'pause' ? 0.55 : this.mode === 'over' ? 0.8 : 1;
        this.musicIn.gain.setTargetAtTime(lvl, t, 0.2);
        this.ambIn.gain.setTargetAtTime(this.mode === 'pause' ? 0.4 : 1, t, 0.3);
    }
    /** briefly lowers the music under an important sting */
    duck(db, hold) {
        const c = this.ctx;
        const t = c.currentTime;
        const g = this.musicDuck.gain;
        g.cancelScheduledValues(t);
        g.setTargetAtTime(Math.pow(10, -db / 20), t, 0.04);
        g.setTargetAtTime(1, t + hold, 0.6);
    }
    /* ============================================================ playback */
    ready() {
        return !!this.ctx && this.sound && this.ctx.state === 'running';
    }
    /** plays a sprite slot; returns false if not available (caller falls back) */
    play(group, key, opt = {}) {
        const c = this.ctx;
        const s = this.sprites.get(group);
        if (!s || !s.has(key)) {
            // kick the decode for next time
            void this.ensureSprite(group);
            return false;
        }
        if (opt.throttleMs) {
            const now = performance.now();
            if (now - (this.lastPlay.get(group + key) ?? -1e9) < opt.throttleMs)
                return true;
            this.lastPlay.set(group + key, now);
        }
        const [start, dur] = s.def.slots[key];
        if (this.voices.length >= MAX_VOICES) {
            const v = this.voices.shift();
            try {
                v?.stop();
            }
            catch { /* done */ }
        }
        const src = c.createBufferSource();
        src.buffer = s.buffer;
        const rate = opt.rate ?? 1;
        src.playbackRate.value = rate;
        let node = src;
        const g = c.createGain();
        g.gain.value = opt.gain ?? 1;
        node.connect(g);
        node = g;
        if (opt.pan && c.createStereoPanner) {
            const p = c.createStereoPanner();
            p.pan.value = opt.pan;
            node.connect(p);
            node = p;
        }
        node.connect(this.sfxVolNode);
        const when = c.currentTime + (opt.delay ?? 0);
        src.start(when, start + s.offset, dur);
        this.voices.push(src);
        opt.keep?.(src, g);
        src.onended = () => {
            const i = this.voices.indexOf(src);
            if (i >= 0)
                this.voices.splice(i, 1);
            src.disconnect();
            g.disconnect();
        };
        this.playedCount++;
        return true;
    }
    /** random variant, never the same twice in a row */
    variant(group, prefix, count) {
        const k = group + prefix;
        const last = this.lastVariant.get(k) ?? -1;
        let v = Math.floor(Math.random() * count);
        if (count > 1 && v === last)
            v = (v + 1 + Math.floor(Math.random() * (count - 1))) % count;
        this.lastVariant.set(k, v);
        return `${prefix}${v}`;
    }
    jitter(amount) {
        return 1 + (Math.random() * 2 - 1) * amount;
    }
    /* ------------------------------------------------------------ gameplay */
    /** a floor lands (cut = an overhang was sliced; `share` = 0..1 size of the slice) */
    place(height, cut = false, share = 0.3) {
        if (!this.ready())
            return;
        const rate = (1 + Math.min(height, 80) * 0.0012) * this.jitter(0.025);
        const ok = this.play(this.bank, this.variant(this.bank, 'place', 4), { gain: this.jitter(0.08), rate });
        if (!ok)
            this.synth.place(height);
        if (cut) {
            const g = 0.55 + 0.45 * clamp01(share * 2.5);
            if (!this.play(this.bank, this.variant(this.bank, 'slice', 3), { gain: g, rate: this.jitter(0.04), delay: 0.005 }))
                this.synth.slice();
        }
    }
    /** kept for callers that only know "a cut happened" */
    cut(height) {
        this.place(height, true);
    }
    perfect(combo) {
        if (!this.ready())
            return;
        const step = Math.max(0, Math.min(combo - 1, 10));
        if (!this.play(this.bank, `perfect${step}`, { gain: 0.95 }))
            this.synth.perfect(combo);
    }
    grow() {
        if (!this.ready())
            return;
        if (!this.play(this.bank, 'grow', { delay: 0.06 }))
            this.synth.sweep(500, 1400);
    }
    milestone() {
        if (!this.ready())
            return;
        if (!this.play(this.bank, 'milestone', { delay: 0.05 }))
            this.synth.arp([0, 4, 7, 12], 0.07);
        else
            this.duck(3, 1.2);
    }
    crystal() {
        if (!this.ready())
            return;
        if (!this.play(this.bank, 'crystal', { delay: 0.03 }))
            this.synth.arp([24, 31, 36], 0.05);
    }
    miss() {
        if (!this.ready())
            return;
        if (!this.play(this.bank, 'miss'))
            this.synth.miss();
        else
            this.duck(4, 1.0);
    }
    /** debris hitting the deck (rate-limited) */
    thud(strength) {
        if (!this.ready())
            return;
        const ok = this.play(this.bank, this.variant(this.bank, 'thud', 2), {
            gain: 0.25 + 0.75 * clamp01(strength), rate: this.jitter(0.06), throttleMs: 70, pan: (Math.random() - 0.5) * 0.4,
        });
        if (!ok)
            this.synth.thud(strength);
    }
    /** new record (during the run or at the end) */
    record() {
        if (!this.ready())
            return;
        if (!this.play(this.bank, 'record', { throttleMs: 2500 }))
            this.synth.arp([0, 4, 7, 11, 14], 0.09);
        else
            this.duck(6, 2.2);
    }
    /** game-over sting (soft, unresolved) */
    over() {
        if (!this.ready())
            return;
        if (this.play(this.bank, 'over', { delay: 0.25 }))
            this.duck(3, 1.5);
    }
    /** shattered overhang (glass break style) */
    shatter() {
        if (!this.ready())
            return;
        if (!this.play('ui', 'glass', { gain: 0.9, rate: this.jitter(0.05) }))
            this.synth.slice();
    }
    bonus(kind) {
        this.ui(kind);
    }
    /* ------------------------------------------------------------ interface */
    ui(kind = 'click') {
        if (!this.ready())
            return;
        const big = kind === 'levelup' || kind === 'chest' || kind === 'revive';
        // during a Career victory cue, notification sounds wait for its end (never two musics at once)
        const hold = HELD_DURING_VICTORY.has(kind) ? Math.max(0, this.holdUntil - this.ctx.currentTime) : 0;
        const ok = this.play('ui', kind, {
            rate: kind === 'click' || kind === 'tab' ? this.jitter(0.03) : 1, throttleMs: kind === 'click' ? 40 : 0,
            ...(hold > 0 ? { delay: hold + 0.12 } : {}),
        });
        if (!ok) {
            if (kind === 'slow')
                this.synth.sweep(880, 330);
            else if (kind === 'undo')
                this.synth.sweep(300, 700);
            else if (kind === 'error')
                this.synth.sweep(300, 200);
            else if (['reward', 'buy', 'coins', 'chest', 'levelup', 'achievement', 'revive', 'shield', 'boost'].includes(kind))
                this.synth.arp([7, 12, 16], 0.07);
            else
                this.synth.click();
        }
        else if (big && hold <= 0)
            this.duck(4, 1.6);
    }
    reward() {
        this.ui('reward');
    }
    /* ------------------------------------------------------------ Career victory */
    /** loads the victory cues ahead of time (Career opened, run started), so the result is never late; a Career
     *  world with its own 3★ cue (Aubefort) loads it too */
    prepareVictory(world = '') {
        void this.loadManifest().then((m) => {
            if (!m?.victory)
                return;
            if (this.ctx)
                void this.ensureSprite('victory');
            else
                this.fetchRaw(m.victory.file);
            const own = world ? m.victoryCity?.[world] : undefined;
            if (own) {
                if (this.ctx)
                    void this.ensureSprite(`victory:${world}`);
                else
                    this.fetchRaw(own.file);
            }
        });
    }
    /** the city's own 3★ cue when it has one and it is decoded, else the common cue */
    cue(n, world) {
        const g = `victory:${world}`;
        if (n === 3 && world && this.manifest?.victoryCity?.[world]?.slots.v3 && this.sprites.get(g)?.has('v3'))
            return { group: g, key: 'v3' };
        return { group: 'victory', key: `v${n}` };
    }
    /** Career: target height reached. The usual record sting, kept so it can fade under the result. */
    clearedSting() {
        this.prepareVictory();
        if (!this.ready())
            return;
        this.sting = null;
        if (!this.play(this.bank, 'record', { throttleMs: 2500, keep: (src, g) => { this.sting = { src, g }; src.addEventListener('ended', () => { if (this.sting?.src === src)
                this.sting = null; }); } }))
            this.synth.arp([0, 4, 7, 11, 14], 0.09);
        else
            this.duck(6, 2.2);
    }
    /** real length of a victory cue (seconds), from the audio manifest */
    victoryDuration(stars, world = '') {
        const n = Math.max(1, Math.min(3, Math.round(stars)));
        const c = this.cue(n, world);
        const def = c.group === 'victory' ? this.manifest?.victory : this.manifest?.victoryCity?.[world];
        return def?.slots[c.key]?.[1] ?? VICTORY_FALLBACK_S[n];
    }
    /** delay between starting a sound and hearing it (the stars animation waits for it) */
    victoryLatency() {
        if (!this.ready() || !this.sprites.get('victory')?.has('v1'))
            return 0;
        const c = this.ctx;
        const l = (Number.isFinite(c.outputLatency) ? c.outputLatency : 0) + (Number.isFinite(c.baseLatency) ? c.baseLatency : 0);
        return Math.max(0, Math.min(0.25, l));
    }
    /** Career result: the 1★ / 2★ / 3★ cue, started together with the stars animation. Returns its length. */
    victory(stars, world = '') {
        const n = Math.max(1, Math.min(3, Math.round(stars)));
        const dur = this.victoryDuration(n, world);
        this.stopVictory(0.2, false);
        if (!this.ready())
            return dur;
        const cue = this.cue(n, world);
        const ok = this.play(cue.group, cue.key, { keep: (src, g) => { this.vic = { src, g }; src.addEventListener('ended', () => { if (this.vic?.src === src)
                this.vic = null; }); } });
        if (!ok) {
            // not decoded yet (first offline launch…): a short synthesized sting, nothing held back
            this.synth.arp(n === 3 ? [0, 4, 7, 12, 16] : n === 2 ? [0, 4, 7, 12] : [0, 4, 7], 0.08);
            return dur;
        }
        const c = this.ctx;
        const t = c.currentTime;
        this.holdUntil = t + dur;
        // the world music steps back for the whole cue, then returns
        const g = this.musicDuck.gain;
        g.cancelScheduledValues(t);
        g.setTargetAtTime(Math.pow(10, -16 / 20), t, 0.08);
        g.setTargetAtTime(1, t + Math.max(0.5, dur - 0.4), 0.45);
        return dur;
    }
    /** stops the victory cue (and the « objective reached » sting) with a short fade */
    stopVictory(fade = 0.15, restoreMusic = true) {
        const c = this.ctx;
        for (const v of [this.vic, this.sting]) {
            if (!v || !c)
                continue;
            const t = c.currentTime;
            v.g.gain.cancelScheduledValues(t);
            v.g.gain.setValueAtTime(v.g.gain.value, t);
            v.g.gain.linearRampToValueAtTime(0, t + fade);
            try {
                v.src.stop(t + fade + 0.02);
            }
            catch { /* already ended */ }
        }
        const hadCue = !!this.vic;
        this.vic = null;
        this.sting = null;
        this.holdUntil = 0;
        if (c && hadCue && restoreMusic) {
            const g = this.musicDuck.gain;
            g.cancelScheduledValues(c.currentTime);
            g.setTargetAtTime(1, c.currentTime, 0.3);
        }
    }
    /* ------------------------------------------------------------ Career city ambience */
    /**
     * The ambience of a Career city screen (Aubefort): its day and night loops on the ambience volume,
     * cross-faded with `night` (0 day … 1 night). null: none (left the screen, another city). Under it the
     * world music keeps playing as usual.
     */
    setCityAmbience(world, night = 0) {
        const cur = this.cityAmb;
        if (cur && world === cur.world) {
            cur.night = night;
            this.cityMix(cur, 1.2);
            return;
        }
        if (cur)
            this.stopCityAmbience();
        if (!world)
            return;
        const a = { world, night, out: null, day: null, nightG: null, srcs: [] };
        this.cityAmb = a;
        const def = this.manifest?.cityAmbience?.[world];
        if (!this.ctx || !def) {
            // no context yet (first gesture) or manifest not loaded: fetch ahead, started by unlock()
            void this.loadManifest().then((m) => {
                const d = m?.cityAmbience?.[world];
                if (!d)
                    return;
                if (this.ctx && this.cityAmb === a && !a.out) {
                    this.cityAmb = null;
                    this.setCityAmbience(world, a.night);
                    return;
                }
                this.fetchRaw(d.day.file);
                this.fetchRaw(d.night.file);
            });
            return;
        }
        const c = this.ctx;
        a.out = c.createGain();
        a.out.gain.value = 0;
        a.out.connect(this.ambVolNode);
        a.out.gain.setTargetAtTime(1, c.currentTime, 0.6);
        a.day = c.createGain();
        a.day.gain.value = 0;
        a.day.connect(a.out);
        a.nightG = c.createGain();
        a.nightG.gain.value = 0;
        a.nightG.connect(a.out);
        this.cityMix(a, 0.05);
        let t0 = 0;
        const start = (f, g) => void this.buffer(f).then((b) => {
            if (!b || this.cityAmb !== a)
                return;
            const src = c.createBufferSource();
            src.buffer = b;
            src.loop = true;
            src.loopStart = def.loopStart;
            src.loopEnd = Math.min(def.loopEnd, b.duration);
            src.connect(g);
            // both loops share one clock (the dusk cross-fade keeps them aligned)
            const now = c.currentTime + 0.05, len = src.loopEnd - def.loopStart;
            if (!t0)
                t0 = now;
            src.start(now, def.loopStart + (((now - t0) % len) + len) % len);
            a.srcs.push(src);
        });
        start(def.day, a.day);
        start(def.night, a.nightG);
    }
    cityMix(a, tc) {
        if (!this.ctx || !a.day || !a.nightG)
            return;
        const k = Math.max(0, Math.min(1, a.night)) * Math.PI / 2; // equal power
        a.day.gain.setTargetAtTime(Math.cos(k) * 0.9, this.ctx.currentTime, tc);
        a.nightG.gain.setTargetAtTime(Math.sin(k) * 0.9, this.ctx.currentTime, tc);
    }
    stopCityAmbience() {
        const a = this.cityAmb, c = this.ctx;
        this.cityAmb = null;
        if (!a?.out || !c)
            return;
        const t = c.currentTime;
        a.out.gain.cancelScheduledValues(t);
        a.out.gain.setValueAtTime(a.out.gain.value, t);
        a.out.gain.linearRampToValueAtTime(0, t + 0.6);
        for (const s of a.srcs) {
            try {
                s.stop(t + 0.65);
            }
            catch { /* done */ }
        }
        const out = a.out;
        setTimeout(() => out.disconnect(), 900);
        // the two loops are small (16 kHz): they stay decoded for the next visit
    }
    /* ------------------------------------------------------------ diagnostics */
    debug() {
        return {
            ctx: this.ctx?.state ?? 'none',
            sampleRate: this.ctx?.sampleRate ?? 0,
            manifest: !!this.manifest,
            bank: this.bank,
            sprites: [...this.sprites.keys()],
            offsets: Object.fromEntries([...this.sprites].map(([k, s]) => [k, s.offset])),
            worldSet: this.set ? { id: this.set.id, started: this.set.started, stems: this.set.layers.filter((l) => l.src).length, beds: this.set.beds.filter((b) => b.src).length } : null,
            layers: this.set?.layers.map((l) => Math.round(l.gain.gain.value * 100) / 100) ?? [],
            targets: this.layerTargets(),
            mode: this.mode,
            altitude: this.altitude,
            cityAmbience: this.cityAmb ? { world: this.cityAmb.world, night: this.cityAmb.night, playing: this.cityAmb.srcs.length } : null,
            filter: this.ctx ? Math.round(this.musicFilter.frequency.value) : 0,
            padFallback: this.padFallback,
            voices: this.voices.length,
            victory: { playing: !!this.vic, sting: !!this.sting, holdUntil: this.holdUntil, now: this.ctx?.currentTime ?? 0 },
            played: this.playedCount,
            errors: this.errors,
            volumes: { music: this.musicVol, sfx: this.sfxVol, amb: this.ambVol },
        };
    }
}
function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
}
/** Perceptual volume: slider position -> linear gain (~ -40 dB at 10 %). */
function gainCurve(v) {
    return v <= 0.001 ? 0 : Math.pow(v, 2.2);
}
