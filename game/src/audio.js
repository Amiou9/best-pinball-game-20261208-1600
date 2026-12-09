// Sound: every effect is synthesised with WebAudio, no audio files and no
// network. A tiny helper builds short tones and noise bursts; each game
// event gets its own small voice.

export function makeAudio() {
  const state = { ctx: null, muted: false, ready: false };

  function ensure() {
    if (state.ctx) return state.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      state.ctx = new AC();
      state.ready = true;
    } catch {
      state.ctx = null;
    }
    return state.ctx;
  }

  // Unlock audio on the first user gesture (browsers block it before that).
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq0, freq1, dur, type, vol, delay = 0) {
    if (state.muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, t0);
    if (freq1 !== freq0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, delay = 0) {
    if (state.muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  return {
    unlock,
    get muted() { return state.muted; },
    toggleMute() { state.muted = !state.muted; return state.muted; },
    flipper() { noise(0.06, 0.25, 2400); tone(220, 140, 0.07, 'square', 0.12); },
    bumper() { tone(190, 85, 0.14, 'sine', 0.5); noise(0.05, 0.2, 1200); },
    sling() { tone(320, 240, 0.06, 'triangle', 0.3); },
    rollover() { tone(880, 880, 0.12, 'sine', 0.25); tone(1320, 1320, 0.1, 'sine', 0.12, 0.02); },
    ramp() { tone(300, 1200, 0.35, 'sawtooth', 0.12); },
    target() { tone(660, 520, 0.08, 'square', 0.2); },
    launch() { noise(0.25, 0.3, 900); tone(140, 420, 0.22, 'sine', 0.2); },
    drain() { tone(320, 70, 0.6, 'sawtooth', 0.22); },
    save() { tone(520, 780, 0.12, 'sine', 0.25); tone(780, 1040, 0.14, 'sine', 0.25, 0.1); },
    skill() { [660, 880, 1100, 1320].forEach((f, i) => tone(f, f, 0.12, 'sine', 0.22, i * 0.07)); },
    jackpot() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.25, i * 0.08)); },
    multiball() { [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.14, 'square', 0.18, i * 0.09)); },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, f, 0.25, 'triangle', 0.22, i * 0.16)); },
  };
}
