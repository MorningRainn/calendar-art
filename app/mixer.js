(() => {
  'use strict';
  const tracks = [
    ['rain', '细雨', 'cloud-rain'], ['waves', '海浪', 'waves'],
    ['fire', '壁炉', 'flame'], ['wind', '林风', 'wind'],
    ['brown', '棕噪声', 'audio-lines'], ['birds', '鸟鸣', 'bird']
  ];
  const keys = tracks.map(([key]) => key);
  const levelsOf = values => Object.fromEntries(keys.map((key, i) => [key, values[i]]));
  const presets = [
    {name: '窗边听雨', icon: 'cloud-rain', levels: levelsOf([68, 0, 0, 23, 16, 0])},
    {name: '清晨山林', icon: 'trees', levels: levelsOf([0, 0, 0, 50, 0, 60])},
    {name: '海岸漫步', icon: 'waves', levels: levelsOf([0, 74, 0, 21, 0, 0])},
    {name: '夜读炉火', icon: 'flame', levels: levelsOf([8, 0, 85, 0, 33, 0])}
  ];
  const times = [0, 15, 25, 30, 45, 60, 90];
  const icon = name => window.ui.icon(name);
  const escape = text => window.ui.esc(text);
  const clamp = (n, fallback = 0) => Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
  const cleanLevels = levels => levelsOf(keys.map(k => clamp(levels?.[k])));
  const equalLevels = (a, b) => keys.every(k => a[k] === b[k]);
  const audible = levels => keys.some(k => levels[k] > 0);
  const remembered = {};
  let playing = false, deadline = 0, run = 0, mutedLevel = 55, draft = null;
  let normalized, lastFade = 1;

  function settings() {
    const state = window.ui.data;
    if (normalized && state.mix === normalized) return normalized;
    const m = state.mix || {};
    const favorites = [];
    for (const entry of Array.isArray(m.favorites) ? m.favorites.slice(0, 12) : []) {
      const name = typeof entry?.name === 'string' ? entry.name.trim().slice(0, 18) : '';
      const levels = cleanLevels(entry?.levels);
      if (name && audible(levels) && !favorites.some(f => f.name === name)) favorites.push({name, levels});
    }
    normalized = state.mix = {
      volume: clamp(m.volume, 55),
      levels: keys.some(k => Number.isFinite(m.levels?.[k])) ? cleanLevels(m.levels) : {...presets[0].levels},
      minutes: times.includes(m.minutes) ? m.minutes : 0,
      favorites
    };
    return normalized;
  }

  function selected(m) {
    return [...m.favorites, ...presets].find(s => equalLevels(s.levels, m.levels));
  }

  function left() {
    if (!deadline) return '';
    const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function slider(key, value, title) {
    return `<input class="mix-range" data-mix="${key}" type="range" aria-label="${title}" min="0" max="100" value="${value}">
      <output class="mix-level" data-mix-output="${key}">${value}%</output>`;
  }

  function transport(full) {
    const label = playing ? '暂停环境声' : '播放环境声';
    return `<button type="button" class="mix-transport ${full ? 'mix-wide' : ''}" data-action="mix-play" aria-label="${label}" title="${label}">
      ${icon(playing ? 'pause' : 'play')}${full ? label : ''}</button>`;
  }

  function panel() {
    const m = settings();
    const current = selected(m);
    return `<section class="mix-page">
      <div class="mix-top"><h1>环境声音</h1>${transport(true)}</div>
      <div class="mix-presets">${presets.map((s, index) =>
        `<button type="button" data-action="mix-scene" data-id="${index}" aria-pressed="${current === s}">
          ${icon(s.icon)}<span>${s.name}</span></button>`).join('')}</div>
      <div class="mix-heading"><h2>混音台</h2>
        <button type="button" class="mix-link" data-action="mix-name">${icon('bookmark-plus')}收藏当前混音</button>
      </div>
      ${draft !== null ? `<div class="mix-editor">
        <input data-mix="draft" type="text" aria-label="混音名称" placeholder="混音名称" maxlength="18" value="${escape(draft)}">
        <button type="button" class="mix-link" data-action="mix-save">保存</button>
        <button type="button" class="mix-link" data-action="mix-cancel">取消</button></div>` : ''}
      <div class="mix-tracks">${tracks.map(([key, label, symbol]) =>
        `<div class="mix-track">
          <button type="button" class="mix-track-key" data-action="mix-channel" data-id="${key}" aria-pressed="${!!m.levels[key]}"
            title="开关${label}">${icon(symbol)}<span>${label}</span></button>
          ${slider(key, m.levels[key], label + '音量')}</div>`).join('')}
      </div>
      <div class="mix-main-volume">
        <button type="button" class="mix-track-key" data-action="mix-mute" title="切换静音" aria-pressed="${!!m.volume}">${icon('volume-2')}总音量</button>
        ${slider('volume', m.volume, '总音量')}
      </div>
      <div class="mix-timing">
        <h2>${icon('timer')}定时淡出</h2>
        <div class="mix-choices">${times.map(t =>
          `<button type="button" data-action="mix-time" data-id="${t}" aria-pressed="${m.minutes === t}">${t ? t + ' 分' : '关闭'}</button>`).join('')}</div>
      </div>
      ${m.favorites.length ? `<div class="mix-heading"><h2>我的收藏</h2></div>
        <div class="mix-favorites">${m.favorites.map((s, index) =>
          `<div class="mix-fav"><button type="button" data-action="mix-favorite" data-id="${index}" aria-pressed="${current === s}">
             ${icon('bookmark')}<span>${escape(s.name)}</span></button>
            <button type="button" data-action="mix-remove" data-id="${index}" title="移除收藏" aria-label="移除收藏">${icon('x')}</button></div>`).join('')}</div>` : ''}
    </section>`;
  }

  function bar() {
    const m = settings();
    return `<div class="mix-bar">
      ${transport(false)}
      <button type="button" class="mix-now" data-action="nav" data-id="sounds" title="打开环境声音">
        <span class="mix-now-name">${escape(selected(m)?.name || '自定义混音')}</span>
        <small>${playing ? '正在播放' : '环境声音'}</small>
      </button>
      <div class="mix-motion ${playing ? 'mix-playing' : ''}" aria-hidden="true">
        ${'<i></i>'.repeat(21)}
      </div>
      <button type="button" class="mix-clock" data-action="nav" data-id="sounds" title="设置定时淡出">
        ${icon('timer')}<span data-mix-clock>${left() || (m.minutes ? m.minutes + ' 分钟' : '定时关闭')}</span>
      </button>
      <button type="button" class="mix-sound" data-action="mix-mute" aria-label="切换静音" title="切换静音" aria-pressed="${!!m.volume}">
        ${icon('volume-2')}${icon('volume-x')}</button>
      ${slider('volume', m.volume, '环境声总音量')}
      <button type="button" class="mix-tools" data-action="nav" data-id="sounds" title="混音台" aria-label="混音台">${icon('sliders-horizontal')}</button>
    </div>`;
  }

  function arm() {
    const m = settings();
    deadline = playing && m.minutes ? Date.now() + m.minutes * 60000 : 0;
    lastFade = 1;
  }

  function stop() {
    ++run;
    playing = false;
    deadline = 0;
    lastFade = 1;
    window.soundEngine?.stop();
  }

  function failure() {
    stop();
    window.ui.render();
    window.ui.toast('环境声无法播放，请检查音频输出。');
  }

  function sync() {
    if (!playing) return;
    const m = settings();
    try { window.soundEngine.update(m.levels, m.volume * lastFade); }
    catch { failure(); }
  }

  async function start() {
    const m = settings();
    if (!audible(m.levels)) return window.ui.toast('请先开启一个声道。');
    if (!m.volume) m.volume = mutedLevel;
    playing = true;
    arm();
    const ticket = ++run;
    try {
      const pending = window.soundEngine.play(m.levels, m.volume);
      window.ui.save();
      window.ui.render();
      await pending;
    } catch {
      if (ticket === run) failure();
    }
  }

  function handle(action, el) {
    const ui = window.ui;
    const m = settings();
    const key = el.dataset.id, index = Number(key);
    switch (action) {
      case 'mix-play':
        if (!playing) return start();
        stop();
        break;
      case 'mix-scene':
      case 'mix-favorite': {
        const choice = (action === 'mix-scene' ? presets : m.favorites)[index];
        if (!choice) return;
        m.levels = {...choice.levels};
        if (!playing) return start();
        break;
      }
      case 'mix-mute':
        if (m.volume) {
          mutedLevel = m.volume;
          m.volume = 0;
        } else m.volume = mutedLevel;
        break;
      case 'mix-channel':
        if (!keys.includes(key)) return;
        if (m.levels[key]) {
          remembered[key] = m.levels[key];
          m.levels[key] = 0;
        } else m.levels[key] = remembered[key] || 50;
        break;
      case 'mix-time':
        if (!times.includes(index)) return;
        m.minutes = index;
        arm();
        break;
      case 'mix-name':
        draft = '';
        ui.render();
        document.querySelector('[data-mix="draft"]')?.focus();
        return;
      case 'mix-cancel':
        draft = null;
        break;
      case 'mix-save': {
        const name = (document.querySelector('[data-mix="draft"]')?.value || '').trim().slice(0,18);
        if (!name) return ui.toast('请输入混音名称。');
        if (!audible(m.levels)) return ui.toast('请先开启一个声道。');
        if (m.favorites.length >= 12) return ui.toast('最多收藏 12 个混音。');
        if (m.favorites.some(s => s.name === name || equalLevels(s.levels, m.levels))) {
          return ui.toast('该名称或混音已收藏。');
        }
        m.favorites.unshift({name, levels: {...m.levels}});
        draft = null;
        break;
      }
      case 'mix-remove':
        if (!m.favorites[index]) return;
        m.favorites.splice(index, 1);
        break;
      default: return;
    }
    sync();
    ui.save();
    ui.render();
  }

  // Preserve focus and pointer capture while a fader is being dragged.
  function input(el) {
    const key = el.dataset.mix;
    if (!key) return;
    if (key === 'draft') {
      draft = el.value.slice(0,18);
      return;
    }
    const m = settings();
    const value = clamp(Number(el.value));
    if (key === 'volume') {
      m.volume = value;
      if (value) mutedLevel = value;
      document.querySelectorAll('[data-action="mix-mute"]').forEach(b => b.setAttribute('aria-pressed', !!value));
    } else if (keys.includes(key)) {
      m.levels[key] = value;
      if (value) remembered[key] = value;
      document.querySelector(`[data-action="mix-channel"][data-id="${key}"]`)?.setAttribute('aria-pressed', !!value);
      const current = selected(m);
      document.querySelectorAll('.mix-now-name').forEach(e => e.textContent = current?.name || '自定义混音');
      for (const [action, scenes] of [['mix-scene', presets], ['mix-favorite', m.favorites]]) {
        document.querySelectorAll(`[data-action="${action}"]`).forEach(b =>
          b.setAttribute('aria-pressed', scenes[Number(b.dataset.id)] === current));
      }
    } else return;
    document.querySelectorAll(`input[data-mix="${key}"]`).forEach(e => e.value = value);
    document.querySelectorAll(`[data-mix-output="${key}"]`).forEach(e => e.textContent = value + '%');
    sync();
    window.ui.save();
  }

  function tick() {
    if (!deadline) return;
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      stop();
      window.ui.render();
      return;
    }
    const factor = Math.min(1, remaining / 10000);
    if (lastFade !== factor) {
      lastFade = factor;
      sync();
    }
    document.querySelectorAll('[data-mix-clock]').forEach(e => e.textContent = left());
  }

  window.mixer = {panel, bar, handle, input, tick, stop, isPlaying: () => playing};
})();
