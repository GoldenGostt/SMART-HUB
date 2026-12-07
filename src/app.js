'use strict';
/* =========================================================
   SMART HUB · lógica de la interfaz
   Funciona en el navegador (modo web) y dentro de Electron
   (window.hub lo expone preload.js).
   ========================================================= */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const hub = window.hub || null;
  const STORE_KEY = 'smarthub.v1';
  const TABS = ['home', 'apps', 'movies', 'music', 'settings'];

  /* ---------- Aplicaciones por defecto ----------
     Solo abren la web oficial (o la app instalada si la añades tú).
     Para usar un logotipo oficial: guarda la imagen en src/assets/
     y añade  logo: 'assets/netflix.png'  a la aplicación. */
  const DEFAULT_APPS = [
    { id: 'netflix', name: 'Netflix',       url: 'https://www.netflix.com',      c1: '#5c0a10', c2: '#e50914', glyph: 'N' },
    { id: 'youtube', name: 'YouTube',       url: 'https://www.youtube.com',      c1: '#7a0b0b', c2: '#ff2d2d', glyph: '▶' },
    { id: 'disney',  name: 'Disney+',       url: 'https://www.disneyplus.com',   c1: '#0a1a4f', c2: '#1a49d6', glyph: 'D+' },
    { id: 'spotify', name: 'Spotify',       url: 'https://open.spotify.com',     c1: '#075c2a', c2: '#1db954', glyph: '♪', music: true },
    { id: 'twitch',  name: 'Twitch',        url: 'https://www.twitch.tv',        c1: '#3a1f7a', c2: '#9146ff', glyph: 'T' },
    { id: 'prime',   name: 'Prime Video',   url: 'https://www.primevideo.com',   c1: '#003a57', c2: '#00a8e1', glyph: 'prime' },
    { id: 'browser', name: 'Navegador',     url: 'https://www.google.com',       c1: '#0b2a55', c2: '#1677ff', glyph: '◎' },
    { id: 'ytmusic', name: 'YouTube Music', url: 'https://music.youtube.com',    c1: '#5a0a1e', c2: '#ff3d5a', glyph: '♫', music: true },
  ];
  const PLATFORM_IDS = ['netflix', 'disney', 'prime', 'youtube'];

  /* ---------- Colores de fondo (con su paleta recomendada) y paletas ---------- */
  const PALETTES = [
    ['Azul y verde', '#1677FF', '#00C985'], ['Océano', '#1677FF', '#35A7FF'], ['Esmeralda', '#00A878', '#00C985'],
    ['Violeta y rosa', '#7C3AED', '#EC4899'], ['Atardecer', '#F97316', '#EC4899'], ['Fuego', '#EF4444', '#F59E0B'],
    ['Oro', '#F59E0B', '#FDE047'], ['Menta y cian', '#14B8A6', '#22D3EE'], ['Lima', '#84CC16', '#22C55E'],
    ['Rosa y azul', '#EC4899', '#3B82F6'], ['Hielo', '#38BDF8', '#E0F2FE'], ['Púrpura y cian', '#8B5CF6', '#06B6D4'],
  ];
  const BG_COLORS = [   // [nombre, color, índice de su paleta recomendada]
    ['Azul noche', '#07111F', 0], ['Negro', '#050507', 10], ['Grafito', '#14161C', 8], ['Azul marino', '#08142E', 1],
    ['Índigo', '#0E0B2B', 11], ['Violeta noche', '#150A28', 3], ['Vino', '#21091A', 9], ['Rojo oscuro', '#1E0909', 5],
    ['Café', '#1A110A', 6], ['Verde bosque', '#07180F', 2], ['Turquesa oscuro', '#061C20', 7], ['Gris azulado', '#101722', 4],
  ];
  const HEX = /^#[0-9a-f]{6}$/i;
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const toHex = v => '#' + v.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return toHex(A.map((x, i) => x + (B[i] - x) * t)); };
  const lum = c => { const [r, g, b] = rgb(c); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };

  /* ---------- Estado guardado ---------- */
  const defaults = () => ({
    order: DEFAULT_APPS.map(a => a.id),
    favorites: ['netflix', 'youtube', 'disney', 'spotify', 'twitch', 'prime'],
    custom: [],
    list: [],
    bgBase: '#07111F',          // color de fondo
    pa: '#1677FF',              // paleta: color principal
    pb: '#00C985',              // paleta: color secundario
    bgMode: 'color',            // 'color' | 'image'
    bgImage: null,              // id de la imagen elegida
    bgDim: 55,                  // oscurecer imagen (0-100)
    bgBlur: 0,                  // desenfoque de la imagen (px)
    images: [],                 // imágenes añadidas: { id, name, kind: 'file' | 'url', url? }
    anim: 'normal',
    openMode: 'app',   // 'app' = dentro de SMART HUB · 'browser' = navegador del sistema
  });
  let state = load();
  function load() {
    try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE_KEY)) || {}); }
    catch { return defaults(); }
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* sin almacenamiento */ } }

  const allApps = () => {
    const map = new Map([...DEFAULT_APPS, ...state.custom].map(a => [a.id, a]));
    const ids = state.order.filter(id => map.has(id));
    for (const id of map.keys()) if (!ids.includes(id)) ids.push(id);
    return ids.map(id => map.get(id));
  };

  /* ---------- Utilidades ---------- */
  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(kid));
    }
    return el;
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const animFactor = () => ({ off: 0, low: .5, normal: 1, high: 1.3 }[state.anim] ?? 1);
  const isVisible = el => el.getClientRects().length > 0 && !el.disabled;

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  function normalizeTarget(raw) {
    const t = (raw || '').trim();
    if (!t) return null;
    if (/^https?:\/\//i.test(t)) return t;
    if (/^[a-zA-Z]:[\\/]/.test(t) || /^\\\\/.test(t)) return t;               // ruta de Windows
    if (/\.(exe|lnk|bat|cmd|msi)$/i.test(t)) return null;                      // ruta incompleta
    if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)) return 'https://' + t;          // dominio sin https
    return null;
  }

  async function openTarget(t) {
    if (hub) return hub.open(t, { inApp: state.openMode !== 'browser' });
    if (/^https?:\/\//i.test(t)) { window.open(t, '_blank', 'noopener'); return { ok: true }; }
    return { ok: false, error: 'Abrir programas del PC solo funciona en la app de escritorio.' };
  }

  let launching = false;
  async function launch(name, c1, c2, rawTarget) {
    if (launching) return;
    const target = normalizeTarget(rawTarget);
    if (!target) { toast('Este elemento no tiene un enlace válido para abrir.'); return; }
    launching = true;
    const el = $('#launch');
    el.style.setProperty('--c1', c1 || '#1677FF');
    el.style.setProperty('--c2', c2 || '#00C985');
    $('#launch-name').textContent = name;
    const inApp = !!hub && state.openMode !== 'browser' && /^https?:\/\//i.test(target);
    $('.launch-sub').textContent = inApp
      ? 'Para volver a SMART HUB: pulsa Esc dos veces (mando: Select + Start)' : 'Abriendo…';
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add('on');
    await sleep(650 * animFactor());
    let res;
    try { res = await openTarget(target); } catch (e) { res = { ok: false, error: 'No se pudo abrir.' }; }
    await sleep(500 * animFactor() + (inApp ? 1600 : 150));
    el.classList.remove('on');
    await sleep(300 * animFactor());
    el.hidden = true;
    launching = false;
    if (res && res.ok === false) toast(res.error || 'No se pudo abrir.');
  }
  const openApp = app => launch(app.name, app.c1, app.c2, app.url);

  /* ---------- Componentes ---------- */
  // Icono de la web (necesita Internet); se usa si no hay un logo propio en src/assets/logos/
  const faviconUrl = u => /^https?:\/\//i.test(u || '')
    ? 'https://www.google.com/s2/favicons?sz=128&domain_url=' + encodeURIComponent(u) : null;

  // Logo: 1) el que pongas en src/assets/logos/<id>.svg|png  2) el icono de la web  3) una letra
  function logoArt(app) {
    const holder = h('span', { class: 'logo-holder' });
    const fav = faviconUrl(app.url);
    const sources = [app.logo, `assets/logos/${app.id}.svg`, `assets/logos/${app.id}.png`, fav].filter(Boolean);
    const glyph = () => holder.replaceChildren(
      h('span', { class: 'glyph', style: app.glyph === 'prime' ? 'font-size:2.6rem;font-style:italic;text-transform:lowercase' : null }, app.glyph));
    const tryNext = i => {
      if (i >= sources.length) { glyph(); return; }
      const img = h('img', { class: 'logo' + (sources[i] === fav ? ' fav' : ''), src: sources[i], alt: '' });
      img.addEventListener('error', () => tryNext(i + 1));
      holder.replaceChildren(img);
    };
    tryNext(0);
    return holder;
  }

  function appCard(app, i = 0) {
    const art = logoArt(app);
    return h('button', {
      type: 'button', class: 'card app-card focusable', style: `--c1:${app.c1};--c2:${app.c2};--i:${i}`,
      dataset: app.custom ? { removable: 'app:' + app.id } : {}, onclick: () => openApp(app),
    }, h('div', { class: 'card-art' }, art), h('div', { class: 'card-name' }, app.name));
  }

  function addCard(label, kind, onclick, i = 0) {
    return h('button', { type: 'button', class: `card add-card ${kind} focusable`, style: `--i:${i}`, onclick },
      h('div', {}, h('span', { class: 'plus' }, '+'), label));
  }

  function posterCard(item, i = 0) {
    const hue = hash(item.title) % 360;
    const art = h('div', { class: 'poster-art', style: `--c1:hsl(${hue} 55% 20%);--c2:hsl(${(hue + 40) % 360} 65% 38%)` });
    const letter = h('span', { class: 'glyph' }, [...item.title][0].toUpperCase());
    if (item.image && /^https?:\/\//i.test(item.image)) {
      const img = h('img', { src: item.image, alt: '', loading: 'lazy' });
      img.addEventListener('error', () => { img.remove(); art.append(letter); });
      art.append(img);
    } else art.append(letter);
    const meta = [item.type === 'serie' ? 'Serie' : 'Película', item.note].filter(Boolean).join(' · ');
    return h('button', {
      type: 'button', class: 'card poster focusable', style: `--i:${i}`,
      dataset: { removable: 'list:' + item.id },
      onclick: () => launch(item.title, `hsl(${hue} 55% 20%)`, `hsl(${(hue + 40) % 360} 65% 38%)`, item.url),
    }, art, h('div', { class: 'poster-title' }, item.title), h('div', { class: 'poster-meta' }, meta));
  }

  const section = (title, ...content) => h('section', { class: 'sec' }, h('h2', {}, title), ...content);
  // Fila de tarjetas de aplicación (rejilla que ajusta las columnas al ancho de pantalla)
  const row = (...kids) => h('div', { class: 'row apps' }, ...kids);

  /* ---------- Vistas ---------- */
  function renderHome() {
    const apps = allApps();
    const favs = state.favorites.map(id => apps.find(a => a.id === id)).filter(Boolean);
    const view = $('#view-home');
    view.replaceChildren(
      h('div', { class: 'hero' },
        h('div', {},
          h('div', { class: 'hero-date', id: 'hero-date' }),
          h('h1', { id: 'hero-greet' }),
          h('p', { class: 'hero-sub' }, '¿Qué quieres ver hoy?')),
        h('div', { class: 'hero-time', id: 'hero-time' })),
      section('Tus favoritos', favs.length
        ? row(...favs.map((a, i) => appCard(a, i)))
        : h('p', { class: 'empty' }, 'Aún no tienes favoritas. Márcalas en Ajustes › Aplicaciones favoritas.')),
      ...(state.list.length
        ? [section('Mi lista', h('div', { class: 'row' }, ...state.list.slice(0, 8).map((it, i) => posterCard(it, i))))]
        : []),
    );
    tick(true);
  }

  function renderApps() {
    const apps = allApps();
    $('#view-apps').replaceChildren(
      section('Aplicaciones', row(
        ...apps.map((a, i) => appCard(a, i)),
        addCard('Añadir aplicación', 'wide', () => formAddApp(false), apps.length))),
      h('p', { class: 'empty' }, 'Las aplicaciones abren su web oficial en tu navegador. Con «Añadir aplicación» también puedes abrir programas instalados en el PC (ruta del .exe).'),
    );
  }

  function renderMovies() {
    const apps = allApps();
    const platforms = PLATFORM_IDS.map(id => apps.find(a => a.id === id)).filter(Boolean);
    $('#view-movies').replaceChildren(
      section('Plataformas', row(...platforms.map((a, i) => appCard(a, i)))),
      section('Mi lista',
        state.list.length ? null : h('p', { class: 'empty' },
          'Tu lista está vacía. Añade películas o series con el enlace a su ficha (por ejemplo, en Netflix o Disney+). SMART HUB no incluye catálogos ni reproduce contenido por sí mismo.'),
        h('div', { class: 'row' }, ...state.list.map((it, i) => posterCard(it, i)), addCard('Añadir título', 'tall', formAddTitle, state.list.length))),
    );
  }

  function renderMusic() {
    const apps = allApps().filter(a => a.music);
    $('#view-music').replaceChildren(
      section('Música', row(
        ...apps.map((a, i) => appCard(a, i)),
        addCard('Añadir servicio', 'wide', () => formAddApp(true), apps.length))),
    );
  }

  let settingsToken = 0;
  function browserInfo() {
    const dpr = window.devicePixelRatio || 1;
    return {
      version: 'modo web', os: navigator.platform || '—', cpu: '—', ram: '—',
      screen: `${Math.round(screen.width * dpr)}×${Math.round(screen.height * dpr)}`, electron: '—',
    };
  }

  async function renderSettings(focusKeys) {
    const token = ++settingsToken;
    let fs, auto, info;
    if (hub) {
      try { [fs, auto, info] = await Promise.all([hub.isFullscreen(), hub.getAutostart(), hub.sysinfo()]); }
      catch { fs = false; auto = { enabled: false, available: false }; info = {}; }
    } else { fs = !!document.fullscreenElement; auto = null; info = browserInfo(); }
    if (token !== settingsToken) return;

    const apps = allApps();
    const rowS = (label, desc, ...ctl) => h('div', { class: 'set-row' },
      h('div', {}, h('div', { class: 'set-label' }, label), desc ? h('div', { class: 'set-desc' }, desc) : null),
      h('div', { class: 'set-ctl' }, ...ctl));
    const btn = (label, onclick, o = {}) => h('button', {
      type: 'button', class: 'btn focusable' + (o.on ? ' on' : '') + (o.danger ? ' danger' : ''),
      disabled: o.disabled, dataset: o.fk ? { fk: o.fk } : {}, onclick,
    }, label);
    const pref = (key, val, fk) => () => { state[key] = val; save(); applyPrefs(); renderSettings([fk]); };

    const vol = a => async () => {
      const r = await hub.volume(a);
      toast(r.ok ? (a === 'mute' ? 'Volumen: silencio / activar' : a === 'up' ? 'Volumen +' : 'Volumen −') : r.error);
    };

    const view = $('#view-settings');
    view.replaceChildren(
      h('div', { class: 'set-group' },
        h('h2', {}, 'Pantalla'),
        rowS('Pantalla completa', 'También con la tecla F11.',
          btn(fs ? 'Activada' : 'Desactivada', async () => { await toggleFullscreen(); renderSettings(['fs']); }, { on: fs, fk: 'fs' })),
        rowS('Resolución de pantalla',
          `Actual: ${info.screen || '—'}. ` + (hub ? 'Se cambia desde los ajustes de pantalla de Windows.' : 'Solo disponible en la app de escritorio.'),
          btn('Abrir ajustes de pantalla', async () => { const r = await hub.displaySettings(); if (r && !r.ok) toast(r.error); }, { disabled: !hub, fk: 'res' })),
      ),
      h('div', { class: 'set-group' },
        h('h2', {}, 'Sonido'),
        rowS('Volumen del sistema', hub ? 'Controla el volumen de Windows.' : 'Solo disponible en la app de escritorio.',
          btn('−', vol('down'), { disabled: !hub, fk: 'vd' }),
          btn('Silenciar', vol('mute'), { disabled: !hub, fk: 'vm' }),
          btn('+', vol('up'), { disabled: !hub, fk: 'vu' })),
      ),
      h('div', { class: 'set-group' },
        h('h2', {}, 'Aplicaciones'),
        rowS('Abrir aplicaciones',
          hub ? 'Dentro de SMART HUB se vuelve pulsando Esc dos veces (mando: Select + Start). Netflix, Disney+, Prime Video y Spotify pueden no reproducir dentro de la app por su protección de contenido; si pasa, elige «En el navegador».'
              : 'Solo disponible en la app de escritorio.',
          btn('Dentro de SMART HUB', pref('openMode', 'app', 'om-app'), { on: state.openMode !== 'browser', disabled: !hub, fk: 'om-app' }),
          btn('En el navegador', pref('openMode', 'browser', 'om-browser'), { on: state.openMode === 'browser', disabled: !hub, fk: 'om-browser' })),
        rowS('Aplicaciones favoritas', 'Las favoritas aparecen en la pantalla de inicio.',
          ...apps.map(a => {
            const fav = state.favorites.includes(a.id);
            return btn((fav ? '★ ' : '☆ ') + a.name, () => {
              state.favorites = fav ? state.favorites.filter(x => x !== a.id) : [...state.favorites, a.id];
              save(); renderHome(); renderSettings(['fav-' + a.id]);
            }, { on: fav, fk: 'fav-' + a.id });
          })),
        h('div', { class: 'set-label', style: 'margin:1.2rem 0 .7rem .3rem' }, 'Orden de aplicaciones'),
        ...apps.map((a, i) => rowS(a.name, a.custom ? 'Aplicación añadida por ti' : null,
          btn('◀', () => reorder(a.id, -1), { disabled: i === 0, fk: 'mv-l-' + a.id }),
          btn('▶', () => reorder(a.id, 1), { disabled: i === apps.length - 1, fk: 'mv-r-' + a.id }),
          a.custom ? btn('Quitar', () => removeCustomApp(a.id), { danger: true, fk: 'rm-' + a.id }) : null)),
      ),
      h('div', { class: 'set-group' },
        h('h2', {}, 'Apariencia'),
        h('div', { class: 'set-row col' },
          h('div', {}, h('div', { class: 'set-label' }, 'Color de fondo'), h('div', { class: 'set-desc' }, 'Al elegir uno se aplica también su paleta recomendada.')),
          h('div', { class: 'swatches' },
            ...BG_COLORS.map(([n, c, p], i) => h('button', {
              type: 'button', class: 'sw focusable' + (state.bgBase.toLowerCase() === c.toLowerCase() ? ' sel' : ''),
              style: `--c:${c}`, title: n, 'aria-label': n, dataset: { fk: 'bg-' + i },
              onclick: () => { state.bgBase = c; state.pa = PALETTES[p][1]; state.pb = PALETTES[p][2]; state.bgMode = 'color'; save(); applyPrefs(); renderSettings(['bg-' + i]); },
            })),
            btn('Otro color…', formCustomBg, { fk: 'bg-custom' }))),
        h('div', { class: 'set-row col' },
          h('div', {}, h('div', { class: 'set-label' }, 'Paleta de colores'), h('div', { class: 'set-desc' }, 'Colores de la selección, los degradados y los detalles.')),
          h('div', { class: 'swatches' },
            ...PALETTES.map(([n, a, b], i) => h('button', {
              type: 'button', class: 'sw pal focusable' + (state.pa.toLowerCase() === a.toLowerCase() && state.pb.toLowerCase() === b.toLowerCase() ? ' sel' : ''),
              style: `--a:${a};--b:${b}`, title: n, 'aria-label': n, dataset: { fk: 'pal-' + i },
              onclick: () => { state.pa = a; state.pb = b; save(); applyPrefs(); renderSettings(['pal-' + i]); },
            })),
            btn('Personalizada…', formCustomPalette, { fk: 'pal-custom' }))),
        h('div', { class: 'set-row col' },
          h('div', {}, h('div', { class: 'set-label' }, 'Imagen de fondo'),
            h('div', { class: 'set-desc' }, hub ? 'Añade tus fotos o enlaces. Con una imagen seleccionada, Supr la quita.' : 'Añade tus fotos o enlaces. Con una imagen seleccionada, Supr la quita.')),
          h('div', { class: 'swatches imgs' },
            h('button', {
              type: 'button', class: 'sw img none focusable' + (state.bgMode !== 'image' ? ' sel' : ''), title: 'Sin imagen', dataset: { fk: 'img-none' },
              onclick: () => { state.bgMode = 'color'; save(); applyBackground(); renderSettings(['img-none']); },
            }, 'Sin imagen'),
            ...state.images.map(im => {
              const b = h('button', {
                type: 'button', class: 'sw img focusable' + (state.bgMode === 'image' && state.bgImage === im.id ? ' sel' : ''),
                title: im.name, dataset: { fk: 'img-' + im.id, removable: 'img:' + im.id },
                onclick: () => { state.bgMode = 'image'; state.bgImage = im.id; save(); applyBackground(); renderSettings(['img-' + im.id]); },
              });
              imageUrl(im).then(u => { if (u) b.style.backgroundImage = `url("${String(u).replace(/"/g, '%22')}")`; });
              return b;
            }),
            btn('+ Desde el equipo', () => $('#file-in').click(), { fk: 'add-img' }),
            btn('+ Desde un enlace', formAddImageUrl, { fk: 'add-url' }))),
        state.bgMode === 'image' ? h('div', { class: 'set-row' },
          h('div', {}, h('div', { class: 'set-label' }, 'Oscurecer imagen'), h('div', { class: 'set-desc' }, 'Para que los textos se lean bien.')),
          h('div', { class: 'set-ctl' }, ...[0, 25, 40, 55, 70, 85].map(v => btn(v + ' %', () => { state.bgDim = v; save(); applyBackground(); renderSettings(['dim-' + v]); }, { on: state.bgDim === v, fk: 'dim-' + v })))) : null,
        state.bgMode === 'image' ? h('div', { class: 'set-row' },
          h('div', {}, h('div', { class: 'set-label' }, 'Desenfoque de la imagen')),
          h('div', { class: 'set-ctl' }, ...[[0, 'Ninguno'], [6, 'Suave'], [14, 'Medio'], [26, 'Fuerte']].map(([v, l]) => btn(l, () => { state.bgBlur = v; save(); applyBackground(); renderSettings(['blur-' + v]); }, { on: state.bgBlur === v, fk: 'blur-' + v })))) : null,
        rowS('Restablecer apariencia', 'Vuelve a los colores originales (tus imágenes se conservan).',
          btn('Restablecer', () => { state.bgBase = '#07111F'; state.pa = '#1677FF'; state.pb = '#00C985'; state.bgMode = 'color'; state.bgDim = 55; state.bgBlur = 0; save(); applyPrefs(); renderSettings(['reset-look']); }, { fk: 'reset-look' })),
        rowS('Intensidad de animaciones', 'Menos animaciones consumen menos recursos.',
          ...[['off', 'Sin animaciones'], ['low', 'Suave'], ['normal', 'Normal'], ['high', 'Intensa']]
            .map(([v, l]) => btn(l, pref('anim', v, 'an-' + v), { on: state.anim === v, fk: 'an-' + v }))),
      ),
      h('div', { class: 'set-group' },
        h('h2', {}, 'Sistema'),
        rowS('Inicio automático',
          hub ? (auto && auto.available ? 'Abre SMART HUB al iniciar sesión en Windows.' : 'Solo disponible en la versión instalada.') : 'Solo disponible en la app de escritorio.',
          btn(auto && auto.enabled ? 'Activado' : 'Desactivado', async () => {
            const r = await hub.setAutostart(!(auto && auto.enabled));
            if (r && r.ok === false) toast(r.error);
            renderSettings(['auto']);
          }, { on: !!(auto && auto.enabled), disabled: !(hub && auto && auto.available), fk: 'auto' })),
        h('div', { class: 'set-row' },
          h('div', {},
            h('div', { class: 'set-label', style: 'margin-bottom:.7rem' }, 'Información del sistema'),
            h('div', { class: 'kv' },
              ...[['Versión', info.version], ['Sistema', info.os], ['Procesador', info.cpu], ['Memoria', info.ram],
                  ['Pantalla', info.screen], ['Electron', info.electron]]
                .flatMap(([k, v]) => [h('span', {}, k), h('b', {}, v || '—')])))),
        rowS('Salir de SMART HUB', 'Cierra el launcher y vuelve al escritorio de Windows. También funciona Alt + F4.',
          btn('Salir', quit, { danger: true, fk: 'quit' })),
      ),
    );

    if (focusKeys) {
      for (const k of focusKeys) {
        const el = $(`[data-fk="${k}"]`, view);
        if (el && !el.disabled) { el.focus({ preventScroll: true }); break; }
      }
    }
  }

  function renderAll(focusKeys) {
    renderHome(); renderApps(); renderMovies(); renderMusic();
    if (currentTab === 'settings' || focusKeys) renderSettings(focusKeys);
  }

  /* ---------- Acciones ---------- */
  function reorder(id, delta) {
    const ids = allApps().map(a => a.id);
    const i = ids.indexOf(id), j = i + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    state.order = ids; save();
    const a = delta < 0 ? 'l' : 'r', b = delta < 0 ? 'r' : 'l';
    renderAll([`mv-${a}-${id}`, `mv-${b}-${id}`]);
  }

  function removeCustomApp(id) {
    state.custom = state.custom.filter(a => a.id !== id);
    state.order = state.order.filter(x => x !== id);
    state.favorites = state.favorites.filter(x => x !== id);
    save(); renderAll(); focusFirstContent(); toast('Aplicación quitada');
  }

  function removeFocused() {
    const key = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.removable;
    if (!key) return;
    const [kind, id] = key.split(':');
    if (kind === 'img') removeImage(id);
    else if (kind === 'list') { state.list = state.list.filter(x => x.id !== id); save(); renderAll(); focusFirstContent(); toast('Título quitado de tu lista'); }
    else if (kind === 'app') removeCustomApp(id);
  }

  async function toggleFullscreen() {
    if (hub) await hub.toggleFullscreen();
    else if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen().catch(() => {});
  }

  function quit() {
    if (hub) hub.quit();
    else { window.close(); toast('Cierra esta pestaña del navegador para salir.'); }
  }

  function applyPrefs() {
    const r = document.documentElement.style;
    let base = HEX.test(state.bgBase) ? state.bgBase : '#07111F';
    if (lum(base) > 0.4) base = mix(base, '#000000', 0.7);   // el texto es claro: el fondo debe ser oscuro
    const a = HEX.test(state.pa) ? state.pa : '#1677FF';
    const b = HEX.test(state.pb) ? state.pb : '#00C985';
    const aL = mix(a, '#ffffff', 0.3);
    r.setProperty('--bg', base);
    r.setProperty('--bg2', mix(base, '#ffffff', 0.04));
    r.setProperty('--border', mix(mix(base, '#ffffff', 0.1), a, 0.15));
    r.setProperty('--blue', a);
    r.setProperty('--blue-l', aL);
    r.setProperty('--green', b);
    r.setProperty('--green-2', mix(b, '#000000', 0.15));
    r.setProperty('--accent', aL);
    r.setProperty('--accent-2', b);
    r.setProperty('--grad', `linear-gradient(135deg, ${a}, ${b})`);
    r.setProperty('--on', lum(mix(a, b, 0.5)) > 0.5 ? '#04121f' : '#ffffff');
    document.body.dataset.anim = state.anim;
    applyBackground();
  }

  /* ---------- Imágenes de fondo (se guardan en este equipo) ---------- */
  const urlCache = new Map();
  const idbOpen = () => new Promise((res, rej) => {
    const r = indexedDB.open('smarthub', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('images');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const idbDo = async (mode, fn) => {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction('images', mode);
      const req = fn(tx.objectStore('images'));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
    });
  };
  const idbPut = (id, blob) => idbDo('readwrite', s => s.put(blob, id));
  const idbGet = id => idbDo('readonly', s => s.get(id));
  const idbDel = id => idbDo('readwrite', s => s.delete(id));

  async function imageUrl(im) {
    if (im.kind === 'url') return im.url;
    if (urlCache.has(im.id)) return urlCache.get(im.id);
    try {
      const blob = await idbGet(im.id);
      if (!blob) return null;
      const u = URL.createObjectURL(blob);
      urlCache.set(im.id, u);
      return u;
    } catch { return null; }
  }

  let bgSeq = 0;
  async function applyBackground() {
    const seq = ++bgSeq;
    const im = state.bgMode === 'image' ? state.images.find(i => i.id === state.bgImage) : null;
    const url = im ? await imageUrl(im) : null;
    if (seq !== bgSeq) return;
    const r = document.documentElement.style;
    r.setProperty('--dim', String(state.bgDim));
    r.setProperty('--bgblur', state.bgBlur + 'px');
    $('.bg-img').style.backgroundImage = url ? `url("${String(url).replace(/"/g, '%22')}")` : 'none';
    document.body.classList.toggle('has-image', !!url);
  }

  async function shrink(file) {   // reduce fotos enormes para que la tele vaya fluida
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return (await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9))) || file;
    } catch { return file; }
  }

  async function addImageFiles(files) {
    let added = 0;
    for (const f of files) {
      if (!f.type.startsWith('image/') || f.size > 40 * 1024 * 1024) continue;
      if (state.images.length >= 24) { toast('Máximo 24 imágenes: quita alguna con Supr.'); break; }
      const id = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      try { await idbPut(id, await shrink(f)); }
      catch { toast('No se pudo guardar la imagen en este equipo.'); continue; }
      state.images.push({ id, name: f.name.replace(/\.[^.]+$/, '').slice(0, 30), kind: 'file' });
      state.bgMode = 'image';
      state.bgImage = id;
      added++;
    }
    if (added) {
      save(); applyBackground(); renderSettings(['add-img']);
      toast(added === 1 ? 'Imagen añadida' : `${added} imágenes añadidas`);
    }
  }

  async function removeImage(id) {
    const im = state.images.find(i => i.id === id);
    if (!im) return;
    if (im.kind === 'file') {
      try { await idbDel(id); } catch { /* ya no está */ }
      const u = urlCache.get(id);
      if (u) { URL.revokeObjectURL(u); urlCache.delete(id); }
    }
    state.images = state.images.filter(i => i.id !== id);
    if (state.bgImage === id) { state.bgImage = null; state.bgMode = 'color'; }
    save(); applyBackground(); renderSettings(['img-none']);
    toast('Imagen quitada');
  }

  /* ---------- Formularios ---------- */
  let lastFocus = null;
  function openForm({ title, fields, onSubmit }) {
    const modal = $('#modal'), card = $('#modal-card');
    const values = {};
    const error = h('div', { class: 'form-error', role: 'alert' });
    lastFocus = document.activeElement;

    const submit = () => {
      for (const f of fields) {
        if (f.required && !String(values[f.key] || '').trim()) { error.textContent = `Falta: ${f.label}.`; return; }
      }
      const err = onSubmit(values);
      if (err) { error.textContent = err; return; }
      closeForm(true);
    };

    // Enter pasa al siguiente campo de texto; en el último, guarda
    const inputs = [];
    const onEnter = e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const next = inputs[inputs.indexOf(e.target) + 1];
      if (next) next.focus(); else submit();
    };

    card.replaceChildren(
      h('h3', {}, title),
      ...fields.map(f => {
        if (f.type === 'color') {
          values[f.key] = f.value;
          return h('label', { class: 'fld' }, h('span', {}, f.label),
            h('input', { class: 'inp color focusable', type: 'color', value: f.value, oninput: e => { values[f.key] = e.target.value; } }));
        }
        if (f.type === 'seg') {
          values[f.key] = f.options[0].value;
          const wrap = h('div', { class: 'seg' });
          f.options.forEach(o => {
            const b = h('button', {
              type: 'button', class: 'btn focusable' + (o.value === values[f.key] ? ' on' : ''),
              onclick: () => { values[f.key] = o.value; $$('.btn', wrap).forEach(x => x.classList.toggle('on', x === b)); },
            }, o.label);
            wrap.append(b);
          });
          return h('div', { class: 'fld' }, h('span', {}, f.label), wrap);
        }
        values[f.key] = '';
        const input = h('input', {
          class: 'inp focusable', type: 'text', maxlength: 300, placeholder: f.placeholder || '',
          oninput: e => { values[f.key] = e.target.value; },
          onkeydown: onEnter,
        });
        inputs.push(input);
        return h('label', { class: 'fld' }, h('span', {}, f.label + (f.required ? '' : ' (opcional)')), input);
      }),
      error,
      h('div', { class: 'modal-actions' },
        h('button', { type: 'button', class: 'btn focusable', onclick: () => closeForm(false) }, 'Cancelar'),
        h('button', { type: 'button', class: 'btn on focusable', onclick: submit }, 'Guardar')),
    );
    $('#topbar').inert = true; $('#views').inert = true;
    modal.hidden = false;
    const first = $('.focusable', card);
    if (first) first.focus();
  }

  function closeForm(saved) {
    $('#modal').hidden = true;
    $('#topbar').inert = false; $('#views').inert = false;
    if (!saved && lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    else focusFirstContent();
  }

  function formAddApp(music) {
    openForm({
      title: music ? 'Añadir servicio de música' : 'Añadir aplicación',
      fields: [
        { key: 'name', label: 'Nombre', placeholder: 'Ej.: Plex', required: true },
        { key: 'target', label: 'Dirección web o ruta del programa', placeholder: 'https://…  o  C:\\Program Files\\…\\app.exe', required: true },
      ],
      onSubmit: v => {
        const target = normalizeTarget(v.target);
        if (!target) return 'Escribe una dirección web (https://…) o la ruta completa de un programa de Windows.';
        const name = v.name.trim().slice(0, 40);
        const hue = hash(name) % 360;
        state.custom.push({
          id: 'c' + Date.now().toString(36), name, url: target, custom: true, music: !!music,
          c1: `hsl(${hue} 60% 22%)`, c2: `hsl(${hue} 70% 45%)`, glyph: [...name][0].toUpperCase(),
        });
        save(); renderAll(); toast('Añadido: ' + name);
      },
    });
  }

  function formCustomBg() {
    openForm({
      title: 'Color de fondo personalizado',
      fields: [{ key: 'c', label: 'Color de fondo', type: 'color', value: HEX.test(state.bgBase) ? state.bgBase : '#07111F' }],
      onSubmit: v => { state.bgBase = v.c; save(); applyPrefs(); renderSettings(['bg-custom']); },
    });
  }

  function formCustomPalette() {
    openForm({
      title: 'Paleta personalizada',
      fields: [
        { key: 'a', label: 'Color principal', type: 'color', value: HEX.test(state.pa) ? state.pa : '#1677FF' },
        { key: 'b', label: 'Color secundario', type: 'color', value: HEX.test(state.pb) ? state.pb : '#00C985' },
      ],
      onSubmit: v => { state.pa = v.a; state.pb = v.b; save(); applyPrefs(); renderSettings(['pal-custom']); },
    });
  }

  function formAddImageUrl() {
    openForm({
      title: 'Añadir imagen desde un enlace',
      fields: [
        { key: 'url', label: 'Dirección de la imagen', placeholder: 'https://…/fondo.jpg', required: true },
        { key: 'name', label: 'Nombre', placeholder: 'Mi fondo' },
      ],
      onSubmit: v => {
        if (!/^https?:\/\/\S+$/i.test(v.url.trim())) return 'Escribe una dirección que empiece por https://';
        const id = 'i' + Date.now().toString(36);
        state.images.push({ id, name: (v.name.trim() || 'Imagen web').slice(0, 30), kind: 'url', url: v.url.trim() });
        state.bgMode = 'image'; state.bgImage = id;
        save(); applyBackground(); renderSettings(['add-url']);
      },
    });
  }

  function formAddTitle() {
    openForm({
      title: 'Añadir a Mi lista',
      fields: [
        { key: 'title', label: 'Título', placeholder: 'Ej.: Mi serie favorita', required: true },
        { key: 'type', label: 'Tipo', type: 'seg', options: [{ value: 'pelicula', label: 'Película' }, { value: 'serie', label: 'Serie' }] },
        { key: 'url', label: 'Enlace a la ficha o reproducción', placeholder: 'https://…' },
        { key: 'image', label: 'Imagen de portada (dirección)', placeholder: 'https://…/portada.jpg' },
        { key: 'note', label: 'Plataforma o nota', placeholder: 'Ej.: Netflix · 2ª temporada' },
      ],
      onSubmit: v => {
        if (v.url.trim() && !normalizeTarget(v.url)) return 'El enlace no es válido (debe empezar por https://).';
        state.list.push({
          id: 't' + Date.now().toString(36), title: v.title.trim().slice(0, 80), type: v.type,
          url: v.url.trim() ? normalizeTarget(v.url) : '', image: v.image.trim(), note: v.note.trim().slice(0, 60),
        });
        save(); renderAll(); toast('Añadido a tu lista');
      },
    });
  }

  /* ---------- Pestañas ---------- */
  let currentTab = 'home';
  function setTab(name) {
    if (!TABS.includes(name)) return;
    currentTab = name;
    $$('[data-tab]').forEach(b => {
      const on = b.dataset.tab === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    $$('.view').forEach(v => v.classList.toggle('active', v.dataset.view === name));
    document.body.dataset.view = name;
    if (name === 'settings') renderSettings();
  }
  function focusFirstContent() {
    const el = $$('.view.active .focusable').find(isVisible) || $('.tab.active');
    if (el) el.focus({ preventScroll: true });
  }
  function goHome() { setTab('home'); focusFirstContent(); }
  function back() {
    if (!$('#modal').hidden) { closeForm(false); return; }
    if (currentTab !== 'home') goHome();
  }

  /* ---------- Navegación espacial con el mando / teclado ---------- */
  function move(dir) {
    const modalOpen = !$('#modal').hidden;
    const pool = (modalOpen ? $$('.focusable', $('#modal')) : $$('.focusable')).filter(isVisible);
    const cur = pool.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) {
      const first = modalOpen ? pool[0] : (pool.find(el => !el.closest('.topbar')) || pool[0]);
      if (first) first.focus();
      return;
    }
    const r = cur.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const horiz = dir === 'left' || dir === 'right';
    let best = null, bestScore = Infinity;
    for (const el of pool) {
      if (el === cur) continue;
      const b = el.getBoundingClientRect();
      const dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy;
      let main, cross;
      if (dir === 'left')       { if (dx >= -2) continue; main = -dx; cross = Math.abs(dy); }
      else if (dir === 'right') { if (dx <= 2) continue;  main = dx;  cross = Math.abs(dy); }
      else if (dir === 'up')    { if (dy >= -2) continue; main = -dy; cross = Math.abs(dx); }
      else                      { if (dy <= 2) continue;  main = dy;  cross = Math.abs(dx); }
      const score = main + cross * (horiz ? 4 : 1.6);
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (!best && horiz) {   // salto de fila: último ↔ primero de la fila siguiente
      const idx = pool.indexOf(cur);
      const next = pool[idx + (dir === 'right' ? 1 : -1)];
      if (next && !!next.closest('.topbar') === !!cur.closest('.topbar')) best = next;
    }
    if (best) best.focus();
  }

  /* ---------- Reloj y saludo ---------- */
  let lastStamp = '';
  function tick(force) {
    const d = new Date();
    const hm = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const date = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const stamp = hm + date;
    if (!force && stamp === lastStamp) return;
    lastStamp = stamp;
    const hr = d.getHours();
    const greet = hr < 6 ? 'Buenas noches' : hr < 13 ? 'Buenos días' : hr < 21 ? 'Buenas tardes' : 'Buenas noches';
    $('#clock').textContent = hm;
    const set = (id, txt) => { const el = $('#' + id); if (el) el.textContent = txt; };
    set('hero-time', hm);
    set('hero-date', date.charAt(0).toUpperCase() + date.slice(1));
    set('hero-greet', greet);
  }

  /* ---------- Atajos mostrados abajo (teclado o mando) ---------- */
  const HINTS_KB = [['←↑↓→', 'Mover'], ['Enter', 'Abrir'], ['Esc', 'Volver'], ['Inicio', 'Pantalla principal'],
                    ['Supr', 'Quitar elemento'], ['F11', 'Pantalla completa']];
  const HINTS_PAD = {
    xbox: [['↑↓←→', 'Mover'], ['A', 'Abrir'], ['B', 'Volver'], ['X', 'Quitar elemento'], ['Menú', 'Pantalla principal'], ['LB/RB', 'Cambiar sección']],
    ps:   [['↑↓←→', 'Mover'], ['✕', 'Abrir'], ['○', 'Volver'], ['□', 'Quitar elemento'], ['Options', 'Pantalla principal'], ['L1/R1', 'Cambiar sección']],
  };
  function setHints(kind) {
    const list = kind ? HINTS_PAD[kind] : HINTS_KB;
    $('.hints').replaceChildren(...list.map(([k, t]) => h('span', {}, h('kbd', {}, k), ' ' + t)));
  }

  /* ---------- Mando: Xbox, PlayStation 4 y PlayStation 5 ----------
     Cruceta o palanca izquierda: mover · A/✕: abrir · B/○: volver · X/□: quitar
     Start/Options: inicio · LB/RB (L1/R1): cambiar de sección                   */
  let padKind = null, padRaf = 0;
  const padPrev = {}, padNext = {};
  const activePad = () => {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of list) if (g && g.connected) return g;
    return null;
  };
  const isPs = g => /054c|dualsense|dualshock|wireless controller|playstation/i.test(g.id || '');
  const cycleTab = d => {
    if (!$('#modal').hidden) return;
    setTab(TABS[(TABS.indexOf(currentTab) + d + TABS.length) % TABS.length]);
    focusFirstContent();
  };

  function padLoop() {
    const g = activePad();
    if (!g) { padRaf = 0; return; }
    const now = performance.now();
    const b = i => !!(g.buttons[i] && g.buttons[i].pressed);
    const axis = i => g.axes[i] || 0;
    const used = () => {
      const k = isPs(g) ? 'ps' : 'xbox';
      if (padKind !== k) { padKind = k; setHints(k); }
    };
    const rep = (name, on, fn) => {
      if (!on) { padNext[name] = 0; return; }
      if (!padNext[name]) { padNext[name] = now + 380; fn(); used(); }
      else if (now >= padNext[name]) { padNext[name] = now + 120; fn(); }
    };
    const press = (i, fn) => {
      const p = b(i);
      if (p && !padPrev[i]) { fn(); used(); }
      padPrev[i] = p;
    };

    rep('up',    b(12) || axis(1) < -.6, () => move('up'));
    rep('down',  b(13) || axis(1) > .6,  () => move('down'));
    rep('left',  b(14) || axis(0) < -.6, () => move('left'));
    rep('right', b(15) || axis(0) > .6,  () => move('right'));
    press(0, () => { const el = document.activeElement; if (el && el.classList.contains('focusable')) el.click(); });
    press(1, back);
    press(2, removeFocused);
    press(9, goHome);
    press(4, () => cycleTab(-1));
    press(5, () => cycleTab(1));

    padRaf = requestAnimationFrame(padLoop);
  }
  const startPad = () => { if (!padRaf && activePad()) padRaf = requestAnimationFrame(padLoop); };
  window.addEventListener('gamepadconnected', startPad);
  window.addEventListener('gamepaddisconnected', () => { if (!activePad() && padKind) { padKind = null; setHints(null); } });

  /* ---------- Eventos ---------- */
  document.addEventListener('keydown', e => {
    if (padKind) { padKind = null; setHints(null); }
    const typing = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA';
    switch (e.key) {
      case 'ArrowLeft': case 'ArrowRight':
        if (typing) return;
        e.preventDefault(); move(e.key === 'ArrowLeft' ? 'left' : 'right'); break;
      case 'ArrowUp': case 'ArrowDown':
        e.preventDefault(); move(e.key === 'ArrowUp' ? 'up' : 'down'); break;
      case 'Escape': e.preventDefault(); back(); break;
      case 'Home': if (typing) return; e.preventDefault(); goHome(); break;
      case 'F11': e.preventDefault(); toggleFullscreen().then(() => { if (currentTab === 'settings') renderSettings(); }); break;
      case 'Delete': if (typing) return; removeFocused(); break;
      default: break;
    }
  });

  document.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]');
    if (tab) setTab(tab.dataset.tab);
  });

  // El foco sigue al ratón solo cuando éste se mueve de verdad (no al desplazarse el contenido)
  let lx = -1, ly = -1, cursorTimer;
  document.addEventListener('mousemove', e => {
    document.body.classList.remove('hide-cursor');
    clearTimeout(cursorTimer);
    cursorTimer = setTimeout(() => document.body.classList.add('hide-cursor'), 4000);
    if (e.screenX === lx && e.screenY === ly) return;
    lx = e.screenX; ly = e.screenY;
    if (padKind) { padKind = null; setHints(null); }
    const el = e.target.closest && e.target.closest('.focusable');
    const ae = document.activeElement;
    if (el && el !== ae && !el.disabled && !(ae && ae.tagName === 'INPUT' && !el.closest('#modal'))) el.focus({ preventScroll: true });
  });

  document.addEventListener('focusin', e => {
    const el = e.target;
    if (el instanceof HTMLElement && el.closest('.view')) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: state.anim === 'off' ? 'auto' : 'smooth' });
    }
  });

  document.addEventListener('contextmenu', e => e.preventDefault());

  $('#file-in').addEventListener('change', e => { addImageFiles([...e.target.files]); e.target.value = ''; });
  // Arrastrar una imagen a la ventana también la añade
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) addImageFiles([...e.dataTransfer.files]); });

  /* ---------- Inicio ---------- */
  applyPrefs();
  setHints(null);
  renderAll();
  setTab('home');
  startPad();
  setInterval(tick, 1000);
  tick(true);
  requestAnimationFrame(() => setTimeout(focusFirstContent, 120));
})();
