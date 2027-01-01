const fadeSeconds = 1;
const random = (min, max) => min + Math.random() * (max - min);
export const AUDIO_STORAGE_KEY = 'mj.audio';

// Listening preferences belong to the device, including across new journeys.
function readSettings() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY));
  } catch { /* Missing storage or damaged preferences. */ }
  return {
    volume: Number.isFinite(saved?.volume) ? Math.min(1, Math.max(0, saved.volume)) : 0.65,
    muted: saved?.muted === true,
  };
}

function gain(context, destination, level) {
  const node = context.createGain();
  node.gain.value = level;
  node.connect(destination);
  return node;
}

// Preserve the instantaneous level if a second trip interrupts a fade.
function ramp(param, target, now, seconds = 0.035) {
  const level = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(level, now);
  param.linearRampToValueAtTime(target, now + seconds);
}

function makeNoise(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 5, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
  return buffer;
}

// Each scene owns its sources, including modulators and any scheduled calls.
// The shared noise buffer is read at different offsets by independent filters.
function createLayer(context, noise, destination, disposers) {
  const output = gain(context, destination, 1);
  const sources = new Map();
  let leaving = false;

  function play(source, level, at, duration, filter) {
    source.connect(filter ?? level);
    function release() {
      source.onended = null;
      source.disconnect();
      filter?.disconnect();
      level.disconnect();
      sources.delete(source);
    }
    sources.set(source, { end: duration ? at + duration : Infinity, release });
    source.onended = () => {
      release();
      if (leaving && !sources.size) dispose();
    };
    if (source.buffer) source.start(at, random(0, noise.duration));
    else source.start(at);
    if (duration) source.stop(at + duration);
  }

  function tone(target, hz, at = context.currentTime, duration, type = 'sine') {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = hz;
    play(oscillator, target, at, duration);
    return oscillator.frequency;
  }

  function modulate(param, hz, depth, at, duration) {
    tone(gain(context, param, depth), hz, at, duration);
  }

  function band(target, hz, q, at = context.currentTime, duration) {
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = q;
    filter.connect(target);
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = random(0.87, 1.13);
    play(source, target, at, duration, filter);
    return filter.frequency;
  }

  function wind(hz, volume, rate, depth, q = 0.8) {
    const level = gain(context, output, volume);
    const frequency = band(level, hz, q);
    modulate(level.gain, rate, volume * depth);
    modulate(frequency, rate * 0.69, hz * 0.32);
  }

  function hum(hz, volume, rate) {
    const level = gain(context, output, volume);
    modulate(tone(level, hz), rate, 0.65);
    modulate(level.gain, rate * 1.7, volume * 0.24);
  }

  function pulse(at, duration, attack, volume) {
    const node = gain(context, output, 0);
    node.gain.setValueAtTime(0, at);
    node.gain.linearRampToValueAtTime(volume, at + attack);
    node.gain.exponentialRampToValueAtTime(0.00001, at + duration);
    return node;
  }

  function fadeIn() {
    output.gain.value = 0;
    ramp(output.gain, 1, context.currentTime, fadeSeconds);
  }

  function fadeOut() {
    leaving = true;
    const now = context.currentTime;
    ramp(output.gain, 0, now, fadeSeconds);
    // Stop on the audio clock: background suspension also freezes the fade.
    for (const [source, { end }] of sources) {
      if (end > now + fadeSeconds) source.stop(now + fadeSeconds);
    }
  }

  function dispose() {
    for (const [source, { release }] of sources) {
      source.stop();
      release();
    }
    output.disconnect();
    disposers.delete(dispose);
  }

  disposers.add(dispose);
  return { wind, hum, tone, modulate, band, pulse, fadeIn, fadeOut };
}

function birds(layer, at, forest) {
  const base = forest ? random(1180, 2100) : random(1830, 2900);
  const count = Math.floor(random(2, forest ? 6 : 4));
  for (let i = 0; i < count; i++) {
    const hz = base * random(0.9, 1.12);
    const length = random(0.1, 0.22);
    const envelope = layer.pulse(at, length, 0.024, random(0.017, 0.034));
    const pitch = layer.tone(envelope, hz, at, length);
    pitch.setValueAtTime(hz, at);
    pitch.exponentialRampToValueAtTime(hz * random(1.12, 1.4), at + length * 0.32);
    pitch.exponentialRampToValueAtTime(hz * 0.84, at + length);
    layer.modulate(pitch, hz * 0.51, hz * 0.18, at, length);
    at += length + random(0.02, 0.12);
  }
}

