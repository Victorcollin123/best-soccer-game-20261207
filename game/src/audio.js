// Harbour Lights Cup — every sound is synthesised with WebAudio.
// No audio files ship with the game, so nothing is fetched at run time.

export function makeAudio() {
  let ctx = null;
  let cheerGain = null;

  // The browser only lets audio start after a gesture; calling ensure()
  // from a key or pointer handler is what unlocks it.
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    // A boot hitting the ball: low thump plus a short noise crack.
    kick(power = 1) {
      tone(150 + 60 * power, 0.09, 'sine', 0.5);
      noise(0.06, 0.25 * power, 900);
    },
    pass() {
      tone(320, 0.06, 'triangle', 0.22, 240);
    },
    // Two blasts for a goal, one for half-time, three for full-time.
    whistle(blasts = 1) {
      const c = ensure();
      if (!c) return;
      for (let i = 0; i < blasts; i++) {
        const t = c.currentTime + i * 0.45;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t);
        osc.frequency.setValueAtTime(2150, t + 0.12);
        osc.frequency.setValueAtTime(2350, t + 0.24);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.12, t + 0.03);
        gain.gain.setValueAtTime(0.12, t + 0.3);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        osc.connect(gain).connect(c.destination);
        osc.start(t);
        osc.stop(t + 0.4);
      }
    },
    // The crowd: a rising wash of noise that hangs for a second.
    cheer() {
      const c = ensure();
      if (!c) return;
      const len = Math.floor(c.sampleRate * 1.4);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.min(1, i / (c.sampleRate * 0.15)) * (1 - i / len);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.5;
      cheerGain = c.createGain();
      cheerGain.gain.value = 0.5;
      src.connect(filter).connect(cheerGain).connect(c.destination);
      src.start();
    },
    click() {
      tone(660, 0.05, 'triangle', 0.15);
    },
  };
}
