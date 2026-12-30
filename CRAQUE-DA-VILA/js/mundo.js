/* =====================================================================
   CRAQUE DA VILA — mundo.js
   A cidade: 6x6 quarteirões de 80 m (vila de casas coloridas com caixa
   d'água, centro de prédios, praça com coreto, pista de skate, campo de
   várzea, estádio, arena, praia com calçadão), céu com ciclo de dia e noite,
   colisão (caixas e rampas numa grade espacial) e marcadores de missão.
   Toda a geometria estática é juntada em poucos meshes com cor por vértice
   (pouquíssimas chamadas de desenho: roda em GPU Intel).
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U;
  const N = 6, P = 80, H = N * P / 2, MEIA = 5, CALC = 3;
  const C = i => -H + i * P;            // linha central da rua i (0..N)
  const M = CV.mundo = { N, P, H, C, MEIA, lugares: [], portas: [], campos: {}, marcadores: [], blocos: [] };

  const _cc = {};
  const cor = h => _cc[h] || (_cc[h] = new THREE.Color(h));
  const PAL = {
    asfalto: '#3b3f46', calcada: '#cbc3b3', lote: '#b8ab95', grama: '#6aa84f', grama2: '#5b9a44', terra: '#b07a48',
    casas: ['#f2b134', '#e8505b', '#2ec4b6', '#5fa8d3', '#f7efe0', '#f28ab2', '#ff9f1c', '#9b8cff', '#7ccf8a', '#f6d6ad', '#e07a5f', '#81b29a'],
    predios: ['#8fa7b8', '#b9c4cc', '#d8d0c2', '#7d8b99', '#c7b8a5', '#9fb7a8', '#e2dccf', '#6f7f8f'],
    telha: '#b8533a', caixaAgua: '#2d6cdf', porta: '#5a3a26', moldura: '#f4f1ea', vidro: '#56697a', muro: ['#efe7da', '#d9cbb3', '#c9d6df'],
    tronco: '#6b4a2f', copa: ['#3f7d3a', '#4f8f3f', '#2f6a34'], ipeA: '#f4c430', ipeR: '#e86aa6', poste: '#4a4f57',
  };

  /* ---------------- geometrias unitárias (não indexadas) ---------------- */
  const ni = g => (g.index ? g.toNonIndexed() : g);
  const G = {
    caixa: ni((() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; })()),
    cil8: ni((() => { const g = new THREE.CylinderGeometry(1, 1, 1, 8); g.translate(0, 0.5, 0); return g; })()),
    cil12: ni((() => { const g = new THREE.CylinderGeometry(1, 1, 1, 12); g.translate(0, 0.5, 0); return g; })()),
    cone4: ni((() => { const g = new THREE.ConeGeometry(1, 1, 4); g.rotateY(Math.PI / 4); g.translate(0, 0.5, 0); return g; })()),
    cone8: ni((() => { const g = new THREE.ConeGeometry(1, 1, 8); g.translate(0, 0.5, 0); return g; })()),
    cone10: ni((() => { const g = new THREE.ConeGeometry(1, 1, 10, 3); g.translate(0, 0.5, 0); return g; })()),
    esf: ni(new THREE.IcosahedronGeometry(1, 1)),
    esf0: ni(new THREE.IcosahedronGeometry(1, 0)),
  };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  function matriz(x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
    return _m.compose(_p, _q, _s);
  }

  /* ---------------- montador: junta geometria com cor por vértice ---------------- */
  const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
  class Montador {
    constructor(uv) { this.p = []; this.n = []; this.c = []; this.u = uv ? [] : null; }
    add(g, m, col, ao) {
      const pos = g.attributes.position, nor = g.attributes.normal;
      _nm.getNormalMatrix(m);
      for (let i = 0; i < pos.count; i++) {
        _v.fromBufferAttribute(pos, i).applyMatrix4(m);
        _n.fromBufferAttribute(nor, i).applyMatrix3(_nm).normalize();
        this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
        const k = ao ? 0.74 + 0.26 * U.clamp((_v.y - ao[0]) / ao[1], 0, 1) : 1;
        this.c.push(col.r * k, col.g * k, col.b * k);
        if (this.u) this.u.push(0.02, 0.02);
      }
    }
    caixa(x, y, z, sx, sy, sz, c, ry = 0, ao) { this.add(G.caixa, matriz(x, y, z, sx, sy, sz, ry), cor(c), ao); }
    // triângulo/quad com normal calculada; "dentro" = ponto interno para orientar a face para fora
    tri(a, b, c, col, uv) {
      const ab = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), ac = _n.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      const nx = ab.y * ac.z - ab.z * ac.y, ny = ab.z * ac.x - ab.x * ac.z, nz = ab.x * ac.y - ab.y * ac.x;
      const l = Math.hypot(nx, ny, nz) || 1;
      for (const [q, i] of [[a, 0], [b, 1], [c, 2]]) {
        this.p.push(q[0], q[1], q[2]); this.n.push(nx / l, ny / l, nz / l); this.c.push(col.r, col.g, col.b);
        if (this.u) this.u.push(uv ? uv[i * 2] : 0.02, uv ? uv[i * 2 + 1] : 0.02);
      }
    }
    quad(a, b, c, d, col, dentro, uv) {
      if (dentro) { // garante normal apontando para fora
        const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const nx = ab[1] * ac[2] - ab[2] * ac[1], ny = ab[2] * ac[0] - ab[0] * ac[2], nz = ab[0] * ac[1] - ab[1] * ac[0];
        const cx = (a[0] + c[0]) / 2 - dentro[0], cy = (a[1] + c[1]) / 2 - dentro[1], cz = (a[2] + c[2]) / 2 - dentro[2];
        if (nx * cx + ny * cy + nz * cz < 0) { const t = b; b = d; d = t; if (uv) uv = [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]]; }
      }
      this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]);
      this.tri(a, c, d, col, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]);
    }
    mesh(material, sombra = true) {
      if (!this.p.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      if (this.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, material);
      m.matrixAutoUpdate = false; m.castShadow = sombra; m.receiveShadow = true;
      return m;
    }
  }
  // divide a cidade em pedaços de 160 m para o culling por câmera
  class Pedacos {
    constructor(uv) { this.uv = uv; this.m = new Map(); }
    de(x, z) {
      const k = Math.floor((x + H + 60) / 160) + ',' + Math.floor((z + H + 60) / 160);
      let mm = this.m.get(k); if (!mm) this.m.set(k, mm = new Montador(this.uv)); return mm;
    }
    caixa(x, y, z, sx, sy, sz, c, ry, ao) { this.de(x, z).caixa(x, y, z, sx, sy, sz, c, ry, ao); }
    add(g, m, col, x, z, ao) { this.de(x, z).add(g, m, col, ao); }
    meshes(material, sombra) { const out = []; for (const mm of this.m.values()) { const me = mm.mesh(material, sombra); if (me) out.push(me); } return out; }
  }

  /* ---------------- colisão: caixas e rampas numa grade ---------------- */
  const GRADE = 16, grade = new Map();
  const chave = (i, j) => (i + 1024) * 4096 + (j + 1024);
  function insere(o) {
    for (let i = Math.floor(o.x0 / GRADE); i <= Math.floor(o.x1 / GRADE); i++)
      for (let j = Math.floor(o.z0 / GRADE); j <= Math.floor(o.z1 / GRADE); j++) {
        const k = chave(i, j); let L = grade.get(k); if (!L) grade.set(k, L = []); L.push(o);
      }
  }
  let qid = 0;
  function consulta(x0, z0, x1, z1, out) {
    qid++; out.length = 0;
    for (let i = Math.floor(x0 / GRADE); i <= Math.floor(x1 / GRADE); i++)
      for (let j = Math.floor(z0 / GRADE); j <= Math.floor(z1 / GRADE); j++) {
        const L = grade.get(chave(i, j)); if (!L) continue;
        for (const o of L) if (o.q !== qid) { o.q = qid; out.push(o); }
      }
    return out;
  }
  M.caixa = (x0, z0, x1, z1, top) => { const o = { k: 0, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), top, q: 0 }; insere(o); return o; };
  M.rampa = (x0, z0, x1, z1, eixo, h0, h1) => { const o = { k: 1, x0, z0, x1, z1, eixo, h0, h1, top: Math.max(h0, h1), q: 0 }; insere(o); return o; };
  const altura = (o, x, z) => (o.k === 0 ? o.top : o.h0 + (o.h1 - o.h0) * U.clamp(o.eixo === 'x' ? (x - o.x0) / (o.x1 - o.x0) : (z - o.z0) / (o.z1 - o.z0), 0, 1));
  const tmp = [];
  // altura do chão no ponto, considerando só superfícies até y+passo
  M.chao = (x, z, y, passo = 0.4) => {
    consulta(x, z, x, z, tmp); let g = 0;
    for (const o of tmp) if (x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1) { const h = altura(o, x, z); if (h <= y + passo && h > g) g = h; }
    return g;
  };
  // empurra um círculo para fora das paredes; marca bloqueio por rampa
  function colide(e, r, passo) {
    consulta(e.x - r, e.z - r, e.x + r, e.z + r, tmp);
    let bateu = false, nx = 0, nz = 0; e.rampaBloq = false;
    for (const o of tmp) {
      if (o.k === 1) {
        if (e.x >= o.x0 && e.x <= o.x1 && e.z >= o.z0 && e.z <= o.z1 && altura(o, e.x, e.z) > e.y + passo) e.rampaBloq = true;
        continue;
      }
      if (o.top <= e.y + passo) continue;
      const cx = U.clamp(e.x, o.x0, o.x1), cz = U.clamp(e.z, o.z0, o.z1);
      let dx = e.x - cx, dz = e.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2), p = r - d; dx /= d; dz /= d; e.x += dx * p; e.z += dz * p; nx += dx; nz += dz; }
      else {
        const l = e.x - o.x0, rr = o.x1 - e.x, t = e.z - o.z0, b = o.z1 - e.z, m = Math.min(l, rr, t, b);
        if (m === l) { e.x = o.x0 - r; nx -= 1; } else if (m === rr) { e.x = o.x1 + r; nx += 1; } else if (m === t) { e.z = o.z0 - r; nz -= 1; } else { e.z = o.z1 + r; nz += 1; }
      }
      bateu = true;
    }
    return { bateu, nx, nz };
  }
  // move uma entidade {x,z,y} com colisão (deslizando nas paredes)
  M.mover = (e, dx, dz, r, passo) => {
    const ox = e.x, oz = e.z;
    e.x = ox + dx; e.z = oz + dz;
    let res = colide(e, r, passo);
    if (e.rampaBloq) {
      e.x = ox + dx; e.z = oz; let r1 = colide(e, r, passo);
      if (e.rampaBloq) { e.x = ox; e.z = oz + dz; r1 = colide(e, r, passo); if (e.rampaBloq) { e.x = ox; e.z = oz; } }
      const l = Math.hypot(dx, dz) || 1;
      res = { bateu: true, nx: -dx / l, nz: -dz / l };
      if (r1.bateu) { res.nx += r1.nx; res.nz += r1.nz; }
    }
    return res;
  };
  // ponto dentro de algo sólido (para a câmera não atravessar prédio)
  M.solido = (x, y, z) => {
    consulta(x, z, x, z, tmp);
    for (const o of tmp) if (o.k === 0 && o.top > 1.3 && o.top > y && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return true;
    return false;
  };

  /* ---------------- texturas em canvas ---------------- */
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  function texFachada() {
    const [c, g] = canvas(256, 256), [ce, ge] = canvas(256, 256);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); ge.fillStyle = '#000'; ge.fillRect(0, 0, 256, 256);
    const r = U.rng(7);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64, y = j * 64;
      g.fillStyle = '#d9dde0'; g.fillRect(x + 6, y + 8, 52, 44);
      g.fillStyle = r() < 0.5 ? '#5d7384' : '#6c8496'; g.fillRect(x + 9, y + 11, 46, 38);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 9, y + 11, 46, 7);
      g.fillStyle = '#d9dde0'; g.fillRect(x + 31, y + 11, 2, 38);
      if (r() < 0.42) { ge.fillStyle = r() < 0.7 ? '#ffd79a' : '#cfe7ff'; ge.fillRect(x + 9, y + 11, 46, 38); }
    }
    const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(ce);
    for (const x of [t, te]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; }
    return [t, te];
  }
  function texCampo(tipo) {
    const W = 1160, Hh = 760, k = W / 58;
    const [c, g] = canvas(W, Hh);
    if (tipo === 'grama') {
      for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#3f8f3a' : '#4b9c42'; g.fillRect(i * W / 14, 0, W / 14 + 1, Hh); }
    } else {
      g.fillStyle = '#b37645'; g.fillRect(0, 0, W, Hh);
      const r = U.rng(11);
      for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,50,25,.10)' : 'rgba(240,200,150,.10)'; const s = 6 + r() * 40; g.beginPath(); g.ellipse(r() * W, r() * Hh, s, s * 0.6, r() * 3, 0, 7); g.fill(); }
      for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(80,140,60,.35)'; const s = 10 + r() * 50, edge = r() < 0.5; g.beginPath(); g.ellipse(edge ? (r() < 0.5 ? r() * 90 : W - r() * 90) : r() * W, edge ? r() * Hh : (r() < 0.5 ? r() * 60 : Hh - r() * 60), s, s * 0.7, r() * 3, 0, 7); g.fill(); }
    }
    g.strokeStyle = tipo === 'grama' ? 'rgba(255,255,255,.92)' : 'rgba(255,250,235,.8)';
    g.lineWidth = 0.13 * k;
    const X = m => (m + 29) * k, Z = m => (m + 19) * k;
    g.strokeRect(X(-28.4), Z(-18.4), 56.8 * k, 36.8 * k);
    g.beginPath(); g.moveTo(X(0), Z(-18.4)); g.lineTo(X(0), Z(18.4)); g.stroke();
    g.beginPath(); g.arc(X(0), Z(0), 5 * k, 0, 7); g.stroke();
    for (const s of [-1, 1]) {
      const gx = s * 28.4;
      g.strokeRect(Math.min(X(gx), X(gx - s * 9.5)), Z(-11), 9.5 * k, 22 * k);
      g.strokeRect(Math.min(X(gx), X(gx - s * 3)), Z(-5), 3 * k, 10 * k);
      g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(X(gx - s * 7.5), Z(0), 0.2 * k, 0, 7); g.fill();
      g.beginPath(); g.arc(X(gx - s * 7.5), Z(0), 5.5 * k, s > 0 ? Math.PI * 0.72 : -Math.PI * 0.28, s > 0 ? Math.PI * 1.28 : Math.PI * 0.28); g.stroke();
    }
    g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(X(0), Z(0), 0.2 * k, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function texTexto(txt, fundo, frente, w = 512, h = 128, fonte = 'Bungee') {
    const [c, g] = canvas(w, h);
    const desenha = () => {
      g.fillStyle = fundo; g.fillRect(0, 0, w, h);
      g.fillStyle = frente; g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = h * 0.56; g.font = `${fs}px "${fonte}", Impact, "Arial Black", sans-serif`;
      while (g.measureText(txt).width > w * 0.9 && fs > 10) { fs -= 2; g.font = `${fs}px "${fonte}", Impact, "Arial Black", sans-serif`; }
      g.fillText(txt, w / 2, h / 2 + 2);
      t.needsUpdate = true;
    };
    const t = new THREE.CanvasTexture(c);
    desenha(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(desenha);
    return t;
  }
  function texRede() {
    const [c, g] = canvas(64, 64); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
    for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function texMar() {
    const [c, g] = canvas(256, 256); g.fillStyle = '#1f86b0'; g.fillRect(0, 0, 256, 256);
    const r = U.rng(5);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(255,255,255,${0.06 + r() * 0.12})`; g.lineWidth = 1 + r() * 2; const x = r() * 256, y = r() * 256, l = 10 + r() * 30; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 6); return t;
  }
  function texCalcadao() { // ondas de pedra portuguesa
    const [c, g] = canvas(256, 256); g.fillStyle = '#f3efe6'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#2b2b2b';
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let x = 0; x <= 256; x += 4) { const y = 64 + k * 128 + Math.sin(x / 256 * Math.PI * 2) * 34; x === 0 ? g.moveTo(x, y) : g.lineTo(x, y); } for (let x = 256; x >= 0; x -= 4) g.lineTo(x, 64 + k * 128 + 44 + Math.sin(x / 256 * Math.PI * 2) * 34); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(120, 1.6); return t;
  }
  function texGradiente() {
    const [c, g] = canvas(4, 64); const gr = g.createLinearGradient(0, 64, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c);
  }
  function texPlacas() { // placas de publicidade do campo (marcas inventadas da própria vila)
    const [c, g] = canvas(1024, 64);
    const ads = [['PASTEL DO ZÉ', '#d62828', '#fff'], ['AÇAÍ DA VILA', '#6a1b9a', '#ffd23f'], ['BIKE EXPRESS', '#ffd23f', '#111'], ['BATUCADA FM', '#0b6e4f', '#fff'], ['ESPORTE TOTAL', '#ff7a1a', '#fff'], ['PIZZARIA DA VILA', '#fff', '#c1121f']];
    const w = 1024 / ads.length;
    ads.forEach(([t, f, l], i) => { g.fillStyle = f; g.fillRect(i * w, 0, w, 64); g.fillStyle = l; g.font = '800 30px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, i * w + w / 2, 33); });
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
  }

  /* ícones de marcador (também usados no radar) */
  M.desenhaIcone = (g, tipo, x, y, r, corFundo) => {
    g.save(); g.translate(x, y);
    g.fillStyle = corFundo || '#222'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.lineWidth = Math.max(1.5, r * 0.14); g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.2, r * 0.12);
    const s = r * 0.5;
    switch (tipo) {
      case 'casa': g.beginPath(); g.moveTo(-s, 0); g.lineTo(0, -s); g.lineTo(s, 0); g.lineTo(s * 0.7, 0); g.lineTo(s * 0.7, s * 0.9); g.lineTo(-s * 0.7, s * 0.9); g.lineTo(-s * 0.7, 0); g.closePath(); g.fill(); break;
      case 'bola': g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.fillStyle = corFundo || '#222'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; g.lineTo(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42); } g.fill(); break;
      case 'treino': g.beginPath(); g.moveTo(-s * 0.6, s * 0.9); g.lineTo(0, -s); g.lineTo(s * 0.6, s * 0.9); g.closePath(); g.fill(); g.fillStyle = corFundo || '#222'; g.fillRect(-s * 0.55, s * 0.15, s * 1.1, s * 0.22); break;
      case 'pizza': g.beginPath(); g.moveTo(0, s); g.lineTo(-s * 0.85, -s * 0.6); g.quadraticCurveTo(0, -s * 1.1, s * 0.85, -s * 0.6); g.closePath(); g.fill(); g.fillStyle = corFundo; for (const [a, b] of [[-0.2, -0.3], [0.25, -0.35], [0, 0.2]]) { g.beginPath(); g.arc(a * s, b * s, s * 0.14, 0, 7); g.fill(); } break;
      case 'loja': g.fillRect(-s * 0.75, -s * 0.3, s * 1.5, s * 1.2); g.beginPath(); g.arc(0, -s * 0.3, s * 0.45, Math.PI, 0); g.stroke(); break;
      case 'acai': g.beginPath(); g.moveTo(-s * 0.7, -s * 0.5); g.lineTo(s * 0.7, -s * 0.5); g.lineTo(s * 0.45, s * 0.95); g.lineTo(-s * 0.45, s * 0.95); g.closePath(); g.fill(); g.fillRect(s * 0.1, -s * 1.1, s * 0.14, s * 0.6); break;
      case 'embaix': g.font = `800 ${r * 1.05}px "Barlow Condensed", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('10', 0, r * 0.08); break;
      case 'contrato': g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.57, rr = i % 2 ? s * 0.45 : s; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); break;
      case 'entrega': g.fillRect(-s * 0.8, -s * 0.5, s * 1.6, s * 1.1); g.fillStyle = corFundo; g.fillRect(-s * 0.8, -s * 0.2, s * 1.6, s * 0.16); break;
      case 'bike': for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * s * 0.55, s * 0.3, s * 0.42, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-s * 0.55, s * 0.3); g.lineTo(-s * 0.1, -s * 0.35); g.lineTo(s * 0.55, s * 0.3); g.moveTo(-s * 0.1, -s * 0.35); g.lineTo(s * 0.35, -s * 0.35); g.stroke(); break;
      default: g.beginPath(); g.arc(0, 0, s * 0.5, 0, 7); g.fill();
    }
    g.restore();
  };
  function texIcone(tipo, c) {
    const [cv, g] = canvas(128, 128);
    const desenha = () => { g.clearRect(0, 0, 128, 128); M.desenhaIcone(g, tipo, 64, 64, 56, c); t.needsUpdate = true; };
    const t = new THREE.CanvasTexture(cv); desenha();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(desenha);
    return t;
  }

  /* =====================================================================
     CONSTRUÇÃO DA CIDADE
     ===================================================================== */
  const LAYOUT = [ // LAYOUT[bz][bx]  (z cresce para o sul, onde fica a praia)
    ['predios', 'predios', 'arena', 'predios', 'predios', 'predios'],
    ['casas', 'predios', 'predios', 'estadio', 'predios', 'predios'],
    ['casas', 'loja', 'praca', 'predios', 'predios', 'casas'],
    ['casas', 'casas', 'pizzaria', 'acai', 'casas', 'casas'],
    ['casas', 'campo', 'casa', 'skate', 'casas', 'casas'],
    ['casas', 'casas', 'casas', 'casas', 'casas', 'casas'],
  ];
  M.LAYOUT = LAYOUT;
  const RUAS_H = ['Av. do Contorno', 'Rua Quinze', 'Av. Central', 'Rua das Flores', 'Rua da Vila', 'Rua do Porto', 'Av. Atlântica'];
  const RUAS_V = ['Rua do Farol', 'Rua Ipê', 'Rua Coqueiral', 'Av. dos Craques', 'Rua Bela Vista', 'Rua do Sol', 'Rua da Serra'];
  M.bloco = (bx, bz) => {
    const x0 = C(bx) + MEIA, x1 = C(bx + 1) - MEIA, z0 = C(bz) + MEIA, z1 = C(bz + 1) - MEIA;
    return { bx, bz, tipo: LAYOUT[bz][bx], x0, x1, z0, z1, lx0: x0 + CALC, lx1: x1 - CALC, lz0: z0 + CALC, lz1: z1 - CALC, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
  };

  let B, BP, BV, BL; // montadores: base (cor por vértice), prédios (textura), vidros, luzes
  let rng;

  function arvore(x, z, tipo, s = 1, colisor = true) {
    const R = rng;
    if (tipo === 'palmeira') {
      let px = x, pz = z, y = 0.15; const inc = R() * 6.28, ix = Math.cos(inc) * 0.12, iz = Math.sin(inc) * 0.12;
      for (let k = 0; k < 5; k++) { B.add(G.cil8, matriz(px, y, pz, 0.17 * s, 1.5 * s, 0.17 * s, 0, iz * k * 0.5, -ix * k * 0.5), cor(k % 2 ? '#8a6a45' : '#7a5c3a'), x, z); px += ix * k * 0.5; pz += iz * k * 0.5; y += 1.45 * s; }
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + R(); B.add(G.cone4, matriz(px + Math.cos(a) * 1.3 * s, y - 0.25 * s, pz + Math.sin(a) * 1.3 * s, 0.35 * s, 2.8 * s, 0.07 * s, -a + Math.PI / 2, 0, 1.95), cor(k % 2 ? '#3f8a3a' : '#4f9a44'), x, z); }
      if (colisor) M.caixa(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 8);
      return;
    }
    const h = (2.0 + R() * 0.8) * s;
    B.add(G.cil8, matriz(x, 0.15, z, 0.17 * s, h, 0.17 * s), cor(PAL.tronco), x, z);
    const c = tipo === 'ipeA' ? PAL.ipeA : tipo === 'ipeR' ? PAL.ipeR : U.pick(PAL.copa);
    const cc = cor(c), r = (1.5 + R() * 0.6) * s;
    B.add(G.esf, matriz(x, 0.15 + h + r * 0.55, z, r, r * 0.82, r, R() * 3), cc, x, z);
    B.add(G.esf, matriz(x + r * 0.45, 0.15 + h + r * 0.35, z - r * 0.3, r * 0.68, r * 0.6, r * 0.68, R() * 3), new THREE.Color(c).multiplyScalar(0.88), x, z);
    if (colisor) M.caixa(x - 0.25, z - 0.25, x + 0.25, z + 0.25, h + 2);
  }
  function poste(x, z, dx, dz) { // braço do poste aponta para (dx,dz)
    B.caixa(x, 0.15, z, 0.16, 6.2, 0.16, PAL.poste);
    B.caixa(x + dx * 0.7, 6.1, z + dz * 0.7, Math.abs(dx) > 0 ? 1.5 : 0.12, 0.12, Math.abs(dz) > 0 ? 1.5 : 0.12, PAL.poste);
    B.caixa(x + dx * 1.35, 5.85, z + dz * 1.35, 0.5, 0.25, 0.5, '#2a2d33');
    BL.caixa(x + dx * 1.35, 5.76, z + dz * 1.35, 0.36, 0.1, 0.36, '#ffffff');
    M.caixa(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 6.2);
  }

  /* casa em coordenadas locais (fachada para +Z local), girada para o lado do lote */
  function casa(b, lado, a, w, R) {
    const d = 8 + R() * 3, recuo = 2.2 + R() * 1.2, andares = R() < 0.55 ? 1 : R() < 0.85 ? 2 : 3;
    const h = andares * 3.0 + 0.3;
    let cx, cz, ry;
    if (lado === 'N') { cx = a; cz = b.lz0 + recuo + d / 2; ry = Math.PI; }
    else if (lado === 'S') { cx = a; cz = b.lz1 - recuo - d / 2; ry = 0; }
    else if (lado === 'W') { cx = b.lx0 + recuo + d / 2; cz = a; ry = -Math.PI / 2; }
    else { cx = b.lx1 - recuo - d / 2; cz = a; ry = Math.PI / 2; }
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const W = (lx, lz) => [cx + lx * cs + lz * sn, cz - lx * sn + lz * cs];
    const put = (Mt, lx, y, lz, sx, sy, sz, c, ao) => { const [wx, wz] = W(lx, lz); Mt.caixa(wx, y, wz, sx, sy, sz, c, ry, ao); };
    const corCasa = U.pick(PAL.casas), base = 0.15;
    put(B, 0, base, 0, w, h, d, corCasa, [base, 3]);
    // porta, janelas, toldo
    const portaX = (R() < 0.5 ? -1 : 1) * (w / 2 - 1.4);
    put(B, portaX, base, d / 2 + 0.03, 1.0, 2.1, 0.08, PAL.porta);
    const comercio = R() < 0.12 && andares < 3;
    if (comercio) { // portinha de comércio com toldo
      put(B, -portaX * 0.4, base, d / 2 + 0.03, 2.6, 2.4, 0.1, '#8b9096');
      put(B, -portaX * 0.4, base + 2.6, d / 2 + 0.55, 3.2, 0.12, 1.1, U.pick(['#d62828', '#2a9d8f', '#f4a261', '#264653']));
    }
    for (let f = 0; f < andares; f++) {
      const y = base + 1.0 + f * 3.0;
      const xs = f === 0 ? (comercio ? [] : [-portaX * 0.55]) : (w > 7.4 ? [-w * 0.26, w * 0.26] : [0]);
      for (const xw of xs) {
        put(B, xw, y - 0.08, d / 2 + 0.02, 1.45, 1.25, 0.06, PAL.moldura);
        put(R() < 0.38 ? BL : BV, xw, y, d / 2 + 0.05, 1.15, 0.95, 0.06, R() < 0.5 ? '#ffd58a' : '#ffe3b0');
      }
      if (f > 0 && R() < 0.3) put(B, 0, y - 1.1, d / 2 + 0.5, w * 0.6, 0.12, 1.0, '#d8d2c6'); // sacada
    }
    if (R() < 0.3) put(B, w * 0.3 * (R() < 0.5 ? -1 : 1), base + 2.25, d / 2 + 0.2, 0.7, 0.45, 0.35, '#eaeaea'); // ar-condicionado
    // telhado: laje com caixa d'água ou telhado de telha
    if (R() < 0.55) {
      const t = 0.18;
      put(B, 0, base + h, d / 2 - t / 2, w, 0.5, t, corCasa); put(B, 0, base + h, -d / 2 + t / 2, w, 0.5, t, corCasa);
      put(B, w / 2 - t / 2, base + h, 0, t, 0.5, d, corCasa); put(B, -w / 2 + t / 2, base + h, 0, t, 0.5, d, corCasa);
      const kx = (R() - 0.5) * w * 0.4, kz = (R() - 0.5) * d * 0.4;
      const [wx, wz] = W(kx, kz);
      B.add(G.cil12, matriz(wx, base + h, wz, 0.75, 0.95, 0.75), cor(PAL.caixaAgua), wx, wz);
      B.add(G.cone8, matriz(wx, base + h + 0.95, wz, 0.8, 0.25, 0.8), cor('#245bc2'), wx, wz);
    } else {
      const [wx, wz] = W(0, 0);
      B.add(G.cone4, matriz(wx, base + h, wz, (w + 0.6) * 0.7071, 1.5 + R() * 0.8, (d + 0.6) * 0.7071, ry), cor(PAL.telha), wx, wz);
    }
    // muro na divisa com portão
    if (R() < 0.7) {
      const mz = d / 2 + recuo - 0.1, corM = U.pick(PAL.muro), hm = 1.25;
      const g0 = portaX - 0.75, g1 = portaX + 0.75;
      const seg = (xa, xb) => { if (xb - xa < 0.2) return; put(B, (xa + xb) / 2, base, mz, xb - xa, hm, 0.2, corM); };
      seg(-w / 2, g0); seg(g1, w / 2);
      put(B, portaX, base, mz, 1.5, 1.5, 0.08, '#3d4249');
      const [ax, az] = W(-w / 2, mz), [bx2, bz2] = W(w / 2, mz);
      M.caixa(Math.min(ax, bx2) - 0.12, Math.min(az, bz2) - 0.12, Math.max(ax, bx2) + 0.12, Math.max(az, bz2) + 0.12, hm + base);
    }
    // colisor do corpo da casa
    const [p0x, p0z] = W(-w / 2, -d / 2), [p1x, p1z] = W(w / 2, d / 2);
    M.caixa(Math.min(p0x, p1x), Math.min(p0z, p1z), Math.max(p0x, p1x), Math.max(p0z, p1z), base + h + 1);
    // ponto de entrega na calçada em frente à porta
    const [dx, dz] = W(portaX, 0);
    if (lado === 'N') M.portas.push({ x: dx, z: b.z0 + 1.5 }); else if (lado === 'S') M.portas.push({ x: dx, z: b.z1 - 1.5 });
    else if (lado === 'W') M.portas.push({ x: b.x0 + 1.5, z: dz }); else M.portas.push({ x: b.x1 - 1.5, z: dz });
  }

  function loteCasas(b, reservado) {
    const R = rng;
    const lados = [
      { f: 'N', ini: b.lx0, fim: b.lx1 }, { f: 'S', ini: b.lx0, fim: b.lx1 },
      { f: 'W', ini: b.lz0 + 15, fim: b.lz1 - 15 }, { f: 'E', ini: b.lz0 + 15, fim: b.lz1 - 15 },
    ];
    for (const L of lados) {
      let p = L.ini + R() * 1.2;
      while (p < L.fim - 6) {
        const w = 6 + R() * 3.2; if (p + w > L.fim) break;
        if (reservado && reservado.f === L.f && p < reservado.fim && p + w > reservado.ini) { p = reservado.fim + 0.6; continue; }
        casa(b, L.f, p + w / 2, w, R);
        p += w + (R() < 0.3 ? 0.5 + R() * 2 : 0.12);
      }
    }
    // quintais: árvores no miolo
    for (let i = 0; i < 5; i++) arvore(b.cx + (R() - 0.5) * 26, b.cz + (R() - 0.5) * 26, R() < 0.3 ? 'ipeA' : R() < 0.15 ? 'ipeR' : 'copa', 0.9 + R() * 0.4);
  }

  function lotePredios(b) {
    const R = rng, n = R() < 0.55 ? 2 : 3, sx = (b.lx1 - b.lx0) / n, sz = (b.lz1 - b.lz0) / n;
    const fator = 1 - b.bz * 0.18 + (b.bx >= 3 ? 0.12 : 0);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const px0 = b.lx0 + i * sx, pz0 = b.lz0 + j * sz;
      if (R() < 0.1) { // estacionamento / pracinha
        arvore(px0 + sx / 2, pz0 + sz / 2, R() < 0.5 ? 'ipeA' : 'copa', 1.1);
        continue;
      }
      const mg = 2 + R() * 1.5, x0 = px0 + mg, z0 = pz0 + mg, x1 = px0 + sx - mg, z1 = pz0 + sz - mg;
      const h = U.clamp((16 + R() * 46) * fator, 10, 70);
      const c = U.pick(PAL.predios);
      predio(x0, z0, x1, z1, 0.15 + 4.2, h, c);
      // térreo com lojas: faixa colorida, vitrine e marquise
      B.caixa((x0 + x1) / 2, 0.15, (z0 + z1) / 2, x1 - x0 + 0.3, 4.2, z1 - z0 + 0.3, U.pick(['#e9e4da', '#4a4f57', '#d7c3a1', '#c9d3db']), 0, [0.15, 3]);
      for (const [vx, vz, sx, sz] of [[(x0 + x1) / 2, z1 + 0.16, x1 - x0 - 2, 0.1], [(x0 + x1) / 2, z0 - 0.16, x1 - x0 - 2, 0.1], [x1 + 0.16, (z0 + z1) / 2, 0.1, z1 - z0 - 2], [x0 - 0.16, (z0 + z1) / 2, 0.1, z1 - z0 - 2]]) {
        BV.caixa(vx, 0.9, vz, sx, 2.4, sz, '#9cc7e0');
      }
      B.caixa((x0 + x1) / 2, 4.2, (z0 + z1) / 2, x1 - x0 + 1.6, 0.25, z1 - z0 + 1.6, U.pick(['#d62828', '#ffd23f', '#2a9d8f', '#ff7a1a', '#f4f1ea']));
      // casa de máquinas e antena
      B.caixa((x0 + x1) / 2 + (R() - 0.5) * 4, 4.35 + h, (z0 + z1) / 2 + (R() - 0.5) * 4, 3 + R() * 3, 2.2, 3 + R() * 3, '#b9b4aa');
      if (R() < 0.4) B.add(G.cil8, matriz(x0 + 2, 4.35 + h, z0 + 2, 0.08, 5 + R() * 4, 0.08), cor('#777'), x0, z0);
      M.caixa(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, 4.35 + h);
    }
  }
  // prédio com textura de janelas e UV em metros
  function predio(x0, z0, x1, z1, y0, h, c) {
    const Mt = BP.de((x0 + x1) / 2, (z0 + z1) / 2), col = cor(c), y1 = y0 + h;
    const off = Math.floor(rng() * 4) * 0.25;
    const face = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az);
      const u0 = off, u1 = off + L / 16, v0 = 0, v1 = h / 13.2;
      Mt.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], col, null, [u0, v0, u1, v0, u1, v1, u0, v1]);
    };
    face(x0, z1, x1, z1); face(x1, z0, x0, z0); face(x1, z1, x1, z0); face(x0, z0, x0, z1);
    Mt.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], new THREE.Color(c).multiplyScalar(0.85));
  }

  function rampaVisual(x0, z0, x1, z1, eixo, h0, h1, c) {
    const y = 0.15, col = cor(c), lado = new THREE.Color(c).multiplyScalar(0.8);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dentro = [cx, y + Math.max(h0, h1) * 0.3, cz];
    const Mt = B.de(cx, cz);
    let p; // cantos do topo
    if (eixo === 'x') p = [[x0, y + h0, z0], [x1, y + h1, z0], [x1, y + h1, z1], [x0, y + h0, z1]];
    else p = [[x0, y + h0, z0], [x1, y + h0, z0], [x1, y + h1, z1], [x0, y + h1, z1]];
    Mt.quad(p[0], p[1], p[2], p[3], col, [cx, y - 5, cz]);
    const base = p.map(q => [q[0], y, q[2]]);
    for (let i = 0; i < 4; i++) {
      const a = base[i], b = base[(i + 1) % 4], c2 = p[(i + 1) % 4], d = p[i];
      if (a[1] === d[1] && b[1] === c2[1] && Math.abs(c2[1] - y) < 0.01 && Math.abs(d[1] - y) < 0.01) continue;
      Mt.quad(a, b, c2, d, lado, dentro);
    }
    M.rampa(x0, z0, x1, z1, eixo, y + h0, y + h1);   // mesma base (0,15) do desenho
  }

  /* ---------------- quarteirões especiais ---------------- */
  function campoBase(b, id, tipo, nome) {
    const f = { id, tipo, nome, cx: b.cx, cz: b.cz, y: 0.15, comp: 58, larg: 38, torcidaPos: [] };
    const plano = new THREE.Mesh(new THREE.PlaneGeometry(58, 38), new THREE.MeshLambertMaterial({ map: texCampo(tipo) }));
    plano.rotation.x = -Math.PI / 2; plano.position.set(b.cx, 0.158, b.cz); plano.receiveShadow = true;
    plano.matrixAutoUpdate = false; plano.updateMatrix(); M.cena.add(plano);
    // gols
    const redeMat = new THREE.MeshLambertMaterial({ map: texRede(), transparent: true, side: THREE.DoubleSide, depthWrite: false });
    for (const s of [-1, 1]) {
      const gx = b.cx + s * 29;
      for (const zz of [-3, 3]) B.add(G.cil8, matriz(gx, 0.15, b.cz + zz, 0.07, 2.27, 0.07), cor('#ffffff'), gx, b.cz);
      B.add(G.cil8, matriz(gx, 0.15 + 2.2, b.cz - 3.07, 0.07, 6.14, 0.07, 0, Math.PI / 2), cor('#ffffff'), gx, b.cz);
      const rede = new THREE.Group(); rede.position.set(gx, 0.15, b.cz);
      const mk = (w, h, x, y, z, ry, rx) => { const g = new THREE.PlaneGeometry(w, h); const m = new THREE.Mesh(g, redeMat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); rede.add(m); };
      mk(6, 2.2, s * 1.6, 1.1, 0, Math.PI / 2);
      mk(1.6, 2.2, s * 0.8, 1.1, -3, 0); mk(1.6, 2.2, s * 0.8, 1.1, 3, 0);
      mk(1.6, 6, s * 0.8, 2.2, 0, 0, Math.PI / 2);
      M.cena.add(rede);
      B.add(G.cil8, matriz(gx + s * 1.6, 0.15, b.cz - 3, 0.03, 2.2, 0.03), cor('#ddd'), gx, b.cz);
      B.add(G.cil8, matriz(gx + s * 1.6, 0.15, b.cz + 3, 0.03, 2.2, 0.03), cor('#ddd'), gx, b.cz);
    }
    M.campos[id] = f;
    return f;
  }
  function arquibancada(f, lado, filas, x0, x1, zIni, cores, corFrente, degrau, prof, ocup) {
    // degraus de concreto ao longo de x, subindo para fora (lado = -1 norte, +1 sul)
    for (let r = 0; r < filas; r++) {
      const z = f.cz + lado * (zIni + r * prof + prof / 2), h = 0.55 + r * degrau;
      B.caixa((x0 + x1) / 2, 0.15, z, x1 - x0, h, prof, r % 2 ? '#9aa0a6' : '#a9afb5');
      B.caixa((x0 + x1) / 2, 0.15 + h, z + lado * 0.05, x1 - x0, 0.08, prof * 0.6, cores[r % cores.length]);
      for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.62) if (rng() < ocup) f.torcidaPos.push([x, 0.15 + h + 0.08, z + lado * 0.05, lado]);
    }
    const zf = f.cz + lado * (zIni + filas * prof + 0.25), hf = 0.55 + filas * degrau + 1.2;
    B.caixa((x0 + x1) / 2, 0.15, zf, x1 - x0, hf, 0.5, corFrente || '#8d939a');
  }
  function torres(f, alt) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = f.cx + sx * 31, z = f.cz + sz * 30.5;
      B.caixa(x, 0.15, z, 0.5, alt, 0.5, '#6b7178');
      B.caixa(x, alt, z, 3.2, 1.6, 0.4, '#3b3f46', Math.atan2(-sx, -sz));
      BL.caixa(x - sx * 0.25, alt + 0.2, z - sz * 0.25, 2.8, 1.2, 0.2, '#ffffff', Math.atan2(-sx, -sz));
    }
  }
  function placasPublicidade(f, mat) {
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(56, 0.9), mat);
      m.position.set(f.cx, 0.6, f.cz + s * 20.2); m.rotation.y = s > 0 ? Math.PI : 0;
      m.matrixAutoUpdate = false; m.updateMatrix(); M.cena.add(m);
      B.caixa(f.cx, 0.15, f.cz + s * 20.35, 56, 1.05, 0.1, '#2a2d33');
    }
  }
  function placa(txt, fundo, frente, x, y, z, w, h, ry) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texTexto(txt, fundo, frente), toneMapped: false }));
    m.position.set(x, y, z); m.rotation.y = ry || 0; m.matrixAutoUpdate = false; m.updateMatrix(); M.cena.add(m);
    return m;
  }

  function campoDaVila(b) {
    B.caixa(b.cx, 0.15, b.cz, 64, 0.004, 64, PAL.grama2);
    const f = campoBase(b, 'campo', 'terra', 'Campo da Vila');
    // alambrado com entrada ao norte
    const alamMat = new THREE.MeshLambertMaterial({ map: texRede(), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: 0xcfd6dc });
    alamMat.map.repeat.set(12, 1);
    const cerca = (xa, za, xb, zb) => {
      const L = Math.hypot(xb - xa, zb - za); if (L < 0.3) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.5), alamMat);
      m.position.set((xa + xb) / 2, 0.15 + 1.25, (za + zb) / 2); m.rotation.y = Math.atan2(-(zb - za), xb - xa);
      m.matrixAutoUpdate = false; m.updateMatrix(); M.cena.add(m);
      for (let k = 0; k <= Math.ceil(L / 4); k++) { const t = k / Math.ceil(L / 4); B.caixa(xa + (xb - xa) * t, 0.15, za + (zb - za) * t, 0.09, 2.6, 0.09, '#8d949b'); }
      M.caixa(Math.min(xa, xb) - 0.1, Math.min(za, zb) - 0.1, Math.max(xa, xb) + 0.1, Math.max(za, zb) + 0.1, 2.7);
    };
    const X0 = b.cx - 31, X1 = b.cx + 31, Z0 = b.cz - 21, Z1 = b.cz + 21;
    cerca(X0, Z0, b.cx - 2.5, Z0); cerca(b.cx + 2.5, Z0, X1, Z0);
    cerca(X1, Z0, X1, Z1); cerca(X1, Z1, X0, Z1); cerca(X0, Z1, X0, Z0);
    // arquibancada de madeira ao norte, dos dois lados da entrada
    for (const [xa, xb] of [[b.cx - 28, b.cx - 5], [b.cx + 5, b.cx + 28]]) {
      for (let r = 0; r < 4; r++) {
        const z = Z0 - 1.2 - r * 0.8, h = 0.45 + r * 0.42;
        B.caixa((xa + xb) / 2, 0.15, z, xb - xa, h, 0.8, r % 2 ? '#a0703f' : '#b27d48');
        for (let x = xa + 0.5; x < xb - 0.3; x += 0.7) f.torcidaPos.push([x, 0.15 + h, z, -1]);
      }
      M.caixa(xa, Z0 - 4.6, xb, Z0 - 0.8, 2.0);
    }
    // gente em pé ao longo do alambrado (sul)
    for (let x = b.cx - 26; x < b.cx + 26; x += 1.1) if (rng() < 0.45) f.torcidaPos.push([x, 0.15, Z1 + 1.0 + rng() * 1.5, 1]);
    // refletores e árvores
    for (const [x, z] of [[X0 - 0.6, Z0 - 0.6], [X1 + 0.6, Z0 - 0.6], [X0 - 0.6, Z1 + 0.6], [X1 + 0.6, Z1 + 0.6]]) {
      B.caixa(x, 0.15, z, 0.3, 11, 0.3, '#7b8188'); B.caixa(x, 11, z, 1.8, 0.9, 0.3, '#2a2d33');
      BL.caixa(x, 11.1, z + (z < b.cz ? 0.18 : -0.18), 1.6, 0.7, 0.05, '#ffffff');
      M.caixa(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 11);
    }
    for (let i = 0; i < 7; i++) arvore(b.cx - 28 + i * 9.3, b.lz1 - 2.2, i % 3 === 0 ? 'ipeA' : 'copa', 1);
    placa('CAMPO DA VILA', '#1b7f3a', '#ffd23f', b.cx, 3.4, Z0 - 0.15, 7, 1.4, 0);
    B.caixa(b.cx, 0.15, Z0 - 0.3, 0.2, 3, 0.2, '#6b4a2f'); // poste da placa (atrás)
    return f;
  }
  function estadio(b, id, nome, grande) {
    const f = campoBase(b, id, 'grama', nome);
    B.caixa(b.cx, 0.15, b.cz, 64, 0.003, 64, '#3f8a3a');
    const filas = grande ? 14 : 12, degrau = grande ? 0.6 : 0.45, prof = grande ? 0.7 : 0.8;
    const coresAssento = grande ? ['#d62828', '#ffffff', '#1d4ed8'] : ['#4d6b8a', '#5b7a99'];
    for (const s of [-1, 1]) arquibancada(f, s, filas, b.cx - 30.5, b.cx + 30.5, 21.2, coresAssento, grande ? '#f4f1ea' : '#8d939a', degrau, prof, grande ? 0.42 : 0.3);
    // fundos (atrás dos gols): muros com placas
    for (const s of [-1, 1]) B.caixa(b.cx + s * 31.6, 0.15, b.cz, 0.8, grande ? 9 : 6, 42, grande ? '#e9e4da' : '#9aa0a6');
    placasPublicidade(f, M._matPlacas);
    // fachada externa
    const alt = 0.55 + filas * degrau + 1.4;
    for (const s of [-1, 1]) {
      const z = b.cz + s * 31.75;
      B.caixa(b.cx, 0.15, z, 63.5, alt, 0.5, grande ? '#f4f1ea' : '#a7adb3', 0, [0.15, 4]);
      if (grande) for (let x = -30; x <= 30; x += 3) B.caixa(b.cx + x, 0.15, z + s * 0.35, 0.7, alt + 1.5, 0.3, ['#d62828', '#1d4ed8', '#ffd23f'][((x + 30) / 3) % 3]);
    }
    if (grande) { // cobertura da arena
      for (const s of [-1, 1]) { B.caixa(b.cx, alt + 2.2, b.cz + s * 27.5, 64, 0.4, 9, '#dfe3e6'); for (let x = -30; x <= 30; x += 10) B.caixa(b.cx + x, 0.15, b.cz + s * 31.5, 0.5, alt + 2.3, 0.5, '#c9ced3'); }
    }
    torres(f, grande ? 24 : 18);
    // portão e placa ao sul (rua)
    const zp = b.cz + 32.05;
    B.caixa(b.cx, 0.15, zp, 8, 4.2, 0.08, '#2b2f36');
    placa(nome.toUpperCase(), grande ? '#1d4ed8' : '#c8102e', '#ffffff', b.cx, alt - 0.9, zp + 0.06, 16, 2.2, 0);
    M.caixa(b.lx0, b.lz0, b.lx1, b.lz1 + 0.3, alt + 3);
    return f;
  }
  function pracaCentral(b) {
    const R = rng;
    B.caixa(b.cx, 0.15, b.cz, 64, 0.005, 64, PAL.grama);
    B.caixa(b.cx, 0.152, b.cz, 64, 0.006, 5, '#d9cfbd'); B.caixa(b.cx, 0.152, b.cz, 5, 0.006, 64, '#d9cfbd');
    // coreto
    B.add(G.cil8, matriz(b.cx + 16, 0.15, b.cz - 16, 4.2, 0.8, 4.2), cor('#e9e2d2'), b.cx, b.cz);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; B.caixa(b.cx + 16 + Math.cos(a) * 3.7, 0.95, b.cz - 16 + Math.sin(a) * 3.7, 0.18, 3.0, 0.18, '#ffffff'); }
    B.add(G.cone8, matriz(b.cx + 16, 3.95, b.cz - 16, 4.8, 2.2, 4.8), cor('#2e7d6b'), b.cx, b.cz);
    M.caixa(b.cx + 12, b.cz - 20, b.cx + 20, b.cz - 12, 0.95);
    // chafariz
    B.add(G.cil12, matriz(b.cx, 0.15, b.cz, 3.6, 0.6, 3.6), cor('#d9d2c3'), b.cx, b.cz);
    BV.add(G.cil12, matriz(b.cx, 0.6, b.cz, 3.2, 0.2, 3.2), cor('#5fb4d9'), b.cx, b.cz);
    B.add(G.cil8, matriz(b.cx, 0.75, b.cz, 0.5, 1.6, 0.5), cor('#d9d2c3'), b.cx, b.cz);
    M.caixa(b.cx - 3.6, b.cz - 3.6, b.cx + 3.6, b.cz + 3.6, 0.8);
    // bancos e ipês
    for (const [x, z, ry] of [[-8, -4, 0], [8, -4, 0], [-8, 4, 0], [8, 4, 0], [-4, -10, 1.57], [-4, 10, 1.57], [4, -10, 1.57], [4, 10, 1.57]]) banco(b.cx + x, b.cz + z, ry);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; const r = 22 + R() * 6; arvore(b.cx + Math.cos(a) * r, b.cz + Math.sin(a) * r, i % 3 === 0 ? 'ipeR' : i % 3 === 1 ? 'ipeA' : 'copa', 1.1); }
  }
  function banco(x, z, ry) {
    const sx = Math.abs(Math.cos(ry)) > 0.5 ? 2.2 : 0.6, sz = Math.abs(Math.cos(ry)) > 0.5 ? 0.6 : 2.2;
    B.caixa(x, 0.15, z, sx, 0.45, sz, '#8a5a3b');
    M.caixa(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, 0.6);
  }
  function skate(b) {
    // metade oeste: pracinha das embaixadinhas; metade leste: pista de skate/bike
    B.caixa(b.cx - 16, 0.15, b.cz, 32, 0.005, 64, '#d7cdb9');
    B.caixa(b.cx + 16, 0.15, b.cz, 32, 0.005, 64, '#b9bcc0');
    for (const [x, z, ry] of [[-26, -8, 1.57], [-26, 8, 1.57], [-16, -18, 0], [-16, 18, 0], [-6, -8, 1.57], [-6, 8, 1.57]]) banco(b.cx + x, b.cz + z, ry);
    for (const [x, z] of [[-28, -26], [-28, 26], [-4, -26], [-4, 26]]) arvore(b.cx + x, b.cz + z, 'ipeA', 1);
    const R = (x0, z0, x1, z1, e, h0, h1, c) => rampaVisual(b.cx + x0, b.cz + z0, b.cx + x1, b.cz + z1, e, h0, h1, c || '#c9ccd0');
    R(3, -22, 6.5, -17, 'x', 0, 1.5, '#e0a43a');          // rampa curta
    R(9, -3, 12.5, 3, 'x', 0, 1.1);                       // funbox: sobe
    B.caixa(b.cx + 15.75, 0.15, b.cz, 6.5, 1.1, 6, '#b5b9be'); M.caixa(b.cx + 12.5, b.cz - 3, b.cx + 19, b.cz + 3, 1.25);
    R(19, -3, 22.5, 3, 'x', 1.1, 0);                      // funbox: desce
    R(3, 11, 10, 17, 'x', 0, 2.6, '#e0a43a');            // mega rampa (o vão de 5 m pede ~9 m/s: toques no Shift)
    R(15, 11, 22, 17, 'x', 2.2, 0);                       // rampa de pouso
    R(26, -26, 30, -18, 'z', 0, 1.3, '#e0a43a');          // rampa lateral
    R(26, 18, 30, 26, 'z', 1.3, 0);
    placa('PISTA DO SKATE', '#ffd23f', '#111111', b.cx + 16, 2.2, b.lz0 + 0.3, 8, 1.2, Math.PI);
    B.caixa(b.cx + 16, 0.15, b.lz0 + 0.2, 0.15, 2.8, 0.15, '#4a4f57');
  }
  // prédio comercial especial (pizzaria, açaí, loja, casa do jogador)
  function especial(b, lado, ini, w, d, h, c, sinal) {
    let x0, x1, z0, z1, ry;
    if (lado === 'S') { x0 = b.lx0 + ini; x1 = x0 + w; z1 = b.lz1 - 1.5; z0 = z1 - d; ry = 0; }
    else if (lado === 'N') { x0 = b.lx0 + ini; x1 = x0 + w; z0 = b.lz0 + 1.5; z1 = z0 + d; ry = Math.PI; }
    else { x1 = b.lx1 - 1.5; x0 = x1 - d; z0 = b.lz0 + ini; z1 = z0 + w; ry = Math.PI / 2; }
    B.caixa((x0 + x1) / 2, 0.15, (z0 + z1) / 2, x1 - x0, h, z1 - z0, c, 0, [0.15, 3]);
    M.caixa(x0, z0, x1, z1, h + 0.5);
    let fx, fz, nx, nz;
    if (lado === 'S') { fx = (x0 + x1) / 2; fz = z1; nx = 0; nz = 1; }
    else if (lado === 'N') { fx = (x0 + x1) / 2; fz = z0; nx = 0; nz = -1; }
    else { fx = x1; fz = (z0 + z1) / 2; nx = 1; nz = 0; }
    // vitrine, porta e toldo
    const larg = lado === 'E' ? z1 - z0 : x1 - x0;
    const along = (o, y, sx, sy, sz2, cc, Mt = B) => Mt.caixa(fx + (nz ? o : 0) + nx * sz2 / 2, y, fz + (nx ? o : 0) + nz * sz2 / 2, nz ? sx : sz2, sy, nx ? sx : sz2, cc);
    along(0, 0.15, larg - 2, 2.6, 0.12, '#9cc7e0', BV);
    along(0, 3.0, larg + 0.6, 0.18, 1.6, sinal.toldo);
    const pl = placa(sinal.txt, sinal.fundo, sinal.frente, fx + nx * 0.08, h - 1.0, fz + nz * 0.08, Math.min(larg - 1, 10), 1.5, ry);
    return { x: fx + nx * 1.6, z: fz + nz * 1.6, placa: pl };
  }

  /* ---------------- ruas: asfalto, faixas, calçadas ---------------- */
  function ruas() {
    const asf = new THREE.Mesh(new THREE.PlaneGeometry(2 * H + 10, 2 * H + 10), new THREE.MeshLambertMaterial({ color: PAL.asfalto }));
    asf.rotation.x = -Math.PI / 2; asf.position.y = 0.001; asf.receiveShadow = true; asf.matrixAutoUpdate = false; asf.updateMatrix(); M.cena.add(asf);
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const x = C(i), z = C(j);
      // faixa central tracejada (amarela) até o próximo cruzamento
      if (i < N) for (let s = 9; s < P - 9; s += 5) B.caixa(x + s + 1.2, 0.002, z, 2.4, 0.012, 0.16, '#e9c46a');
      if (j < N) for (let s = 9; s < P - 9; s += 5) B.caixa(x, 0.002, z + s + 1.2, 0.16, 0.012, 2.4, '#e9c46a');
      // faixas de pedestre nos 4 braços
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if ((i === 0 && dx < 0) || (i === N && dx > 0) || (j === 0 && dz < 0) || (j === N && dz > 0)) continue;
        for (let k = -4; k <= 4; k += 1.1) {
          if (dx) B.caixa(x + dx * 7, 0.002, z + k, 2.2, 0.012, 0.55, '#f1f1ee');
          else B.caixa(x + k, 0.002, z + dz * 7, 0.55, 0.012, 2.2, '#f1f1ee');
        }
      }
    }
  }

  /* ---------------- céu e luzes ---------------- */
  const KF = [ // hora, topo, horizonte, cor do sol, intensidade do sol, hemisfério, noite
    [0, '#060b22', '#15203d', '#8ea4ff', 0.15, 0.42, 1],
    [4.9, '#0a1430', '#283057', '#8ea4ff', 0.14, 0.42, 1],
    [6.0, '#33508f', '#ff9c6b', '#ffb07a', 0.55, 0.52, 0.25],
    [7.4, '#3d86d8', '#ffd2a3', '#ffe2b8', 1.0, 0.72, 0],
    [11, '#2f7fe0', '#bfe3ff', '#fff4e0', 1.12, 0.8, 0],
    [16, '#2f7ad8', '#c9e4ff', '#fff0d6', 1.08, 0.78, 0],
    [17.6, '#3c62b8', '#ffb46b', '#ffb36b', 0.95, 0.66, 0],
    [18.4, '#3b3b7c', '#ff7c50', '#ff8a5c', 0.55, 0.52, 0.12],
    [19.3, '#141c46', '#4a3a6b', '#8ea4ff', 0.18, 0.45, 0.8],
    [24, '#060b22', '#15203d', '#8ea4ff', 0.15, 0.42, 1],
  ];
  const ceuEst = { topo: new THREE.Color(), horiz: new THREE.Color(), sol: new THREE.Color(), iSol: 1, iHemi: 0.8, noite: 0, dir: new THREE.Vector3(0, 1, 0) };
  const _ca = new THREE.Color(), _cb = new THREE.Color();
  function calculaCeu(hora) {
    let a = KF[0], b = KF[1];
    for (let i = 0; i < KF.length - 1; i++) if (hora >= KF[i][0] && hora <= KF[i + 1][0]) { a = KF[i]; b = KF[i + 1]; break; }
    const t = U.smooth((hora - a[0]) / Math.max(0.001, b[0] - a[0]));
    ceuEst.topo.copy(_ca.set(a[1])).lerp(_cb.set(b[1]), t);
    ceuEst.horiz.copy(_ca.set(a[2])).lerp(_cb.set(b[2]), t);
    ceuEst.sol.copy(_ca.set(a[3])).lerp(_cb.set(b[3]), t);
    ceuEst.iSol = U.lerp(a[4], b[4], t); ceuEst.iHemi = U.lerp(a[5], b[5], t); ceuEst.noite = U.lerp(a[6], b[6], t);
    const ang = (hora - 6) / 12 * Math.PI;
    const sol = new THREE.Vector3(Math.cos(ang) * 0.82, Math.max(Math.sin(ang), 0.08), -0.42).normalize();
    const lua = new THREE.Vector3(-0.18, 0.95, 0.24).normalize(); // alta: lua baixa jogava sombra serrilhada de prédio perto da câmera
    ceuEst.dir.copy(sol).lerp(lua, ceuEst.noite).normalize();
    ceuEst.solVisivel = new THREE.Vector3(Math.cos(ang) * 0.82, Math.sin(ang), -0.42).normalize();
  }
  function criaCeu() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { topo: { value: new THREE.Color() }, horiz: { value: new THREE.Color() }, solDir: { value: new THREE.Vector3(0, 1, 0) }, solCor: { value: new THREE.Color() }, noite: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 topo; uniform vec3 horiz; uniform vec3 solCor; uniform vec3 solDir; uniform float noite; varying vec3 vP;',
        'float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }',
        'void main(){',
        '  float h = max(vP.y, 0.0);',
        '  vec3 c = mix(horiz, topo, pow(h, 0.5));',
        '  float s = max(dot(vP, normalize(solDir)), 0.0);',
        '  c += solCor * (pow(s, 900.0) * 3.0 + pow(s, 10.0) * 0.32) * (1.0 - noite * 0.7);',
        '  if (noite > 0.02) { float st = step(0.9972, hash(floor(vP * 300.0))); c += vec3(st) * noite * smoothstep(0.05, 0.3, h); }',
        '  if (vP.y < 0.0) c = mix(horiz, horiz * 0.85, min(-vP.y * 5.0, 1.0));',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'].join('\n'),
    });
    const ceu = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 14), m);
    ceu.frustumCulled = false; ceu.renderOrder = -10;
    return ceu;
  }

  /* ---------------- fundo: serra, morro com casinhas, pedra no mar ---------------- */
  function cenarioDistante() {
    const R = rng, F = new Montador(false);
    const monte = (x, z, r, h, c) => F.add(G.cone10, matriz(x, -1, z, r, h, r * (0.8 + R() * 0.4), R() * 6), cor(c));
    const verdes = ['#4f7d5a', '#5b8a5f', '#476f55', '#6a9468'];
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * 0.95 + (i / 25) * Math.PI * 1.1, rr = 420 + R() * 160;
      monte(Math.cos(a) * rr, Math.sin(a) * rr * 0.9, 70 + R() * 90, 50 + R() * 120, U.pick(verdes));
    }
    // morro com casinhas (noroeste)
    const mx = -300, mz = -300, mr = 120, mh = 70;
    monte(mx, mz, mr, mh, '#5d8a55');
    for (let i = 0; i < 220; i++) {
      const a = U.lerp(-0.4, 1.9, R()), d = U.lerp(0.18, 0.85, R()) * mr;
      const x = mx + Math.cos(a) * d, z = mz + Math.sin(a) * d, y = -1 + mh * (1 - d / mr) - 0.5;
      F.add(G.caixa, matriz(x, y, z, 3 + R() * 3, 2.5 + R() * 3, 3 + R() * 3, R() * 0.4), cor(U.pick(PAL.casas)));
    }
    // pedra no mar (sudeste)
    F.add(G.esf, matriz(380, -10, H + 300, 60, 120, 75, 0.3), cor('#7a7f76'));
    F.add(G.esf, matriz(380, 70, H + 290, 40, 30, 50, 0.3), cor('#5e7f4f'));
    F.add(G.esf, matriz(300, -10, H + 260, 30, 60, 35, 0.8), cor('#858a80'));
    const m = F.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }), false);
    m.receiveShadow = false; M.cena.add(m);
  }

  function praia() {
    // faixa de areia + calçadão + mar
    M.caixa(-H - 40, H + 5, H + 40, H + 64, 0.15);
    // sem caixa embaixo do plano: dois triângulos de 560 m a 2 mm um do outro brigavam pela
    // profundidade (as ondas sumiam em listras). Só a guia do lado da rua e as pontas.
    const calc = new THREE.Mesh(new THREE.PlaneGeometry(2 * H + 80, 7.88), new THREE.MeshLambertMaterial({ map: texCalcadao() }));
    calc.rotation.x = -Math.PI / 2; calc.position.set(0, 0.152, H + 9.06); calc.receiveShadow = true; M.cena.add(calc);
    B.caixa(0, 0, H + 38.5, 2 * H + 80, 0.15, 51, '#e8d3a2');
    B.caixa(0, 0, H + 5.06, 2 * H + 80, 0.15, 0.12, '#e5ddcc');
    for (const s of [-1, 1]) B.caixa(s * (H + 39.94), 0, H + 9.06, 0.12, 0.15, 7.88, '#e5ddcc');
    const mar = new THREE.Mesh(new THREE.PlaneGeometry(3000, 900), new THREE.MeshLambertMaterial({ map: texMar(), color: 0xffffff }));
    mar.rotation.x = -Math.PI / 2; mar.position.set(0, 0.06, H + 60 + 450); M.cena.add(mar); M._mar = mar;
    const espuma = new THREE.Mesh(new THREE.PlaneGeometry(3000, 2.5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
    espuma.rotation.x = -Math.PI / 2; espuma.position.set(0, 0.1, H + 65.2); M.cena.add(espuma); M._espuma = espuma;
    const R = rng;
    for (let x = -H - 30; x <= H + 30; x += 13) arvore(x + R() * 3, H + 14.5, 'palmeira', 1 + R() * 0.25);
    // guarda-sóis e quiosques
    const cores = ['#e63946', '#ffd23f', '#2ec4b6', '#ff7a1a', '#3a86ff', '#ffffff'];
    for (let i = 0; i < 40; i++) {
      const x = U.lerp(-H - 20, H + 20, R()), z = H + 22 + R() * 28;
      B.caixa(x, 0.15, z, 0.06, 2.1, 0.06, '#ddd');
      B.add(G.cone8, matriz(x, 2.0, z, 1.4, 0.55, 1.4, R()), cor(U.pick(cores)), x, z);
      if (R() < 0.5) B.caixa(x + 0.8, 0.15, z + 0.4, 0.7, 0.08, 1.8, U.pick(cores));
    }
    for (const x of [-170, -40, 90, 200]) {
      B.caixa(x, 0.15, H + 18, 5, 2.6, 4, '#f4f1ea'); B.add(G.cone4, matriz(x, 2.75, H + 18, 4.6, 1.6, 4, 0), cor('#c58b4b'), x, H + 18);
      M.caixa(x - 2.5, H + 16, x + 2.5, H + 20, 3);
    }
    // rampa de areia para pulos de bike
    rampaVisual(-110, H + 30, -104, H + 34, 'x', 0, 1.4, '#e2c98f');
    rampaVisual(60, H + 36, 66, H + 40, 'x', 0, 1.6, '#e2c98f');
  }

  /* ---------------- marcadores ---------------- */
  let geoMarcador, texGrad;
  M.criaMarcador = (lugar) => {
    if (!geoMarcador) { geoMarcador = new THREE.CylinderGeometry(1.15, 1.15, 1.5, 28, 1, true); geoMarcador.translate(0, 0.75, 0); texGrad = texGradiente(); }
    const g = new THREE.Group(); g.position.set(lugar.x, lugar.y || 0.16, lugar.z);
    const cil = new THREE.Mesh(geoMarcador, new THREE.MeshBasicMaterial({ color: lugar.cor, map: texGrad, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    g.add(cil);
    const ic = new THREE.Sprite(new THREE.SpriteMaterial({ map: texIcone(lugar.icone, lugar.cor), transparent: true, depthWrite: false, toneMapped: false }));
    ic.scale.set(1.1, 1.1, 1); ic.position.y = 2.7; g.add(ic);
    M.cena.add(g);
    const mk = { g, ic, cil, lugar, fase: Math.random() * 6 };
    M.marcadores.push(mk); lugar.mk = mk;
    return mk;
  };
  M.removeMarcador = mk => { M.cena.remove(mk.g); M.marcadores = M.marcadores.filter(m => m !== mk); };

  /* ---------------- torcida (instâncias) ---------------- */
  function criaTorcida(f, cores) {
    const n = f.torcidaPos.length;
    const corpoG = new THREE.BoxGeometry(0.42, 0.62, 0.28); corpoG.translate(0, 0.31, 0);
    const cabG = new THREE.IcosahedronGeometry(0.13, 0); cabG.translate(0, 0.76, 0);
    const corpo = new THREE.InstancedMesh(corpoG, new THREE.MeshLambertMaterial(), n);
    const cab = new THREE.InstancedMesh(cabG, new THREE.MeshLambertMaterial(), n);
    const peles = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#5a3825'].map(c => new THREE.Color(c));
    const dummy = new THREE.Object3D();
    f.torcidaBase = [];
    f.torcidaPos.forEach((p, i) => {
      dummy.position.set(p[0], p[1], p[2]); dummy.rotation.set(0, p[3] < 0 ? 0 : Math.PI, 0); dummy.updateMatrix();
      corpo.setMatrixAt(i, dummy.matrix); cab.setMatrixAt(i, dummy.matrix);
      corpo.setColorAt(i, new THREE.Color(rng() < 0.65 ? U.pick(cores) : U.pick(['#ffffff', '#222222', '#e63946', '#3a86ff', '#ffd23f'])));
      cab.setColorAt(i, U.pick(peles));
      f.torcidaBase.push({ x: p[0], y: p[1], z: p[2], ry: p[3] < 0 ? 0 : Math.PI, fase: rng() * 6.28 });
    });
    corpo.castShadow = false; corpo.receiveShadow = true;
    M.cena.add(corpo); M.cena.add(cab);
    f.torcida = { corpo, cab, dummy };
  }
  M.coresTorcida = (f, cores) => {
    if (!f.torcida) return; const c = new THREE.Color();
    for (let i = 0; i < f.torcidaBase.length; i++) {
      c.set(rng() < 0.75 ? U.pick(cores) : U.pick(['#ffffff', '#222222']));
      f.torcida.corpo.setColorAt(i, c);
    }
    f.torcida.corpo.instanceColor.needsUpdate = true;
  };
  // empolgação 0..1: pulos da torcida (atualiza só o campo ativo)
  M.animaTorcida = (f, t, emp) => {
    if (!f || !f.torcida) return;
    const { corpo, cab, dummy } = f.torcida;
    for (let i = 0; i < f.torcidaBase.length; i++) {
      const b = f.torcidaBase[i];
      const pulo = emp > 0.05 ? Math.max(0, Math.sin(t * (6 + (i % 5)) + b.fase)) * 0.35 * emp : Math.max(0, Math.sin(t * 1.3 + b.fase)) * 0.03;
      dummy.position.set(b.x, b.y + pulo, b.z); dummy.rotation.set(0, b.ry, 0); dummy.updateMatrix();
      corpo.setMatrixAt(i, dummy.matrix); cab.setMatrixAt(i, dummy.matrix);
    }
    corpo.instanceMatrix.needsUpdate = true; cab.instanceMatrix.needsUpdate = true;
  };

  /* ---------------- nome do lugar (HUD) ---------------- */
  M.nomeLocal = (x, z) => {
    if (z > H + 5) return 'Praia do Farol';
    if (Math.abs(x) > H + 5 || z < -H - 5) return 'Arredores';
    const bx = Math.floor((x + H) / P), bz = Math.floor((z + H) / P);
    const lx = x + H - bx * P, lz = z + H - bz * P;
    const naRuaX = lx < MEIA || lx > P - MEIA, naRuaZ = lz < MEIA || lz > P - MEIA;
    if (naRuaZ && !naRuaX) return RUAS_H[Math.round((z + H) / P)];
    if (naRuaX && !naRuaZ) return RUAS_V[Math.round((x + H) / P)];
    if (naRuaX && naRuaZ) return RUAS_H[Math.round((z + H) / P)] + ' × ' + RUAS_V[Math.round((x + H) / P)];
    const t = LAYOUT[U.clamp(bz, 0, N - 1)][U.clamp(bx, 0, N - 1)];
    const esp = { campo: 'Campo da Vila', estadio: 'Estádio Municipal', arena: 'Arena Capital', praca: 'Praça da Matriz', skate: 'Praça do Skate' }[t];
    if (esp) return esp;
    if (bz <= 1) return 'Centro';
    if (bz === 2) return bx >= 4 ? 'Centro' : 'Bela Vista';
    return bx >= 4 ? 'Jardim Atlântico' : 'Vila Esperança';
  };

  /* =====================================================================
     build: monta tudo e devolve as luzes
     ===================================================================== */
  M.build = (cena, qual) => {
    M.cena = cena; rng = U.rng(2026);
    B = new Pedacos(false); BP = new Pedacos(true); BV = new Pedacos(false); BL = new Pedacos(false);
    const [tf, tfe] = texFachada();
    M._matPlacas = new THREE.MeshBasicMaterial({ map: texPlacas(), toneMapped: false });
    M._matPlacas.map.repeat.set(3, 1);

    ruas();
    // limite do mapa (invisível) e grama de fora
    M.caixa(-H - 26, -H - 30, -H - 24, H + 70, 40); M.caixa(H + 24, -H - 30, H + 26, H + 70, 40);
    M.caixa(-H - 26, -H - 26, H + 26, -H - 24, 40); M.caixa(-H - 40, H + 66, H + 40, H + 68, 40);
    M.caixa(-H - 42, H + 5, -H - 40, H + 68, 40); M.caixa(H + 40, H + 5, H + 42, H + 68, 40);
    const gramado = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshLambertMaterial({ color: '#6f9f57' }));
    gramado.rotation.x = -Math.PI / 2; gramado.position.set(0, -0.05, -200); gramado.receiveShadow = true; cena.add(gramado);
    for (const [x0, z0, x1, z1] of [[-H - 26, -H - 26, H + 26, -H - 5], [-H - 26, -H - 5, -H - 5, H + 5], [H + 5, -H - 5, H + 26, H + 5]]) {
      B.caixa((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.15, z1 - z0, '#78a95d');
      M.caixa(x0, z0, x1, z1, 0.15);
    }
    // cerquinha do limite
    for (let x = -H - 22; x <= H + 22; x += 4) B.caixa(x, 0.15, -H - 22, 0.12, 1.1, 0.12, '#d9d2c3');
    for (let z = -H - 22; z <= H + 5; z += 4) { B.caixa(-H - 22, 0.15, z, 0.12, 1.1, 0.12, '#d9d2c3'); B.caixa(H + 22, 0.15, z, 0.12, 1.1, 0.12, '#d9d2c3'); }
    for (let k = 0; k < 40; k++) { const a = rng(); arvore(U.lerp(-H - 18, H + 18, a), -H - 14 - rng() * 6, rng() < 0.3 ? 'ipeA' : 'copa', 1.2, false); }

    // lugares fixos (campo, pracinha, estádios): definidos antes para os postes desviarem deles
    const bc = M.bloco(1, 4), be = M.bloco(3, 1), ba = M.bloco(2, 0), sk = M.bloco(3, 4);
    M.lugares.push({ id: 'treino', nome: 'Treinos no Campo da Vila', icone: 'treino', cor: '#3fa34d', x: bc.cx - 4.5, z: bc.cz - 22.6 });
    M.lugares.push({ id: 'jogo-campo', nome: 'Jogo no Campo da Vila', icone: 'bola', cor: '#ffd23f', x: bc.cx, z: bc.cz, campo: 'campo' });
    M.lugares.push({ id: 'jogo-estadio', nome: 'Estádio Municipal', icone: 'bola', cor: '#ffd23f', x: be.cx, z: be.cz + 33.6, campo: 'estadio' });
    M.lugares.push({ id: 'jogo-arena', nome: 'Arena Capital', icone: 'bola', cor: '#ffd23f', x: ba.cx, z: ba.cz + 33.6, campo: 'arena' });
    M.lugares.push({ id: 'embaix', nome: 'Desafio das embaixadinhas', icone: 'embaix', cor: '#f4a261', x: sk.cx - 16, z: sk.cz });
    M.pontoEmbaix = { x: sk.cx - 16, z: sk.cz };
    const livre = (x, z) => {
      for (const l of M.lugares) if (Math.hypot(l.x - x, l.z - z) < 4.6) return false;
      for (const p of [M.spawn, M.vagaBike]) if (p && Math.hypot(p.x - x, p.z - z) < 3.2) return false;
      return true;
    };

    // quarteirões
    for (let bz = 0; bz < N; bz++) for (let bx = 0; bx < N; bx++) {
      const b = M.bloco(bx, bz); M.blocos.push(b);
      // calçada elevada (0,15 m) e miolo do lote
      B.caixa(b.cx, 0, b.cz, b.x1 - b.x0, 0.15, b.z1 - b.z0, PAL.calcada);
      M.caixa(b.x0, b.z0, b.x1, b.z1, 0.15);
      B.caixa(b.cx, 0.15, b.cz, b.lx1 - b.lx0, 0.002, b.lz1 - b.lz0, b.tipo === 'predios' ? '#bdb6a8' : PAL.lote);
      switch (b.tipo) {
        case 'casas': loteCasas(b); break;
        case 'predios': lotePredios(b); break;
        case 'campo': campoDaVila(b); break;
        case 'estadio': estadio(b, 'estadio', 'Estádio Municipal', false); break;
        case 'arena': estadio(b, 'arena', 'Arena Capital', true); break;
        case 'praca': pracaCentral(b); break;
        case 'skate': skate(b); break;
        case 'pizzaria': {
          const e = especial(b, 'S', 4, 14, 11, 5.2, '#c1121f', { txt: 'PIZZARIA DA VILA', fundo: '#fff7e6', frente: '#c1121f', toldo: '#2a9d8f' });
          M.lugares.push({ id: 'pizzaria', nome: 'Pizzaria da Vila', icone: 'pizza', cor: '#e4572e', x: e.x, z: b.z1 - 1.4 });
          loteCasas(b, { f: 'S', ini: b.lx0 + 3, fim: b.lx0 + 19 }); break;
        }
        case 'acai': {
          const e = especial(b, 'S', 8, 10, 8, 4.4, '#6a1b9a', { txt: 'AÇAÍ & PASTEL', fundo: '#ffd23f', frente: '#4a148c', toldo: '#ffd23f' });
          M.lugares.push({ id: 'acai', nome: 'Açaí & Pastel', icone: 'acai', cor: '#8e44ad', x: e.x, z: b.z1 - 1.4 });
          loteCasas(b, { f: 'S', ini: b.lx0 + 7, fim: b.lx0 + 19 }); break;
        }
        case 'loja': {
          const e = especial(b, 'E', 24, 16, 12, 6.5, '#ff7a1a', { txt: 'ESPORTE TOTAL', fundo: '#111111', frente: '#ff7a1a', toldo: '#111111' });
          M.lugares.push({ id: 'loja', nome: 'Esporte Total (loja)', icone: 'loja', cor: '#ff7a1a', x: b.x1 - 1.4, z: e.z });
          lotePredios(Object.assign({}, b, { lx1: b.lx1 - 16 })); break;
        }
        case 'casa': {
          const e = especial(b, 'N', 4, 12, 10, 6.4, '#2ec4b6', { txt: 'CASA DO CRAQUE', fundo: '#ffffff', frente: '#0b6e4f', toldo: '#ffd23f' });
          M.lugares.push({ id: 'casa', nome: 'Sua casa', icone: 'casa', cor: '#2ec4b6', x: e.x, z: b.z0 + 1.4 });
          M.spawn = { x: e.x - 2.5, z: b.z0 + 1.6, yaw: Math.PI };
          M.vagaBike = { x: e.x + 2.6, z: b.z0 + 1.2, yaw: Math.PI / 2 };
          loteCasas(b, { f: 'N', ini: b.lx0 + 3, fim: b.lx0 + 17 }); break;
        }
      }
      // postes e árvores de calçada (desviando dos marcadores)
      const temArvore = b.tipo !== 'estadio' && b.tipo !== 'arena';
      for (let s = 6; s < 70; s += 22) {
        if (livre(b.x0 + s, b.z0 + 0.5)) poste(b.x0 + s, b.z0 + 0.5, 0, -1);
        if (livre(b.x0 + s + 11, b.z1 - 0.5)) poste(b.x0 + s + 11, b.z1 - 0.5, 0, 1);
        if (temArvore && livre(b.x0 + s + 11, b.z0 + 0.9)) arvore(b.x0 + s + 11, b.z0 + 0.9, 'copa', 0.8);
        if (temArvore && livre(b.x0 + s, b.z1 - 0.9)) arvore(b.x0 + s, b.z1 - 0.9, rng() < 0.3 ? 'ipeA' : 'copa', 0.8);
      }
      for (let s = 16; s < 70; s += 26) {
        if (livre(b.x0 + 0.5, b.z0 + s)) poste(b.x0 + 0.5, b.z0 + s, -1, 0);
        if (livre(b.x1 - 0.5, b.z0 + s + 9)) poste(b.x1 - 0.5, b.z0 + s + 9, 1, 0);
      }
    }
    praia();
    cenarioDistante();

    // torcidas
    createTorcidas();

    // meshes finais
    const matBase = new THREE.MeshLambertMaterial({ vertexColors: true });
    const matPredio = new THREE.MeshLambertMaterial({ vertexColors: true, map: tf, emissiveMap: tfe, emissive: 0xffffff, emissiveIntensity: 0 });
    const matVidro = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x9fb6c8 });
    const matLuz = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x6d7f8c, toneMapped: false });
    M._matPredio = matPredio; M._matLuz = matLuz;
    for (const m of B.meshes(matBase, true)) cena.add(m);
    for (const m of BP.meshes(matPredio, true)) cena.add(m);
    for (const m of BV.meshes(matVidro, false)) cena.add(m);
    for (const m of BL.meshes(matLuz, false)) cena.add(m);

    // céu e luzes
    M.ceu = criaCeu(); cena.add(M.ceu);
    M.hemi = new THREE.HemisphereLight(0xbfe3ff, 0x6b5a45, 0.8); cena.add(M.hemi);
    const sol = M.sol = new THREE.DirectionalLight(0xffffff, 1.1);
    sol.castShadow = qual.sombras;
    sol.shadow.mapSize.set(qual.sombraTam, qual.sombraTam);
    const sc = sol.shadow.camera; sc.left = -qual.sombraArea; sc.right = qual.sombraArea; sc.top = qual.sombraArea; sc.bottom = -qual.sombraArea; sc.near = 1; sc.far = 400;
    sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.04;
    cena.add(sol); cena.add(sol.target);
    cena.fog = new THREE.Fog(0xbfe3ff, 120, 760);
    return M;
  };
  function createTorcidas() {
    criaTorcida(M.campos.campo, ['#ffd23f', '#1b7f3a']);
    criaTorcida(M.campos.estadio, ['#c8102e', '#111111']);
    criaTorcida(M.campos.arena, ['#ffffff', '#1d4ed8']);
  }

  /* ---------------- atualização por quadro ---------------- */
  M.atualiza = (dt, hora, foco, tempo) => {
    calculaCeu(hora);
    const u = M.ceu.material.uniforms;
    u.topo.value.copy(ceuEst.topo); u.horiz.value.copy(ceuEst.horiz); u.solCor.value.copy(ceuEst.sol); u.noite.value = ceuEst.noite;
    u.solDir.value.copy(ceuEst.solVisivel);
    M.cena.fog.color.copy(ceuEst.horiz);
    M.cena.fog.far = U.lerp(760, 520, ceuEst.noite);
    M.hemi.intensity = ceuEst.iHemi;
    M.hemi.color.copy(ceuEst.topo).lerp(_ca.set('#ffffff'), 0.45);
    M.sol.intensity = ceuEst.iSol; M.sol.color.copy(ceuEst.sol);
    // sombra acompanha o foco (alinhada à grade para não "tremer")
    const fx = Math.round(foco.x), fz = Math.round(foco.z);
    M.sol.target.position.set(fx, 0, fz);
    M.sol.position.set(fx + ceuEst.dir.x * 150, ceuEst.dir.y * 150, fz + ceuEst.dir.z * 150);
    // janelas e postes acendem à noite
    const luz = U.clamp((ceuEst.noite - 0.05) / 0.5, 0, 1);
    M._matPredio.emissiveIntensity = luz * 0.95;
    M._matLuz.color.setRGB(U.lerp(0.43, 1.25, luz), U.lerp(0.5, 1.15, luz), U.lerp(0.55, 0.9, luz));
    M.noite = ceuEst.noite;
    // mar e espuma
    if (M._mar) { M._mar.material.map.offset.y = (tempo * 0.012) % 1; M._mar.material.map.offset.x = Math.sin(tempo * 0.2) * 0.02; M._mar.material.color.copy(_ca.set('#ffffff')).lerp(_cb.set('#3b4a7a'), ceuEst.noite * 0.8); }
    if (M._espuma) { M._espuma.material.opacity = 0.35 + Math.sin(tempo * 1.3) * 0.2; M._espuma.position.z = H + 65.2 + Math.sin(tempo * 0.65) * 0.8; }
    // marcadores flutuam e pulsam; somem quando a câmera chega muito perto
    // (estão em escala do mundo: a 2 m da lente o ícone cobriria meia tela)
    const cam = CV.main && CV.main.camera, emJogo = CV.partida && CV.partida.ativo;
    for (const mk of M.marcadores) {
      mk.g.visible = mk.lugar.ativo !== false && !emJogo;   // dentro de campo os marcadores da cidade somem
      if (!mk.g.visible) continue;
      let k = 1;
      if (cam) k = U.smooth(U.clamp((Math.hypot(cam.position.x - mk.g.position.x, cam.position.z - mk.g.position.z) - 3) / 7, 0, 1));
      mk.ic.position.y = 2.7 + Math.sin(tempo * 2.2 + mk.fase) * 0.15;
      mk.ic.material.opacity = k; mk.ic.visible = k > 0.02;
      mk.cil.material.opacity = (0.55 + Math.sin(tempo * 3 + mk.fase) * 0.2) * k;
    }
  };
  M.estadoCeu = () => ceuEst;
})();
