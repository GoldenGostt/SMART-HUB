'use strict';
/* Mando (Xbox / PlayStation 4 / PlayStation 5) dentro de las aplicaciones abiertas en SMART HUB.

   Palanca izquierda  → cursor            Palanca derecha → desplazar la página
   A / ✕              → clic              B / ○           → atrás
   X / □              → pausa (Espacio)   Y / △           → pantalla completa (F)
   Cruceta            → flechas           Select + Start  → volver a SMART HUB
*/
const { ipcRenderer } = require('electron');

const SPEED = 900;   // píxeles por segundo con la palanca a tope
const send = msg => ipcRenderer.send('hub:pad', msg);
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

const cur = { x: -1, y: -1 };
const prev = {};
const next = {};
let fastTimer = null;
let last = 0, lastActive = 0, comboAt = -Infinity, helpUntil = 0;
let cursorEl = null, helpEl = null, helpFor = '';

function getPad() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of list) if (g && g.connected) return g;
  return null;
}
const isPs = g => /054c|dualsense|dualshock|wireless controller|playstation/i.test(g.id || '');

function ensureUi(g) {
  const root = document.documentElement;
  if (!root) return;
  if (cur.x < 0) { cur.x = window.innerWidth / 2; cur.y = window.innerHeight / 2; }

  if (!cursorEl) {
    cursorEl = document.createElement('div');
    cursorEl.style.cssText = 'position:fixed;left:0;top:0;width:22px;height:22px;border-radius:50%;' +
      'background:rgba(0,201,133,.88);border:3px solid #fff;box-shadow:0 0 14px rgba(0,201,133,.8);' +
      'pointer-events:none;z-index:2147483647;display:none;';
  }
  // En pantalla completa solo se ve el elemento a pantalla completa: llevamos el cursor dentro
  const fsEl = document.fullscreenElement;
  const host = fsEl && fsEl.tagName !== 'VIDEO' ? fsEl : root;
  if (cursorEl.parentNode !== host) host.appendChild(cursorEl);

  if (!helpEl) {
    helpEl = document.createElement('div');
    helpEl.style.cssText = 'position:fixed;left:16px;bottom:16px;max-width:520px;padding:10px 14px;border-radius:12px;' +
      'background:rgba(7,17,31,.92);border:1px solid #1C3046;color:#F4F8FC;font:14px/1.4 "Segoe UI",sans-serif;' +
      'pointer-events:none;z-index:2147483647;display:none;';
  }
  if (!helpEl.isConnected) root.appendChild(helpEl);

  const kind = isPs(g) ? 'ps' : 'xbox';
  if (helpFor !== kind) {
    helpFor = kind;
    helpEl.textContent = kind === 'ps'
      ? 'Mando: palanca izq. = cursor · palanca der. = desplazar · ✕ = clic · ○ = atrás · □ = pausa · △ = pantalla completa · Share/Create + Options = volver a SMART HUB'
      : 'Mando: palanca izq. = cursor · palanca der. = desplazar · A = clic · B = atrás · X = pausa · Y = pantalla completa · View + Menú = volver a SMART HUB';
  }
}

function loop() {
  const g = getPad();
  if (!g) { stopFast(); return; }
  ensureUi(g);

  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const b = i => !!(g.buttons[i] && g.buttons[i].pressed);
  const ax = i => { const v = g.axes[i] || 0; return Math.abs(v) < 0.18 ? 0 : v; };
  let active = false;

  // Cursor
  const lx = ax(0), ly = ax(1);
  if (lx || ly) {
    cur.x = clamp(cur.x + lx * Math.abs(lx) * SPEED * dt, 0, window.innerWidth - 1);
    cur.y = clamp(cur.y + ly * Math.abs(ly) * SPEED * dt, 0, window.innerHeight - 1);
    send({ t: 'move', x: cur.x, y: cur.y });
    active = true;
  }
  // Desplazamiento
  const ry = ax(3);
  if (ry) { send({ t: 'wheel', x: cur.x, y: cur.y, dy: ry * Math.abs(ry) * 30 }); active = true; }

  // Clic (se mantiene mientras se pulsa, para poder arrastrar la barra de vídeo)
  const a = b(0);
  if (a !== !!prev[0]) { send({ t: a ? 'down' : 'up', x: cur.x, y: cur.y }); active = true; }
  prev[0] = a;

  const edge = (i, fn) => { const p = b(i); if (p && !prev[i]) { fn(); active = true; } prev[i] = p; };
  edge(1, () => send({ t: 'back' }));
  edge(2, () => send({ t: 'key', k: 'Space' }));
  edge(3, () => send({ t: 'key', k: 'F' }));

  // Cruceta → flechas, con repetición al mantener
  const rep = (i, k) => {
    if (!b(i)) { next[i] = 0; return; }
    active = true;
    if (!next[i]) { next[i] = now + 400; send({ t: 'key', k }); }
    else if (now >= next[i]) { next[i] = now + 120; send({ t: 'key', k }); }
  };
  rep(12, 'Up'); rep(13, 'Down'); rep(14, 'Left'); rep(15, 'Right');

  // Volver a SMART HUB: Select + Start (o el botón de inicio si el sistema lo envía)
  if ((b(8) && b(9)) || b(16)) {
    if (now - comboAt > 1200) { comboAt = now; send({ t: 'home' }); }
    active = true;
  }

  if (active) lastActive = now;
  if (cursorEl) {
    cursorEl.style.transform = `translate(${cur.x - 11}px,${cur.y - 11}px)`;
    cursorEl.style.display = now - lastActive < 4000 ? 'block' : 'none';
  }
  if (helpEl) helpEl.style.display = now < helpUntil ? 'block' : 'none';
}

function startFast() {
  if (fastTimer) return;
  last = performance.now();
  helpUntil = last + 9000;
  lastActive = last;
  fastTimer = setInterval(loop, 16);
}
function stopFast() {
  clearInterval(fastTimer);
  fastTimer = null;
}

// Mientras no haya mando se mira solo cada 0,3 s (casi sin consumo)
setInterval(() => { if (!fastTimer && getPad()) startFast(); }, 300);
