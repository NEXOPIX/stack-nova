/**
 * NEXOPIX intro: the timeline, single source of truth for the picture AND the sound cues.
 *
 * It follows the 24-frame concept sheet at 10 frames per second: frame k starts at (k - 1) * 0.1 s. The picture
 * is drawn at the display rate (smooth), but every step starts on this 0.1 s grid. After frame 24 the official
 * logo is held 0.8 s, then the intro fades out in 0.35 s.
 */
/** start of frame k of the sheet (1..24), in seconds */
export const frame = (k) => (k - 1) * 0.1;
export const TIMELINE = {
    /** 01: night-blue background */
    background: frame(1),
    /** 02-03: first violet and cyan particles */
    particlesIn: frame(2),
    /** 04-05: the particles gather, the ring starts to trace from the left */
    gather: frame(4),
    ringStart: frame(4),
    ringEnd: frame(6) + 0.05,
    /** 06: the N forms (pixel by pixel), dark */
    nForm: frame(6),
    /** 07-12: the N brightens up to full white; a line of light appears below (10-17) */
    nBright: frame(7),
    nFull: frame(11),
    lightLineIn: frame(10),
    lightLineOut: frame(17),
    /** 13-17: NEXOPIX appears letter by letter */
    wordIn: frame(13),
    wordFull: frame(17),
    /** 18: INDIE GAME STUDIO */
    tagline: frame(18),
    /** 19-23: the controller (outline, then its 4 buttons light up one by one, then it glows) */
    padIn: frame(19),
    buttons: [frame(20) + 0.02, frame(21) - 0.02, frame(21) + 0.04, frame(22)],
    padGlow: frame(23),
    /** 24: final burst */
    burst: frame(24),
    /** end of the animation: the official logo, held 0.8 s */
    holdStart: frame(25),
    holdEnd: frame(25) + 0.8,
    /** fade to the game */
    fadeEnd: frame(25) + 0.8 + 0.35,
};
/** total length of the intro, fade included (about 3.55 s) */
export const DURATION = TIMELINE.fadeEnd;
/**
 * Sound cues, in seconds: the music and effects tracks are composed on these exact times
 * (tools/compose_audio.py reads the same values from timeline.json, generated from this file).
 */
export const CUES = {
    ambience: TIMELINE.background,
    particles: [frame(2), frame(2) + 0.05, frame(3), frame(3) + 0.04, frame(3) + 0.07],
    riseStart: TIMELINE.gather,
    ringSweep: [TIMELINE.ringStart, TIMELINE.ringEnd],
    nImpact: TIMELINE.nForm,
    wordNote: TIMELINE.wordIn,
    tagline: TIMELINE.tagline,
    pad: TIMELINE.padIn,
    buttons: TIMELINE.buttons,
    burst: TIMELINE.burst,
};
