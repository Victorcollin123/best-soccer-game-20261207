// Small synthesised sounds, made with the Web Audio API and nothing
// else: a kick thump, a pass tick, the goal cheer swell and the
// referee's whistle. No audio files, no network, and silence until
// the player first interacts with the page.
export function createSound() {
  let audio = null;
  let cheerNodes = [];

  function ensureAudio() {
    if (audio) return audio;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      audio = new AudioContextClass();
    } catch {
      audio = null;
    }
    return audio;
  }

  function tone(frequency, duration, type, gainValue, slideTo) {
    const ctx = ensureAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  function cheerSwell() {
    const ctx = ensureAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const length = ctx.sampleRate * 1.6;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) * 0.5;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.6);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    cheerNodes.push(source);
  }

  return {
    unlock() {
      ensureAudio();
    },
    kick() {
      tone(140, 0.09, 'sine', 0.35, 60);
    },
    pass() {
      tone(520, 0.06, 'triangle', 0.18);
    },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.25, 'square', 0.12);
      tone(2450, long ? 0.7 : 0.25, 'square', 0.08);
    },
    goalCheer() {
      cheerSwell();
      tone(660, 0.5, 'triangle', 0.2, 990);
    },
  };
}
