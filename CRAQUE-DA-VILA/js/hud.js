/* =====================================================================
   CRAQUE DA VILA — hud.js
   Interface: relógio, dinheiro, estrelas e energia; radar que gira com a
   câmera; mapa grande com destino; SMS; avisos; banners (Split Text);
   bônus; balões de fala; placar de TV; barra de força; painéis (Mask
   Reveal); transição (Wipe); pausa; controles de toque.
   Animações da biblioteca: Split Text, Wipe, Mask Reveal, Easing e Grain.
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U, I = CV.input;
  const ui = CV.ui = { aberto: false, pausado: false, mapaAberto: false, waypoint: null };
  const $ = (sel, r = document) => r.querySelector(sel);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const cache = {};
  const setTxt = (k, node, v) => { if (cache[k] !== v) { cache[k] = v; node.textContent = v; } };
  const setHtml = (k, node, v) => { if (cache[k] !== v) { cache[k] = v; node.innerHTML = v; } };
  let R = null, H = {};

  // Split Text (biblioteca): quebra em letras com atraso escalonado
  function split(node, txt) {
    node.textContent = ''; node.setAttribute('aria-label', txt);
    [...txt].forEach((ch, i) => { const s = el('span', 'split-unit'); s.textContent = ch; s.style.setProperty('--i', i); s.setAttribute('aria-hidden', 'true'); node.append(s); });
  }

  /* ---------------- montagem ---------------- */
  ui.init = root => {
    R = root;
    root.innerHTML = `
      <div class="hud-topo-esq">
        <div class="objetivo" id="h-obj"></div>
        <div class="placar" id="h-placar" hidden><span class="pa"><i></i><b></b></span><span class="pg"></span><span class="pb"><b></b><i></i></span><span class="pm"></span></div>
      </div>
      <div class="hud-topo-dir">
        <div class="relogio"><b id="h-hora">15:00</b><small id="h-dia">Dia 1</small></div>
        <div class="grana" id="h-grana">R$ 50</div>
        <div class="estrelas" id="h-estrelas"></div>
        <div class="energia"><i id="h-energia"></i></div>
      </div>
      <div class="radar-box"><canvas id="h-radar"></canvas><div class="local" id="h-local"></div></div>
      <div class="treino-box" id="h-treino" hidden><b></b><span></span></div>
      <div class="sms-pilha" id="h-sms"></div>
      <div class="aviso" id="h-aviso"></div>
      <div class="banner" id="h-banner"><div class="bt" data-split></div><div class="bs mask-line"><span></span></div></div>
      <div class="bonus-pilha" id="h-bonus"></div>
      <div class="falas" id="h-falas"></div>
      <div class="embaix" id="h-embaix" hidden>
        <div class="combo"><b>0</b><small>seguidas</small></div>
        <div class="anel-box"><i class="alvo"></i><i class="anel"></i></div>
        <div class="teclas"></div>
        <div class="info"></div>
      </div>
      <div class="baixo">
        <div class="carga" id="h-carga" hidden><i class="zona"></i><i class="fill"></i><span>FORÇA</span></div>
        <div class="prompt" id="h-prompt"></div>
        <div class="dicas" id="h-dicas"></div>
      </div>
      <div class="painel-fundo" id="h-painel" hidden><div class="painel" data-anim="mask-circle"><header></header><div class="corpo"></div><footer></footer></div></div>
      <div class="mapa" id="h-mapa" hidden><canvas></canvas><div class="mapa-leg"></div><button class="mapa-x">Fechar (M)</button></div>
      <div class="pausa" id="h-pausa" hidden></div>
      <div class="fade" id="h-fade"></div>`;
    for (const id of ['obj', 'placar', 'hora', 'dia', 'grana', 'estrelas', 'energia', 'radar', 'local', 'treino', 'sms', 'aviso', 'banner', 'bonus', 'falas', 'embaix', 'carga', 'prompt', 'dicas', 'painel', 'mapa', 'pausa', 'fade']) H[id] = $('#h-' + id, root);
    H.estrelas.innerHTML = '<i>★</i>'.repeat(5);
    preparaRadar();
    H.mapa.querySelector('.mapa-x').onclick = () => ui.mapa(false);
    H.mapa.querySelector('canvas').addEventListener('click', cliqueMapa);
    H.painel.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      CV.audio.tocar('clique', 0.8);
      if (b.dataset.acao && painelCfg && painelCfg.onAcao) painelCfg.onAcao(b.dataset.acao);
      else if (b.dataset.i != null) { const bt = painelCfg.botoes[+b.dataset.i]; fechaPainel(); if (bt && bt.acao) bt.acao(); }
    });
    addEventListener('resize', () => { preparaRadarTam(); if (ui.mapaAberto) desenhaMapa(); });
  };

  /* ---------------- quadro a quadro ---------------- */
  let tRadar = 0;
  ui.atualiza = dt => {
    const C = CV.carreira, S = C.S, J = CV.jogador, P = CV.partida;
    setTxt('hora', H.hora, U.hora(S.min)); setTxt('dia', H.dia, 'Dia ' + S.dia);
    setTxt('grana', H.grana, U.dinheiro(S.dinheiro));
    const est = C.estrelas();
    if (cache.est !== est) { cache.est = est; [...H.estrelas.children].forEach((s, i) => s.classList.toggle('on', i < est)); }
    const en = Math.round(S.energia);
    if (cache.en !== en) { cache.en = en; H.energia.style.width = en + '%'; H.energia.classList.toggle('baixa', en < 25); }
    const fora = !P.ativo;
    R.classList.toggle('em-campo', !fora);
    if (fora) {
      tRadar -= dt;
      if (tRadar <= 0) { tRadar = 1 / 30; desenhaRadar(); }
      setTxt('local', H.local, CV.mundo.nomeLocal(J.x, J.z));
    }
    atualizaFalas(dt);
    if (ui.mapaAberto) desenhaMapa();
  };

  /* ---------------- textos simples ---------------- */
  ui.objetivo = txt => setHtml('obj', H.obj, txt ? U.esc(txt) : '');
  ui.prompt = txt => {
    const t = txt ? (I.toque ? txt.replace(/^E ·/, 'AÇÃO ·').replace(/^F ·/, 'BIKE ·') : txt) : '';
    if (cache.prompt === t) return; cache.prompt = t;
    H.prompt.textContent = t; H.prompt.classList.toggle('on', !!t);
  };
  ui.dicas = html => { if (I.toque && html) html = ''; setHtml('dicas', H.dicas, html || ''); };
  let tAviso = 0;
  ui.aviso = (html, ms = 2200) => {
    H.aviso.innerHTML = html; H.aviso.classList.remove('on'); void H.aviso.offsetWidth; H.aviso.classList.add('on');
    clearTimeout(tAviso); tAviso = setTimeout(() => H.aviso.classList.remove('on'), ms);
  };
  ui.sms = (de, txt) => {
    const c = el('div', 'sms', `<b>${U.esc(de)}</b><p>${U.esc(txt)}</p>`);
    H.sms.prepend(c);
    while (H.sms.children.length > 3) H.sms.lastChild.remove();
    requestAnimationFrame(() => c.classList.add('on'));
    setTimeout(() => { c.classList.remove('on'); setTimeout(() => c.remove(), 500); }, 7500);
  };
  let tBanner = 0;
  ui.banner = (titulo, sub, ms = 2200, tipo = '') => {
    const b = H.banner, t = b.querySelector('.bt'), s = b.querySelector('.bs span');
    b.className = 'banner ' + tipo; split(t, titulo); s.textContent = sub || '';
    t.classList.remove('is-in'); b.classList.remove('is-in'); void b.offsetWidth;
    t.classList.add('is-in'); b.classList.add('is-in', 'on');
    clearTimeout(tBanner); tBanner = setTimeout(() => b.classList.remove('on'), ms);
  };
  ui.bonus = (txt, ruim) => {
    const b = el('div', 'bonus' + (ruim ? ' ruim' : ''), U.esc(txt));
    H.bonus.append(b);
    while (H.bonus.children.length > 3) H.bonus.firstChild.remove();
    setTimeout(() => b.remove(), 2200);
  };

  /* ---------------- balões de fala (3D → tela) ---------------- */
  const falas = [], _v = new THREE.Vector3();
  ui.fala = (x, y, z, txt) => {
    if (falas.length >= 4) { falas[0].el.remove(); falas.shift(); }
    const e = el('div', 'fala', U.esc(txt)); H.falas.append(e);
    falas.push({ el: e, x, y, z, t: 2.8 });
  };
  function atualizaFalas(dt) {
    const cam = CV.main.camera, w = innerWidth, h = innerHeight;
    for (let i = falas.length - 1; i >= 0; i--) {
      const f = falas[i]; f.t -= dt;
      if (f.t <= 0) { f.el.remove(); falas.splice(i, 1); continue; }
      _v.set(f.x, f.y, f.z);
      const d = _v.distanceTo(cam.position);
      _v.project(cam);
      const vis = _v.z < 1 && d < 35 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
      f.el.style.opacity = vis ? Math.min(1, f.t * 2) : 0;
      if (vis) f.el.style.transform = `translate(${(_v.x * 0.5 + 0.5) * w}px, ${(-_v.y * 0.5 + 0.5) * h}px) translate(-50%, -100%)`;
    }
  }

  /* ---------------- partida: placar, força, treino, embaixadinhas ---------------- */
  ui.placar = p => {
    H.placar.hidden = !p; H.obj.hidden = !!p;
    if (!p) return;
    const k = `${p.a}${p.ga}${p.gb}${p.b}${p.min}`;
    if (cache.placar === k) return; cache.placar = k;
    const [a, b] = [H.placar.querySelector('.pa'), H.placar.querySelector('.pb')];
    a.querySelector('b').textContent = p.a; a.querySelector('i').style.background = `linear-gradient(${p.corA} 60%, ${p.detA} 60%)`;
    b.querySelector('b').textContent = p.b; b.querySelector('i').style.background = `linear-gradient(${p.corB} 60%, ${p.detB} 60%)`;
    H.placar.querySelector('.pg').textContent = `${p.ga} - ${p.gb}`;
    H.placar.querySelector('.pm').textContent = `${Math.min(90, p.min)}'`;
  };
  ui.carga = p => {
    if (p == null) { H.carga.hidden = true; return; }
    H.carga.hidden = false;
    const fill = H.carga.querySelector('.fill');
    fill.style.width = (p * 100).toFixed(1) + '%'; fill.classList.toggle('demais', p > 0.9);
  };
  ui.treino = o => {
    H.treino.hidden = !o; if (!o) return;
    setTxt('trT', H.treino.querySelector('b'), o.titulo); setTxt('trL', H.treino.querySelector('span'), o.linha);
  };
  ui.embaix = o => {
    H.embaix.hidden = !o; if (!o) { cache.embTeclas = null; return; }
    setTxt('embC', H.embaix.querySelector('.combo b'), String(o.combo));
    const tk = H.embaix.querySelector('.teclas');
    const chave = o.parte || '-';
    if (cache.embTeclas !== chave) {
      cache.embTeclas = chave;
      const rot = { pe: I.toque ? 'Pé' : 'Espaço', coxa: 'E', cabeca: 'Q' };
      tk.innerHTML = Object.entries(o.nomes).map(([k, v]) => `<span class="${k === o.parte ? 'on' : ''}"><kbd>${rot[k]}</kbd>${v.nome}</span>`).join('');
    }
    const anel = H.embaix.querySelector('.anel');
    anel.style.transform = `translate(-50%,-50%) scale(${(1 + o.anel * 1.6).toFixed(3)})`;
    anel.style.opacity = o.parte ? 1 : 0;
    H.embaix.querySelector('.anel-box').classList.toggle('janela', !!o.janela);
    setHtml('embI', H.embaix.querySelector('.info'), `${'●'.repeat(Math.max(0, o.vidas))}<s>${'●'.repeat(Math.max(0, 3 - o.vidas))}</s> · ${Math.ceil(o.t)} s · gorjeta ${U.dinheiro(o.gorjeta)} · melhor ${o.melhor}`);
  };

  /* ---------------- painéis (Mask Reveal) ---------------- */
  let painelCfg = null;
  ui.painel = cfg => {
    painelCfg = cfg; ui.painelFixo = false;
    const p = H.painel.querySelector('.painel');
    p.className = 'painel ' + (cfg.classe || '');
    p.setAttribute('data-anim', 'mask-circle');
    p.querySelector('header').textContent = cfg.titulo;
    p.querySelector('.corpo').innerHTML = cfg.html || '';
    p.querySelector('footer').innerHTML = (cfg.botoes || [{ txt: 'Fechar' }]).map((b, i) => `<button data-i="${i}" class="${b.tipo || ''}">${U.esc(b.txt)}</button>`).join('');
    const reabrir = !H.painel.hidden;
    H.painel.hidden = false; ui.aberto = true;
    if (!reabrir) { p.classList.remove('is-in'); void p.offsetWidth; }
    p.classList.add('is-in');
    I.destravar(); I.limpa();
    CV.carreira.pausado = true; CV.jogador.bloqueado = true; ui.prompt(null);
  };
  function fechaPainel() {
    H.painel.hidden = true; ui.aberto = false; painelCfg = null; ui.painelFixo = false;
    CV.carreira.pausado = false;
    if (!CV.partida.ativo) CV.jogador.bloqueado = false;
    I.limpa();
  }
  ui.fechaPainel = fechaPainel;
  ui.resultado = r => {
    const nota = r.nota != null ? `<div class="nota ${r.nota >= 7.5 ? 'alta' : r.nota < 5.5 ? 'baixa' : ''}"><b>${r.nota.toFixed(1)}</b><small>nota</small></div>` : '';
    ui.painel({
      titulo: r.titulo, classe: 'resultado ' + (r.tipo || ''),
      html: `<div class="res-topo"><div><div class="res-placar">${U.esc(r.placar)}</div>${r.sub ? `<small>${U.esc(r.sub)}</small>` : ''}</div>${nota}</div>
             <table>${r.linhas.map(([k, v]) => `<tr><td>${U.esc(k)}</td><td>${U.esc(String(v))}</td></tr>`).join('')}</table>`,
      botoes: [{ txt: r.botao || 'Continuar', tipo: 'ok', acao: r.acao }],
    });
    ui.painelFixo = true; // resultado só fecha pelo botão (Esc não pula a volta para a cidade)
  };

  /* ---------------- transição (Wipe) ---------------- */
  let fadeOcupado = false;
  ui.fade = (cb, hold = 0.25) => {
    if (fadeOcupado) { try { cb && cb(); } catch (e) { console.error(e); } return; }
    fadeOcupado = true;
    const f = H.fade; f.className = 'fade entra';
    setTimeout(() => {
      try { cb && cb(); } catch (e) { console.error(e); }
      setTimeout(() => { f.className = 'fade sai'; setTimeout(() => { f.className = 'fade'; fadeOcupado = false; }, 420); }, hold * 1000);
    }, 400);
  };

  /* ---------------- radar e mapa ---------------- */
  let mapaBase = null, MX0 = 0, MZ0 = 0, MW = 0, MHt = 0;
  const ESC_MAPA = 1.2; // px por metro na imagem base
  function preparaRadar() {
    const M = CV.mundo, Hh = M.H;
    MX0 = -Hh - 30; MZ0 = -Hh - 30; MW = 2 * Hh + 60; MHt = 2 * Hh + 130;
    const c = document.createElement('canvas'); c.width = Math.ceil(MW * ESC_MAPA); c.height = Math.ceil(MHt * ESC_MAPA);
    const g = c.getContext('2d'); g.scale(ESC_MAPA, ESC_MAPA); g.translate(-MX0, -MZ0);
    g.fillStyle = '#5f8f4e'; g.fillRect(MX0, MZ0, MW, MHt);
    // praia e mar
    g.fillStyle = '#e8d3a2'; g.fillRect(-Hh - 40, Hh + 5, 2 * Hh + 80, 61);
    g.fillStyle = '#e5ddcc'; g.fillRect(-Hh - 40, Hh + 5, 2 * Hh + 80, 8);
    g.fillStyle = '#3a86c8'; g.fillRect(MX0, Hh + 66, MW, 80);
    // ruas
    g.fillStyle = '#4a4f57';
    for (let i = 0; i <= M.N; i++) { const p = M.C(i); g.fillRect(-Hh - 5, p - 5, 2 * Hh + 10, 10); g.fillRect(p - 5, -Hh - 5, 10, 2 * Hh + 10); }
    const cores = { casas: '#d9c9a8', predios: '#9fb0bf', campo: '#3f8a3a', estadio: '#2f7d32', arena: '#2f7d32', praca: '#78b35f', skate: '#c9c2b4', loja: '#9fb0bf', pizzaria: '#d9c9a8', acai: '#d9c9a8', casa: '#d9c9a8' };
    for (const b of M.blocos) {
      g.fillStyle = '#cbc3b3'; g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
      g.fillStyle = cores[b.tipo] || '#d9c9a8'; g.fillRect(b.lx0, b.lz0, b.lx1 - b.lx0, b.lz1 - b.lz0);
      if (b.tipo === 'campo' || b.tipo === 'estadio' || b.tipo === 'arena') {
        g.fillStyle = b.tipo === 'campo' ? '#b07a48' : '#4caf50'; g.fillRect(b.cx - 29, b.cz - 19, 58, 38);
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 0.8; g.strokeRect(b.cx - 29, b.cz - 19, 58, 38);
        g.beginPath(); g.moveTo(b.cx, b.cz - 19); g.lineTo(b.cx, b.cz + 19); g.stroke();
        if (b.tipo !== 'campo') { g.fillStyle = '#8d939a'; g.fillRect(b.cx - 31, b.cz - 31, 62, 9); g.fillRect(b.cx - 31, b.cz + 22, 62, 9); }
      }
    }
    mapaBase = c;
    preparaRadarTam();
  }
  function preparaRadarTam() {
    const c = H.radar, r = c.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const tam = Math.max(90, Math.round(r.width || 170));
    c.width = Math.round(tam * dpr); c.height = Math.round(tam * dpr);
    H.radarTam = tam; H.radarDpr = dpr;
  }
  const ALCANCE = 95; // metros do centro à borda do radar
  function desenhaRadar() {
    const c = H.radar, g = c.getContext('2d'), J = CV.jogador, cam = CV.cam, dpr = H.radarDpr, tam = H.radarTam;
    if (!tam) return;
    const r = tam / 2, s = r / ALCANCE, yaw = cam.modo === 'livre' ? cam.yaw : J.yaw;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, tam, tam);
    g.save(); g.beginPath(); g.arc(r, r, r - 1, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#2d4a33'; g.fillRect(0, 0, tam, tam);
    // mundo girado: frente da câmera para cima
    const a = -s * Math.cos(yaw), b = -s * Math.sin(yaw), cc = s * Math.sin(yaw), d = -s * Math.cos(yaw);
    const e = r - (a * J.x + cc * J.z), f = r - (b * J.x + d * J.z);
    g.setTransform(a * dpr, b * dpr, cc * dpr, d * dpr, e * dpr, f * dpr);
    g.globalAlpha = 0.92; g.drawImage(mapaBase, MX0, MZ0, MW, MHt); g.globalAlpha = 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const proj = (x, z) => [a * x + cc * z + e, b * x + d * z + f];
    // ícones (presos na borda quando longe)
    const C = CV.carreira, alvo = C.alvo;
    const icone = (x, z, tipo, corI, tamI, prende) => {
      let [px, py] = proj(x, z); const dx = px - r, dy = py - r, dd = Math.hypot(dx, dy), lim = r - tamI - 2;
      if (dd > lim) { if (!prende) return; px = r + dx / dd * lim; py = r + dy / dd * lim; }
      CV.mundo.desenhaIcone(g, tipo, px, py, tamI, corI);
    };
    for (const l of C.lugares()) icone(l.x, l.z, l.icone, l.cor, l === alvo ? 9 : 7, l === alvo || l.dinamico || l.id === 'casa');
    if (J.bike && J.estado !== 'bike' && J.estado !== 'montando') icone(J.bike.x, J.bike.z, 'bike', '#e63946', 6, false);
    if (ui.waypoint) {
      let [px, py] = proj(ui.waypoint.x, ui.waypoint.z); const dx = px - r, dy = py - r, dd = Math.hypot(dx, dy);
      if (dd > r - 8) { px = r + dx / dd * (r - 8); py = r + dy / dd * (r - 8); }
      g.fillStyle = '#ff4fa3'; g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
      if (Math.hypot(ui.waypoint.x - J.x, ui.waypoint.z - J.z) < 8) ui.waypoint = null;
    }
    g.restore();
    // borda e norte
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5; g.beginPath(); g.arc(r, r, r - 1.5, 0, Math.PI * 2); g.stroke();
    const angN = Math.atan2(-d, -cc), nx = r + Math.cos(angN) * (r - 9), ny = r + Math.sin(angN) * (r - 9); // norte = −Z no mundo
    g.fillStyle = '#111'; g.beginPath(); g.arc(nx, ny, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = '700 9px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 0.5);
    // seta do jogador
    g.save(); g.translate(r, r); g.rotate(U.angDiff(J.yawMov, yaw));
    g.fillStyle = '#ffd23f'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  ui.mapa = abrir => {
    if (abrir == null) abrir = !ui.mapaAberto;
    if (abrir && (ui.aberto || CV.partida.ativo)) return;
    ui.mapaAberto = abrir; H.mapa.hidden = !abrir;
    if (abrir) {
      I.destravar(); CV.carreira.pausado = true; CV.jogador.bloqueado = true;
      const leg = H.mapa.querySelector('.mapa-leg');
      leg.innerHTML = '<b>Lugares</b>' + CV.carreira.lugares().map(l => `<span><i style="background:${l.cor}"></i>${U.esc(l.nome)}</span>`).join('') + '<span class="peq">Clique no mapa para marcar um destino</span>';
      desenhaMapa();
    } else { CV.carreira.pausado = false; if (!CV.partida.ativo && !ui.aberto) CV.jogador.bloqueado = false; }
  };
  let mapaT = null;
  function desenhaMapa() {
    const c = H.mapa.querySelector('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d'), esc = Math.min(w / MW, h / MHt) * 0.96, ox = (w - MW * esc) / 2, oy = (h - MHt * esc) / 2;
    mapaT = { esc, ox, oy };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#16261b'; g.fillRect(0, 0, w, h);
    g.drawImage(mapaBase, ox, oy, MW * esc, MHt * esc);
    const P = (x, z) => [ox + (x - MX0) * esc, oy + (z - MZ0) * esc];
    for (const l of CV.carreira.lugares()) { const [x, y] = P(l.x, l.z); CV.mundo.desenhaIcone(g, l.icone, x, y, 10, l.cor); }
    const J = CV.jogador;
    if (J.bike) { const [x, y] = P(J.bike.x, J.bike.z); CV.mundo.desenhaIcone(g, 'bike', x, y, 8, '#e63946'); }
    if (ui.waypoint) { const [x, y] = P(ui.waypoint.x, ui.waypoint.z); g.fillStyle = '#ff4fa3'; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
    const [px, py] = P(J.x, J.z);
    g.save(); g.translate(px, py); g.rotate(-J.yawMov + Math.PI);
    g.fillStyle = '#ffd23f'; g.strokeStyle = '#111'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  function cliqueMapa(e) {
    if (!mapaT) return;
    const r = e.target.getBoundingClientRect();
    const x = MX0 + (e.clientX - r.left - mapaT.ox) / mapaT.esc, z = MZ0 + (e.clientY - r.top - mapaT.oy) / mapaT.esc;
    ui.waypoint = { x, z }; CV.audio.tocar('clique', 0.8); desenhaMapa();
  }

  /* ---------------- pausa ---------------- */
  ui.pausa = b => {
    if (b === ui.pausado) return;
    ui.pausado = b; H.pausa.hidden = !b;
    CV.audio.radio.pausa(b);
    if (b) { I.destravar(); abaPausa('menu'); } else I.limpa();
  };
  function abaPausa(aba) {
    const C = CV.carreira, S = C.S, P = CV.partida, a = C.atr();
    let corpo = '';
    if (aba === 'menu') {
      corpo = `<h2>Pausa</h2><div class="menu">
        <button data-p="voltar" class="ok">Continuar</button>
        <button data-p="carreira">Carreira</button>
        <button data-p="msgs">Mensagens</button>
        <button data-p="controles">Controles</button>
        <button data-p="som">${CV.audio.mudo ? 'Ligar o som' : 'Desligar o som'}</button>
        <button data-p="qual">Gráficos: ${CV.main.qualNome()}</button>
        ${P.ativo ? `<button data-p="abandonar">${P.modo === 'jogo' ? 'Simular o resto da partida' : 'Encerrar'}</button>` : ''}
        <button data-p="titulo">Voltar ao título</button></div>`;
    } else if (aba === 'carreira') {
      const notas = S.stats.notas, media = notas.length ? (notas.reduce((x, y) => x + y, 0) / notas.length).toFixed(1) : '–';
      const barra = (n, v) => `<div class="attr"><span>${n}</span><i><b style="width:${v}%"></b></i><em>${Math.round(v)}</em></div>`;
      corpo = `<h2>${U.esc(S.nome)} · ${S.numero}</h2><p class="peq">${U.esc(C.clube().nome)} · fama ${Math.round(S.fama)}/100 · ${'★'.repeat(C.estrelas())}${'☆'.repeat(5 - C.estrelas())}</p>
        ${barra('Chute', a.chute)}${barra('Drible', a.drible)}${barra('Velocidade', a.velocidade)}${barra('Fôlego', a.folego)}${barra('Bike', S.bikeSkill)}
        <table><tr><td>Jogos</td><td>${S.stats.jogos} (${S.stats.vitorias}V ${S.stats.empates}E ${S.stats.derrotas}D)</td></tr>
        <tr><td>Gols</td><td>${S.stats.gols}</td></tr><tr><td>Nota média</td><td>${media}</td></tr>
        <tr><td>Recorde de embaixadinhas</td><td>${S.recordeEmbaix}</td></tr><tr><td>Entregas</td><td>${S.entregas}</td></tr>
        <tr><td>Manobras de bike</td><td>${S.manobras}</td></tr><tr><td>Distância de bike</td><td>${S.km.toFixed(1)} km</td></tr></table>
        <div class="menu"><button data-p="menu">Voltar</button></div>`;
    } else if (aba === 'msgs') {
      corpo = `<h2>Mensagens</h2><div class="msgs">${S.msgs.map(m => `<div class="sms on"><b>${U.esc(m.de)} <small>dia ${m.dia} · ${m.hora}</small></b><p>${U.esc(m.txt)}</p></div>`).join('') || '<p>Nenhuma mensagem.</p>'}</div><div class="menu"><button data-p="menu">Voltar</button></div>`;
    } else if (aba === 'controles') {
      corpo = `<h2>Controles</h2><table class="ctl">
        <tr><td>WASD / setas</td><td>andar · na bike: W pedala, S freia, A/D vira</td></tr>
        <tr><td>Shift</td><td>correr · na bike: <b>toque várias vezes</b> para acelerar (em pé nos pedais)</td></tr>
        <tr><td>Espaço</td><td>pular · na bike: bunny hop · no jogo: segure e solte para chutar (com A/D apertado, chuta no canto)</td></tr>
        <tr><td>Q</td><td>na bike: empinar · no jogo: drible</td></tr>
        <tr><td>E</td><td>entrar nos lugares · no jogo: passe e tabela</td></tr>
        <tr><td>F</td><td>subir e descer da bike (rápido demais = tombo)</td></tr>
        <tr><td>H</td><td>campainha da bike</td></tr><tr><td>R</td><td>trocar a rádio</td></tr>
        <tr><td>M</td><td>mapa (clique marca destino)</td></tr><tr><td>Mouse</td><td>girar a câmera (clique na tela para travar)</td></tr>
        <tr><td>F3</td><td>painel de diagnóstico</td></tr></table><div class="menu"><button data-p="menu">Voltar</button></div>`;
    }
    H.pausa.innerHTML = `<div class="pausa-caixa">${corpo}</div>`;
    H.pausa.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      CV.audio.tocar('clique', 0.8);
      const p = b.dataset.p;
      if (p === 'voltar') ui.pausa(false);
      else if (p === 'som') { CV.audio.init(); CV.audio.setMudo(!CV.audio.mudo); abaPausa('menu'); }
      else if (p === 'qual') { CV.main.trocaQualidade(); abaPausa('menu'); }
      else if (p === 'abandonar') { ui.pausa(false); CV.partida.abandonar(); }
      else if (p === 'titulo') { ui.pausa(false); CV.main.titulo(); }
      else abaPausa(p);
    });
  }

  /* ---------------- toque: rótulos dos botões ---------------- */
  const PADRAO_PE = { ShiftLeft: 'Correr', Space: 'Pular', KeyE: 'Ação', KeyQ: '—', KeyF: 'Bike' };
  const PADRAO_BIKE = { ShiftLeft: 'Pedalar', Space: 'Pular', KeyE: 'Ação', KeyQ: 'Empinar', KeyF: 'Descer' };
  let rotCustom = null;
  function aplicaRotulos(map) {
    const k = JSON.stringify(map); if (cache.rot === k) return; cache.rot = k;
    document.querySelectorAll('#toque [data-k]').forEach(b => { if (map[b.dataset.k] != null) b.querySelector('span').textContent = map[b.dataset.k]; });
  }
  ui.rotulos = map => { rotCustom = map; if (map) aplicaRotulos(Object.assign({}, PADRAO_PE, { KeyF: '—' }, map)); };   // em campo F não faz nada
  ui.rotulosCidade = naBike => { if (!rotCustom) aplicaRotulos(naBike ? PADRAO_BIKE : PADRAO_PE); };
})();