function gull(layer, at) {
  const hz = random(660, 880);
  for (const length of [0.68, 0.41]) {
    const envelope = layer.pulse(at, length, 0.14, 0.03);
    const pitch = layer.tone(envelope, hz, at, length, 'triangle');
    pitch.setValueAtTime(hz, at);
    pitch.linearRampToValueAtTime(hz * 1.58, at + 0.14);
    pitch.exponentialRampToValueAtTime(hz * 0.72, at + length);
    layer.modulate(pitch, 17, 32, at, length);
    at += length + 0.1;
  }
}

function chime(layer, at) {
  const hz = random(740, 1190);
  for (const [ratio, length, volume] of [[1, 2.8, 0.012], [2.71, 1.3, 0.0035], [4.13, 0.7, 0.0015]]) {
    layer.tone(layer.pulse(at, length, 0.016, volume), hz * ratio, at, length);
  }
}

function crackle(layer, at) {
  const count = Math.floor(random(1, 5));
  for (let i = 0; i < count; i++) {
    const length = random(0.024, 0.095);
    const envelope = layer.pulse(at, length, 0.0015, random(0.05, 0.19));
    layer.band(envelope, random(650, 4800), 1.1, at, length);
    at += random(0.012, 0.065);
  }
}

// Continuous beds run on Web Audio's clock. Only the intermittent events
// need a wake-up; each returns the delay until its next occurrence in seconds.
const soundscapes = {
  buena_village(layer) {
    layer.wind(360, 0.21, 0.086, 0.43);
    layer.wind(1150, 0.044, 0.14, 0.55);
    return at => { birds(layer, at, false); return random(3.2, 8); };
  },
  wind_port(layer) {
    layer.wind(225, 0.32, 0.136, 0.61);
    layer.wind(1550, 0.115, 0.14, 0.87, 0.57);
    layer.wind(3300, 0.032, 0.21, 0.79);
    return at => { gull(layer, at); return random(6, 14); };
  },
  sharia(layer) {
    layer.wind(145, 0.145, 0.057, 0.35, 1.1);
    return at => { chime(layer, at); return random(8, 17); };
  },
  magic_ruins(layer) {
    layer.hum(76, 0.025, 0.095);
    layer.wind(180, 0.12, 0.12, 0.32);
    layer.wind(1850, 0.024, 0.47, 0.5);
    return at => { crackle(layer, at); return random(0.09, 0.48); };
  },
  ancient_forest_clearing(layer) {
    layer.wind(580, 0.116, 0.13, 0.45);
    layer.wind(3250, 0.048, 0.31, 0.72);
    layer.wind(5700, 0.019, 1.79, 0.53);
    return at => { birds(layer, at, true); return random(1.8, 5.2); };
  },
  ars(layer) {
    layer.wind(270, 0.14, 0.073, 0.28);
    layer.hum(118, 0.022, 0.061);
    layer.hum(119.3, 0.012, 0.084);
  },
};

function playNotes(layer, at, pitches, spacing, length, volume) {
  for (const hz of pitches) {
    layer.tone(layer.pulse(at, length, 0.012, volume), hz, at, length);
    at += spacing;
  }
}

function rustle(layer, at, length) {
  const sweep = layer.band(layer.pulse(at, length, length * 0.24, 0.16), 1100, 0.75, at, length);
  sweep.setValueAtTime(1100, at);
  sweep.linearRampToValueAtTime(4200, at + length * 0.31);
  sweep.linearRampToValueAtTime(720, at + length * 0.88);
  const fold = at + length * 0.56;
  layer.band(layer.pulse(fold, 0.1, 0.007, 0.15), 610, 0.85, fold, 0.1);
}

