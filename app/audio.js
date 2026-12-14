// All six soundscapes are generated locally. No recordings or network access.
(() => {
  'use strict';

  const rate = 24000;
  const tau = Math.PI * 2;
  const durations = {rain: 12.7, waves: 23, fire: 15.2, wind: 19, brown: 8, birds: 39};
  const unit = value => Math.max(0, Math.min(1, (Number(value) || 0) / 100));
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  let context, current, fading;
  const sources = new Set();

  function getContext() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('当前环境不支持 Web Audio，请使用桌面版或新版浏览器。');
    if (!context || context.state === 'closed') context = new Audio();
    return context;
  }

  function closeIfIdle() {
    if (!current && !sources.size && context) {
      const idle = context;
      context = null;
      fading = null;
      if (idle.state !== 'closed') idle.close().catch(() => {});
    }
  }

  function start(source, gain, at) {
    source.connect(gain);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (fading) {
        for (const [kind, layer] of fading.layers) {
          if (layer.source === source) fading.layers.delete(kind);
        }
        if (!fading.layers.size) {
          fading.master.disconnect();
          fading = null;
        }
      }
      sources.delete(source);
      closeIfIdle();
    };
    source.start(at);
    sources.add(source);
  }

  function ramp(param, target, duration) {
    const t = context.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else {
      const level = param.value;
      param.cancelScheduledValues(t);
      param.setValueAtTime(level, t);
    }
    param.linearRampToValueAtTime(target, t + duration);
  }

  // Separate frequency bands give each ambience a different texture.
  function bed(data, kind) {
    let low = 0, mid = 0, high = 0, drift = 0;
    const step = tau / data.length;
    let swell = 0, gust = 0, breeze = 0;
    for (let i = 0; i < data.length; i++) {
      const white = 2 * Math.random() - 1;
      low += 0.026 * (white - low);
      mid += 0.15 * (white - mid);
      high += 0.54 * (white - high);
      drift += 0.006 * (white - drift);
      // Slow wave and breeze envelopes need only 200 updates per second.
      if (i % 120 === 0) {
        const phase = i * step;
        if (kind === 'waves') {
          swell = 0.51 + 0.36 * Math.sin(3 * phase + 0.7 * Math.sin(phase))
            + 0.13 * Math.sin(5 * phase);
        } else if (kind === 'wind') {
          gust = 0.65 + 0.23 * Math.cos(4 * phase) + 0.12 * Math.sin(7 * phase);
          breeze = 0.13 * Math.sin(phase);
        }
      }
      switch (kind) {
        case 'brown':
          data[i] = 2.8 * (drift - 0.1 * low);
          break;
        case 'rain':
          data[i] = 0.14 * (high - mid) + 0.2 * mid + 0.14 * low;
          break;
        case 'fire':
          data[i] = 0.3 * low + 0.066 * high;
          break;
        case 'waves':
          data[i] = (0.5 + swell) * low + swell * swell * 0.4 * (high - mid);
          break;
        case 'wind':
          data[i] = gust * (0.95 * low + 0.3 * (mid - low)) + breeze * mid;
          break;
      }
    }
    // Taper the seam to eliminate clicks when a noise buffer wraps.
    for (let i = 0; i < 96; i++) {
      data[i] *= i / 96;
      data[data.length - 1 - i] *= i / 96;
    }
  }

  function accents(data, kind) {
    const rain = kind === 'rain';
    const seconds = data.length / rate;
    for (let t = 0.02; t < seconds - 0.12; t += random(0.005, rain ? 0.035 : 0.28)) {
      const pos = Math.floor(t * rate);
      const length = Math.floor(rate * random(0.012, rain ? 0.055 : 0.1));
      const pitch = tau * random(650, 3600) / rate;
      const level = rain ? random(0.018, 0.12) : random(0.06, 0.35);
      for (let i = 0; i < length; i++) {
        const x = i / length;
        const strike = rain ? Math.sin(pitch * i * (1 - 0.09 * x)) : random(-1, 1);
        data[pos + i] += strike * level * Math.min(1, i / 10) * (1 - x) ** (rain ? 4 : 9);
      }
    }
  }

  function song(data) {
    const seconds = data.length / rate;
    for (let t = random(0.12, 0.4); t < seconds - 1.3; t += random(2.1, 5.3)) {
      const pitch = random(1400, 2800);
      const count = Math.floor(random(2, 6));
      for (let note = 0; note < count; note++) {
        const pos = Math.floor((t + note * 0.21) * rate);
        const length = Math.floor(rate * random(0.085, 0.19));
        const base = pitch * random(0.85, 1.12);
        const glide = random(-580, 740);
        let phase = 0;
        for (let i = 0; i < length; i++) {
          const x = i / length;
          phase += tau * (base + glide * x + 230 * Math.sin(tau * x)) / rate;
          data[pos + i] += 0.095 * Math.sin(Math.PI * x) ** 2
            * (Math.sin(phase) + 0.13 * Math.sin(phase * 2));
        }
      }
    }
  }

  function makeLayer(kind, mix) {
    const buffer = context.createBuffer(2, Math.round(durations[kind] * rate), rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      if (kind === 'birds') song(data);
      else {
        bed(data, kind);
        if (kind === 'rain' || kind === 'fire') accents(data, kind);
      }
    }
    // Some crossfeed keeps close listening with headphones comfortable.
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    for (let i = 0; i < left.length; i++) {
      const cross = 0.23 * (right[i] - left[i]);
      left[i] += cross;
      right[i] -= cross;
    }
    const source = context.createBufferSource();
    source.loop = true;
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(mix.master);
    start(source, gain, context.currentTime);
    return {source, gain};
  }

  function update(levels = {}, volume = 100) {
    if (!current) return;
    let power = 0;
    for (const kind of Object.keys(durations)) {
      const level = unit(levels?.[kind]);
      let layer = current.layers.get(kind);
      if (level && !layer) {
        layer = makeLayer(kind, current);
        current.layers.set(kind, layer);
      }
      if (layer) {
        ramp(layer.gain.gain, level, 0.065);
        if (!level) {
          layer.source.stop(context.currentTime + 0.075);
          current.layers.delete(kind);
        }
      }
      power += level * level;
    }
    ramp(current.master.gain, 0.85 * unit(volume) / Math.sqrt(Math.max(1, power)), 0.09);
  }

  function finish(mix, seconds) {
    ramp(mix.master.gain, 0, seconds);
    for (const {source} of mix.layers.values()) source.stop(context.currentTime + seconds + 0.01);
  }

  function stop(fadeSeconds = 0.4) {
    if (!current) return;
    const seconds = Number.isFinite(fadeSeconds) ? Math.max(0.015, fadeSeconds) : 0.4;
    fading = current;
    current = null;
    finish(fading, seconds);
    closeIfIdle();
  }

  async function play(levels, volume) {
    const audio = getContext();
    if (fading) {
      if (fading.master.context === audio) finish(fading, 0.03);
      fading = null;
    }
    if (!current) {
      const master = audio.createGain();
      master.gain.value = 0;
      master.connect(audio.destination);
      current = {master, layers: new Map()};
    }
    const mix = current;
    try {
      update(levels, volume);
      if (audio.state !== 'running') await audio.resume();
    } catch (error) {
      if (current === mix) stop(0);
      throw error;
    }
  }

  async function chime() {
    const audio = getContext();
    const at = audio.currentTime + 0.012;
    for (const [pitch, delay] of [[659.25, 0], [987.77, 0.19]]) {
      const bell = audio.createOscillator();
      bell.frequency.value = pitch;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0, at + delay);
      gain.gain.linearRampToValueAtTime(0.106, at + delay + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + delay + 1.4);
      gain.connect(audio.destination);
      start(bell, gain, at + delay);
      bell.stop(at + delay + 1.45);
    }
    if (audio.state !== 'running') await audio.resume();
  }

  window.soundEngine = {play, update, stop, chime};
})();
