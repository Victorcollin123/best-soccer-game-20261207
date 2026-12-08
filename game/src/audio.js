// Harbour Lights Cup — every sound is synthesized with WebAudio:
// a thump for a kick, a two-tone whistle for restarts, and a swell of
// filtered noise for the crowd when a goal goes in. No audio files ship.

export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let crowdNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    kick(power = 1) {
      tone(140 + power * 60, 0.09, 'sine', 0.5 * power);
      tone(70, 0.12, 'triangle', 0.35 * power);
    },
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i++) {
        tone(2350, 0.16, 'square', 0.12, i * 0.22);
        tone(2480, 0.16, 'square', 0.08, i * 0.22);
      }
    },
    longWhistle() {
      tone(2350, 0.7, 'square', 0.12);
      tone(2480, 0.7, 'square', 0.08);
    },
    cheer() {
      if (!ensure()) return;
      // A swell of filtered noise: the crowd going up for a goal.
      const dur = 2.2;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
      this.startCrowdBed();
    },
    startCrowdBed() {
      if (!ensure() || crowdNodes) return;
      const dur = 6;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.05;
      src.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(master);
      src.start();
      crowdNodes = { src };
    },
    setCrowd(level) {
      if (crowdGain) crowdGain.gain.value = 0.03 + level * 0.1;
    },
    stopCrowd() {
      if (crowdNodes) {
        try {
          crowdNodes.src.stop();
        } catch {
          /* already stopped */
        }
        crowdNodes = null;
        crowdGain = null;
      }
    },
  };
}
