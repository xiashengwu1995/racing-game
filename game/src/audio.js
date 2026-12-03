// Every sound is synthesised in code — no audio files, no network. An engine
// hum that follows the car's speed, a tyre squeal when it slides, a beep for
// each countdown light and a little fanfare at the finish. Everything is
// guarded: if the browser has no audio, the game plays on silently.

/** Create the sound engine. Call unlock() from a user gesture before playing. */
export function createAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    muted: false,
    unlocked: false,
  };
}

/** Start the audio context from a click or keypress (browsers demand a gesture). */
export function unlockAudio(audio) {
  if (audio.unlocked) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    // The engine: a sawtooth through a low-pass filter, always running.
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 60;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    // The skid: a loop of white noise through a band-pass, silent until a slide.
    const length = audio.ctx.sampleRate;
    const buffer = audio.ctx.createBuffer(1, length, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    audio.skidSrc = audio.ctx.createBufferSource();
    audio.skidSrc.buffer = buffer;
    audio.skidSrc.loop = true;
    const band = audio.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 950;
    band.Q.value = 1.4;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    audio.skidSrc.connect(band);
    band.connect(audio.skidGain);
    audio.skidGain.connect(audio.master);
    audio.skidSrc.start();
    audio.unlocked = true;
  } catch {
    audio.unlocked = false;
  }
}

/** The engine follows the car's speed; call every frame while racing. */
export function updateEngineSound(audio, speedKmh, racing) {
  if (!audio.unlocked || audio.muted) return;
  try {
    const target = racing ? 0.05 + Math.min(0.16, speedKmh / 1400) : 0;
    audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
    audio.engineOsc.frequency.setTargetAtTime(55 + speedKmh * 0.9, audio.ctx.currentTime, 0.08);
  } catch {
    // A sound that fails is a silent game, never a broken one.
  }
}

/** Tyre squeal while drifting; call with 0 to fade it out. */
export function updateSkidSound(audio, amount) {
  if (!audio.unlocked || audio.muted) return;
  try {
    audio.skidGain.gain.setTargetAtTime(Math.min(0.2, amount * 0.2), audio.ctx.currentTime, 0.05);
  } catch {
    // Silent is fine.
  }
}

/** One short beep: 660 Hz for a light, 990 Hz for GO. */
export function beep(audio, high) {
  if (!audio.unlocked || audio.muted) return;
  try {
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = high ? 990 : 660;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.25, audio.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start();
    osc.stop(audio.ctx.currentTime + 0.25);
  } catch {
    // Silent is fine.
  }
}

/** A three-note fanfare when the race is won. */
export function fanfare(audio) {
  if (!audio.unlocked || audio.muted) return;
  try {
    [523, 659, 784].forEach((freq, i) => {
      const osc = audio.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = audio.ctx.createGain();
      const t = audio.ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  } catch {
    // Silent is fine.
  }
}

/** Mute or unmute everything at once. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.unlocked && audio.master) {
    try {
      audio.master.gain.value = audio.muted ? 0 : 0.5;
    } catch {
      // Silent is fine.
    }
  }
  return audio.muted;
}
