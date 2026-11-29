// Every sound is synthesized with WebAudio at run time: no audio files, no network.
// The context is created on the first user gesture, so the page stays silent until play.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let rainGain = null;
  let rainOn = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      const length = ctx.sampleRate * 1;
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      return false;
    }
    return true;
  }

  /** A short burst of filtered noise: the body of every hit. */
  function noiseBurst({ at = 0, duration = 0.08, frequency = 1200, gain = 0.5, type = 'lowpass' } = {}) {
    const start = ctx.currentTime + at;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter).connect(amp).connect(master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  /** A tone that slides from one frequency to another: whooshes, bells and booms. */
  function tone({ at = 0, from = 440, to = 220, duration = 0.15, gain = 0.3, type = 'sine' } = {}) {
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  return {
    /** Call on any gesture (click or key) so later sounds are allowed to play. */
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      this.startRain();
    },
    startRain() {
      if (!ensure() || rainOn) return;
      rainOn = true;
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2400;
      filter.Q.value = 0.4;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0.045;
      source.connect(filter).connect(rainGain).connect(master);
      source.start();
    },
    jab() {
      if (!ensure()) return;
      noiseBurst({ duration: 0.07, frequency: 1800, gain: 0.45 });
      tone({ from: 220, to: 110, duration: 0.08, gain: 0.3, type: 'triangle' });
    },
    kick() {
      if (!ensure()) return;
      noiseBurst({ duration: 0.11, frequency: 900, gain: 0.6 });
      tone({ from: 160, to: 60, duration: 0.14, gain: 0.45, type: 'triangle' });
    },
    block() {
      if (!ensure()) return;
      tone({ from: 1400, to: 900, duration: 0.06, gain: 0.18, type: 'square' });
      noiseBurst({ duration: 0.05, frequency: 3200, gain: 0.16, type: 'highpass' });
    },
    special() {
      if (!ensure()) return;
      tone({ from: 300, to: 1400, duration: 0.28, gain: 0.25, type: 'sawtooth' });
      noiseBurst({ duration: 0.25, frequency: 2400, gain: 0.2, type: 'bandpass' });
    },
    ko() {
      if (!ensure()) return;
      tone({ from: 120, to: 30, duration: 0.7, gain: 0.7, type: 'sine' });
      noiseBurst({ duration: 0.5, frequency: 500, gain: 0.5 });
      tone({ at: 0.05, from: 880, to: 440, duration: 0.4, gain: 0.2, type: 'triangle' });
    },
    bell() {
      if (!ensure()) return;
      tone({ from: 1240, to: 1180, duration: 0.5, gain: 0.3, type: 'sine' });
      tone({ from: 1860, to: 1800, duration: 0.4, gain: 0.15, type: 'sine' });
    },
    ui() {
      if (!ensure()) return;
      tone({ from: 660, to: 880, duration: 0.07, gain: 0.18, type: 'sine' });
    },
  };
}
