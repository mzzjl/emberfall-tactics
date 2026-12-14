// Emberfall Tactics — tiny WebAudio synth: no audio files, all oscillators.
"use strict";

const Sound = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = "sine", gain = 0.08, slideTo = null, delay = 0) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    get muted() { return muted; },
    toggle() { muted = !muted; return muted; },
    select() { tone(660, 0.07, "triangle", 0.05); },
    step() { tone(180, 0.05, "sine", 0.03); },
    hit() { tone(220, 0.16, "sawtooth", 0.07, 90); },
    miss() { tone(520, 0.14, "sine", 0.04, 300); },
    heal() { tone(523, 0.18, "sine", 0.06); tone(784, 0.24, "sine", 0.06, null, 0.1); },
    fire() { tone(140, 0.3, "sawtooth", 0.08, 60); tone(880, 0.12, "triangle", 0.04, 440, 0.03); },
    fall() { tone(330, 0.4, "triangle", 0.07, 82); },
    turn() { tone(440, 0.1, "triangle", 0.05); tone(587, 0.14, "triangle", 0.05, null, 0.09); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, "triangle", 0.07, null, i * 0.13)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, "triangle", 0.07, null, i * 0.15)); },
  };
})();
