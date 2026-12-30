/* =====================================================================
   CRAQUE DA VILA — base.js
   Namespace global CV, utilidades e entrada (teclado, mouse e toque).
   A entrada segue o input.js da skill guizang: sobrevive a "soltar tecla"
   perdido (Alt+Tab, atalhos) e tem painel F3 de depuração.
   ===================================================================== */
window.CV = {};
(function () {
  'use strict';
  const CV = window.CV;
  const TAU = Math.PI * 2;

  /* ---------------- utilidades ---------------- */
  const U = CV.U = {
    TAU,
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    // suavização independente do FPS
    damp: (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)),
    angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; },
    dampAng(a, b, k, dt) { return a + U.angDiff(a, b) * (1 - Math.exp(-k * dt)); },
    rand: (a, b) => a + Math.random() * (b - a),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: arr => arr[Math.floor(Math.random() * arr.length)],
    smooth: t => t * t * (3 - 2 * t),
    // gerador determinístico (a cidade sai sempre igual)
    rng(seed) {
      let s = seed >>> 0;
      return () => {
        s = (s + 0x6D2B79F5) >>> 0; let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    dinheiro: v => 'R$ ' + Math.round(v).toLocaleString('pt-BR'),
    hora(min) {
      const m = ((Math.floor(min) % 1440) + 1440) % 1440;
      return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    },
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    store: {
      get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: segue sem salvar */ } },
    },
  };

  /* ---------------- entrada ---------------- */
  const keys = new Set(), pressed = new Set(), released = new Set();
  const OPP = { KeyW: 'KeyS', KeyS: 'KeyW', KeyA: 'KeyD', KeyD: 'KeyA', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
  let log = [];
  const note = s => { log.push(s); log = log.slice(-8); };

  const I = CV.input = {
    keys, pressed, released,
    look: { dx: 0, dy: 0 },            // movimento de câmera acumulado no quadro (px)
    joy: { x: 0, y: 0, on: false },    // joystick virtual
    toque: matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0),
    travado: false,                    // pointer lock ativo
    travaFalhou: false,                // navegador recusou o pointer lock: usa arrastar
    arrastando: false,
    down: c => keys.has(c),
    hit: c => pressed.has(c),
    up: c => released.has(c),
    correr: () => keys.has('ShiftLeft') || keys.has('ShiftRight'),
    tocouCorrer: () => pressed.has('ShiftLeft') || pressed.has('ShiftRight'),
    // eixo de movimento: x = direita (+), y = frente (+)
    eixo() {
      let x = 0, y = 0;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
      if (I.joy.on) { x += I.joy.x; y += I.joy.y; }
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      return { x, y };
    },
    endFrame() { pressed.clear(); released.clear(); I.look.dx = 0; I.look.dy = 0; },
    limpa() { keys.clear(); pressed.clear(); released.clear(); },
  };

  const digitando = e => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (/^(Meta|Alt|Control)/.test(e.code)) { keys.clear(); return; }   // atalhos engolem o keyup: recomeça limpo
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    if (digitando(e)) return;
    if (!e.repeat) { note('↓' + e.code); if (OPP[e.code]) keys.delete(OPP[e.code]); }
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => {
    note('↑' + e.code);
    if (keys.has(e.code)) released.add(e.code);
    keys.delete(e.code);
    if (/^(Meta|Alt|Control)/.test(e.code)) keys.clear();
  });
  for (const ev of ['blur', 'focus', 'pagehide']) addEventListener(ev, () => { note('[' + ev + ']'); keys.clear(); I.arrastando = false; });
  document.addEventListener('visibilitychange', () => keys.clear());
  // Shift fica fora da lista de modificadores de propósito: é a tecla de correr/pedalar.

  /* mouse: ligado ao canvas pelo main.js */
  I.ligaMouse = canvas => {
    addEventListener('mousemove', e => {
      if (I.travado || I.arrastando) { I.look.dx += e.movementX || 0; I.look.dy += e.movementY || 0; }
    });
    canvas.addEventListener('mousedown', e => {
      if (I.travado || I.travaFalhou || I.toque) {
        const c = e.button === 0 ? 'LMB' : e.button === 2 ? 'RMB' : null;
        if (c) { if (!keys.has(c)) pressed.add(c); keys.add(c); }
      }
      if (!I.travado) I.arrastando = true;
    });
    addEventListener('mouseup', e => {
      const c = e.button === 0 ? 'LMB' : e.button === 2 ? 'RMB' : null;
      if (c && keys.has(c)) { released.add(c); keys.delete(c); }
      I.arrastando = false;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { I.travado = document.pointerLockElement === canvas; });
    document.addEventListener('pointerlockerror', () => { I.travaFalhou = true; });
  };
  I.travar = canvas => {
    if (I.toque || I.travado || I.travaFalhou) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { I.travaFalhou = true; });
    } catch (e) { I.travaFalhou = true; }
  };
  // tDestravar marca quando o próprio jogo soltou a trava (para não confundir com Esc do jogador)
  I.destravar = () => { I.tDestravar = performance.now(); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ok */ } };

  /* controles de toque: joystick, área de câmera e botões com data-k="Código" */
  I.ligaToque = root => {
    const joy = root.querySelector('#joy'), knob = joy.querySelector('i');
    let jid = null, cx = 0, cy = 0, R = 60;
    const mover = e => {
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const l = Math.hypot(dx, dy), m = R * 0.75;
      if (l > m) { dx *= m / l; dy *= m / l; }
      I.joy.x = dx / m; I.joy.y = -dy / m;
      knob.style.transform = `translate(${dx}px,${dy}px)`;
    };
    joy.addEventListener('pointerdown', e => {
      e.preventDefault(); jid = e.pointerId; joy.setPointerCapture(jid);
      const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = r.width / 2;
      I.joy.on = true; mover(e);
    });
    joy.addEventListener('pointermove', e => { if (e.pointerId === jid) mover(e); });
    const fimJoy = e => { if (e.pointerId !== jid) return; jid = null; I.joy.on = false; I.joy.x = I.joy.y = 0; knob.style.transform = ''; };
    joy.addEventListener('pointerup', fimJoy); joy.addEventListener('pointercancel', fimJoy);

    const olhar = root.querySelector('#olhar');
    let lid = null, lx = 0, ly = 0;
    olhar.addEventListener('pointerdown', e => { lid = e.pointerId; olhar.setPointerCapture(lid); lx = e.clientX; ly = e.clientY; });
    olhar.addEventListener('pointermove', e => {
      if (e.pointerId !== lid) return;
      I.look.dx += (e.clientX - lx) * 1.5; I.look.dy += (e.clientY - ly) * 1.5; lx = e.clientX; ly = e.clientY;
    });
    const fimOlhar = e => { if (e.pointerId === lid) lid = null; };
    olhar.addEventListener('pointerup', fimOlhar); olhar.addEventListener('pointercancel', fimOlhar);

    root.querySelectorAll('[data-k]').forEach(b => {
      const code = b.dataset.k;
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        try { b.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
        if (!keys.has(code)) pressed.add(code);
        keys.add(code); b.classList.add('on');
      });
      const solta = () => { if (keys.has(code)) released.add(code); keys.delete(code); b.classList.remove('on'); };
      b.addEventListener('pointerup', solta); b.addEventListener('pointercancel', solta); b.addEventListener('lostpointercapture', solta);
    });
  };

  /* painel F3: mostra teclas presas, foco e estado do jogo (para o usuário mandar print) */
  I.painelDebug = (extra = () => '') => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:8px;top:120px;z-index:99;font:12px ui-monospace,Menlo,monospace;color:#c8ffd9;background:rgba(0,0,0,.6);padding:6px 8px;white-space:pre;display:none;pointer-events:none';
    document.body.appendChild(d);
    addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); d.style.display = d.style.display === 'none' ? 'block' : 'none'; } }, true);
    return () => {
      if (d.style.display !== 'none') d.textContent = `teclas: ${[...keys].join(' ') || '-'}\nfoco: ${document.hasFocus()}  trava: ${I.travado}\n${extra()}\nrecentes: ${log.join(' ')}`;
    };
  };
})();