export function createAudioEngine() {
  // Includes outgoing layers until their last scheduled source has ended.
  const disposers = new Set();
  let context, master, ambience, noise, effects, layer, emit, timer;
  let sceneId = 'title';
  let { volume, muted } = readSettings();
  let lastHover = -Infinity;
  let ducked = false;
  let paused = false;
  let disposed = false;

  function schedule() {
    clearTimeout(timer);
    if (!emit || paused || disposed || context.state !== 'running') return;
    function trigger() {
      if (context.state !== 'running') return;
      const delay = emit(context.currentTime + 0.015);
      timer = setTimeout(trigger, delay * 1000);
    }
    timer = setTimeout(trigger, sceneId === 'magic_ruins' ? 150 : random(1200, 3200));
  }

  function switchLayer() {
    layer?.fadeOut();
    layer = null;
    emit = null;
    if (sceneId && sceneId !== 'title') {
      layer = createLayer(context, noise, ambience, disposers);
      layer.fadeIn();
      emit = soundscapes[sceneId](layer);
    }
    schedule();
  }

  function setScene(id) {
    const next = id === 'title' || Object.hasOwn(soundscapes, id) ? id : null;
    if (next === sceneId || disposed) return;
    const titleChanged = next === 'title' || sceneId === 'title';
    sceneId = next;
    if (context) {
      if (titleChanged) ramp(master.gain, masterLevel(), context.currentTime, 0.25);
      switchLayer();
    }
  }

  // Called synchronously from a trusted gesture, before the title animation.
  function unlock() {
    if (disposed || paused) return;
    if (!context) {
      const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Audio) return;
      try {
        context = new Audio();
      } catch {
        return; // Audio device unavailable; a later gesture may retry.
      }
      master = gain(context, context.destination, masterLevel());
      ambience = gain(context, master, ducked ? 0.4 : 1);
      noise = makeNoise(context);
      effects = createLayer(context, noise, master, disposers);
      context.onstatechange = schedule;
      switchLayer();
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  function setPaused(value) {
    if (paused === value || disposed) return;
    paused = value;
    if (!context) return;
    clearTimeout(timer);
    const change = paused ? context.suspend() : context.resume();
    change.catch(() => {}); // A browser may require another user gesture.
  }

  function setDucked(value) {
    if (ducked === value) return;
    ducked = value;
    if (ambience) ramp(ambience.gain, ducked ? 0.4 : 1, context.currentTime, 0.2);
  }

  function masterLevel() {
    return muted || sceneId === 'title' ? 0 : volume;
  }

  function applySettings(save) {
    if (master) ramp(master.gain, masterLevel(), context.currentTime);
    if (!save) return;
    try {
      localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify({ volume, muted }));
    } catch { /* Keep the active controls usable when storage is unavailable. */ }
  }

  function syncSettings() {
    ({ volume, muted } = readSettings());
    applySettings(false);
  }

  function setVolume(value) {
    if (!Number.isFinite(value) || disposed) return;
    volume = Math.min(1, Math.max(0, value));
    applySettings(true);
  }

  function setMuted(value) {
    if (disposed) return;
    muted = Boolean(value);
    applySettings(true);
  }

  function canPlay() {
    return !disposed && !paused && masterLevel() > 0 && context?.state === 'running';
  }

  function playJournal(opening) {
    if (!canPlay()) return;
    const at = context.currentTime;
    rustle(effects, at, opening ? 0.36 : 0.3);
    playNotes(effects, at + 0.05, opening ? [523, 587, 659] : [659, 587, 523], 0.067, 0.3, 0.037);
  }

  function playPageTurn(direction) {
    if (!canPlay()) return;
    const at = context.currentTime;
    rustle(effects, at, 0.24);
    playNotes(effects, at + 0.032, direction < 0 ? [784, 698] : [698, 784], 0.055, 0.21, 0.029);
  }

  function playUnlock() {
    if (!canPlay()) return;
    playNotes(effects, context.currentTime, [659, 831, 988, 1318], 0.085, 0.62, 0.056);
  }

  function playButton(hover) {
    if (!canPlay()) return;
    const at = context.currentTime;
    if (hover && at - lastHover < 0.085) return;
    if (hover) lastHover = at;
    const length = hover ? 0.09 : 0.13;
    const envelope = effects.pulse(at, length, hover ? 0.012 : 0.004, hover ? 0.018 : 0.039);
    const pitch = effects.tone(envelope, hover ? 880 : 620, at, length);
    if (!hover) {
      pitch.setValueAtTime(620, at);
      pitch.exponentialRampToValueAtTime(380, at + 0.055);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(timer);
    if (!context) return;
    context.onstatechange = null;
    for (const release of disposers) release();
    ambience.disconnect();
    master.disconnect();
    const closing = context.close();
    context = layer = effects = emit = noise = master = ambience = null;
    return closing;
  }

  return {
    unlock, setScene, setPaused, setDucked, playJournal, playPageTurn, playUnlock, playButton, dispose,
    syncSettings,
    get volume() { return volume; }, get muted() { return muted; }, setVolume, setMuted,
  };
}
