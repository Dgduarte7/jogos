/* =====================================================================
   CRAQUE DA VILA — partida.js
   Futebol: bola com física (quique, trave, rede e efeito), partidas em
   "lances" (jogada, falta e pênalti) contra zagueiros e goleiro, com
   companheiro para tabelar e juiz; minutos simulados entre os lances;
   treinos (finalização e circuito de cones) e desafio de embaixadinhas.
   O ataque é sempre para +X (gol em cx + 29).
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U, I = CV.input;
  const P = CV.partida = { ativo: false, modo: null, tempo: 0 };
  const G = 9.81, RB = 0.11, GX = 29, GZ = 3, GH = 2.2;
  const _a = new THREE.Vector3(), _q = new THREE.Quaternion();
  const NOMES_TIME = ['Tiquinho', 'Bolacha', 'Zé Mário', 'Juninho', 'Pitoco', 'Careca', 'Dudu', 'Baixinho', 'Marcão', 'Felipinho'];
  const DICAS = {
    jogo: '<b>WASD</b> mover · <b>Shift</b> correr · segure <b>Espaço</b>: chutar (<b>A</b>/<b>D</b> junto escolhe o canto) · <b>E</b> passe/tabela · <b>Q</b> drible',
    cobranca: '<b>WASD</b> ou mouse: mirar · segure <b>Espaço</b> para a força · solte para bater',
    embaix: '<b>Espaço</b> pé · <b>E</b> coxa · <b>Q</b> cabeça · toque quando a bola chegar no anel',
  };

  /* =====================================================================
     BOLA
     ===================================================================== */
  function texBola() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#f4f4ef'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#17191e';
    const pent = (x, y, r, sy) => { g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * sy); } g.closePath(); g.fill(); };
    for (let i = 0; i <= 4; i++) { pent(i * 64 + 32, 22, 12, 0.7); pent(i * 64, 64, 14, 1); pent(i * 64 + 32, 106, 12, 0.7); }
    g.strokeStyle = 'rgba(20,20,25,.25)'; g.lineWidth = 2;
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 128); g.stroke(); }
    return new THREE.CanvasTexture(c);
  }

  // um passo de voo ou rolagem (h ≤ 1/120 s); chao = altura do gramado
  function passoBola(p, v, w, h, chao, ev) {
    const rolando = p.y <= chao + RB + 0.004 && Math.abs(v.y) < 0.7;
    if (rolando) {
      p.y = chao + RB; v.y = 0;
      const hs = Math.hypot(v.x, v.z);
      if (hs > 0) { const nv = Math.max(0, hs - (1.3 + hs * 0.16) * h); v.x *= nv / hs; v.z *= nv / hs; }
      w.multiplyScalar(Math.exp(-4 * h));
    } else {
      v.y -= G * h;
      _a.crossVectors(w, v).multiplyScalar(0.012 * h); v.add(_a);                  // efeito (Magnus)
      const s = v.length(); v.multiplyScalar(Math.max(0, 1 - 0.0042 * s * h));      // arrasto do ar
      w.multiplyScalar(Math.exp(-0.35 * h));
    }
    p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    if (p.y < chao + RB) {
      p.y = chao + RB;
      if (v.y < -1.0) { v.y = -v.y * 0.56; v.x *= 0.86; v.z *= 0.86; if (ev) ev.quique = Math.max(ev.quique || 0, v.y); }
      else v.y = 0;
    }
  }

  // traves, travessão e rede dos dois gols
  function golBola(p, v, f, ev) {
    const top = f.y + GH, m = RB + 0.07;
    for (const s of [-1, 1]) {
      const gx = f.cx + s * GX;
      if (Math.abs(p.x - gx) > 2.2) continue;
      for (const zz of [-GZ, GZ]) {
        const dx = p.x - gx, dz = p.z - (f.cz + zz), d = Math.hypot(dx, dz);
        if (d < m && d > 1e-6 && p.y < top + 0.07) {
          const nx = dx / d, nz = dz / d, vn = v.x * nx + v.z * nz;
          if (vn < 0) { v.x -= 1.7 * vn * nx; v.z -= 1.7 * vn * nz; ev.trave = Math.max(ev.trave || 0, -vn); }
          p.x = gx + nx * m; p.z = f.cz + zz + nz * m;
        }
      }
      if (Math.abs(p.z - f.cz) < GZ) {
        const dx = p.x - gx, dy = p.y - top, d = Math.hypot(dx, dy);
        if (d < m && d > 1e-6) {
          const nx = dx / d, ny = dy / d, vn = v.x * nx + v.y * ny;
          if (vn < 0) { v.x -= 1.7 * vn * nx; v.y -= 1.7 * vn * ny; ev.trave = Math.max(ev.trave || 0, -vn); }
          p.x = gx + nx * m; p.y = top + ny * m;
        }
      }
      const dentro = (p.x - gx) * s;
      if (dentro > 0 && dentro < 1.8 && Math.abs(p.z - f.cz) < GZ && p.y < top) {
        if (dentro > RB && !ev.gol) ev.gol = s;
        if (dentro > 1.45) { p.x = gx + s * 1.45; v.x = -v.x * 0.12; v.z *= 0.5; v.y *= 0.5; ev.rede = true; }
        if (Math.abs(p.z - f.cz) > GZ - RB - 0.02) { v.z *= -0.25; p.z = f.cz + Math.sign(p.z - f.cz) * (GZ - RB - 0.02); ev.rede = true; }
        if (p.y > top - RB && v.y > 0) { v.y *= -0.2; ev.rede = true; }
      }
    }
  }

  class Bola {
    constructor(cena) {
      this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RB, 16, 12), new THREE.MeshLambertMaterial({ map: texBola() }));
      this.mesh.castShadow = true; this.mesh.visible = false; cena.add(this.mesh);
      this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.w = new THREE.Vector3();
      this.dono = null; this.ultimo = null;
    }
    coloca(x, y, z) { this.p.set(x, y, z); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.dono = null; this.mesh.position.copy(this.p); }
    atualiza(dt, f) {
      const ev = {};
      if (!this.dono && f) {
        const n = Math.max(1, Math.ceil(dt * 120));
        for (let i = 0; i < n; i++) { passoBola(this.p, this.v, this.w, dt / n, f.y, ev); golBola(this.p, this.v, f, ev); }
      }
      const hs = Math.hypot(this.v.x, this.v.z);
      if (hs > 0.02) { _a.set(this.v.z, 0, -this.v.x).normalize(); _q.setFromAxisAngle(_a, hs * dt / RB); this.mesh.quaternion.premultiply(_q); }
      this.mesh.position.copy(this.p);
      return ev;
    }
  }

  // velocidade inicial para a bola passar pelo alvo, com rapidez s e efeito w
  // (chute inicial balístico + 4 correções simulando o voo de verdade)
  const _sp = new THREE.Vector3(), _sv = new THREE.Vector3(), _sw = new THREE.Vector3();
  function mira(de, alvo, s, w) {
    const dx = alvo.x - de.x, dz = alvo.z - de.z, d = Math.hypot(dx, dz) || 0.01, ux = dx / d, uz = dz / d;
    const t0 = d / s;
    const v = new THREE.Vector3(dx / t0, (alvo.y - de.y + 0.5 * G * t0 * t0) / t0, dz / t0);
    for (let it = 0; it < 4; it++) {
      _sp.copy(de); _sv.copy(v); _sw.copy(w);
      let t = 0;
      while (t < 3) {
        passoBola(_sp, _sv, _sw, 1 / 120, -50, null); t += 1 / 120;
        if ((_sp.x - de.x) * ux + (_sp.z - de.z) * uz >= d) break;
      }
      v.x += (alvo.x - _sp.x) / t; v.y += (alvo.y - _sp.y) / t; v.z += (alvo.z - _sp.z) / t;
    }
    return v;
  }

  /* =====================================================================
     ATLETAS
     ===================================================================== */
  class Atleta {
    constructor(h, papel) {
      this.h = h; this.papel = papel; this.x = 0; this.z = 0; this.y = 0; this.vx = 0; this.vz = 0; this.yaw = 0; this.ativo = true;
      this.reseta();
    }
    reseta() {
      this.atordoado = 0; this.cd = 0.8; this.cdPosse = 0; this.cdDrible = 0; this.drible = 0; this.pulo = 0; this.tBola = 0; this.blq = -1; this.armado = null;
      this.leu = false; this.feito = false; this.vaiPegar = false; this.mergulho = null; this.y = 0;
    }
    coloca(x, z, yaw) {
      this.x = x; this.z = z; this.vx = this.vz = 0; this.yaw = yaw; this.reseta();
      this.h.acao = null; this.h.root.visible = true; this.ativo = true;
    }
    some() { this.ativo = false; this.h.root.visible = false; }
    get vel() { return Math.hypot(this.vx, this.vz); }
    // corre até (tx,tz) com chegada suave
    vai(dt, tx, tz, vmax, acel = 9) {
      const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
      const vel = d > 0.05 ? Math.min(vmax, d * 2.4) : 0;
      this.vx = U.damp(this.vx, d > 0.05 ? dx / d * vel : 0, acel, dt);
      this.vz = U.damp(this.vz, d > 0.05 ? dz / d * vel : 0, acel, dt);
      this.x += this.vx * dt; this.z += this.vz * dt;
      if (this.vel > 0.5) this.yaw = U.dampAng(this.yaw, Math.atan2(this.vx, this.vz), 10, dt);
    }
    olha(dt, x, z, k = 8) { this.yaw = U.dampAng(this.yaw, Math.atan2(x - this.x, z - this.z), k, dt); }
    pose(dt, f, extra) {
      this.h.anima(dt, this.vel, true, extra);
      this.h.root.position.set(this.x, f.y + this.y, this.z); this.h.root.rotation.set(0, this.yaw, 0);
    }
  }

  /* =====================================================================
     ESTADO
     ===================================================================== */
  let f = null, bola = null, eu = null, comp = null, gk = null, juiz = null, D = [], elenco = [];
  let cfg = null, L = null, fase = '', tFase = 0, modoCam = 'jogo', camYaw = Math.PI / 2, snapCam = true, carga = -1, emp = 0;
  let stats = null, T = null, E = null, idChute = 0, avisou = false;
  const camPos = new THREE.Vector3(), camAlvo = new THREE.Vector3();
  let mira3d = null, alvos = [], cones = [];
  P.folego = 1; P.dirInput = null; P.miraZ = 0; P.miraY = 1;

  const PELES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5a3825'];
  const CABELOS = ['#17110d', '#3b2416', '#6b4423', '#c9a15b', '#0c0c0c'];
  const visualAleatorio = () => ({ pele: U.pick(PELES), cabelo: U.pick(CABELOS), tipoCabelo: U.randi(0, 2) });
  function kit(t, numero, goleiro) {
    const c = t.cores;
    return Object.assign(visualAleatorio(), goleiro
      ? { camisa: c.goleiro || '#2b2d42', detalhe: '#111111', calcao: '#111111', meiao: c.goleiro || '#2b2d42', luva: '#f4f4f4', goleiro: true, numero: 1, numCor: '#ffffff' }
      : { camisa: c.camisa, detalhe: c.detalhe, calcao: c.calcao, meiao: c.meiao, numero, numCor: c.numCor || c.detalhe });
  }
  function novoAtleta(visual, papel) {
    const a = new Atleta(new CV.Humano(visual), papel);
    CV.main.cena.add(a.h.root); elenco.push(a); return a;
  }
  function limpaElenco() {
    for (const a of elenco) {
      CV.main.cena.remove(a.h.root);
      a.h.root.traverse(o => { if (o.material && o.material.map instanceof THREE.CanvasTexture) { o.material.map.dispose(); o.material.dispose(); } });
    }
    elenco = []; D = []; comp = gk = juiz = null;
  }
  const todos = () => [eu, comp, gk, ...D].filter(a => a && a.ativo && !(a === gk && a.mergulho));
  const novaStats = () => ({ gols: 0, chutes: 0, noAlvo: 0, dribles: 0, passes: 0, perdas: 0 });
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  /* ---------------- entrar e sair do modo ---------------- */
  function entra(campoId, modo) {
    const J = CV.jogador;
    J.desmontaAgora();
    P.volta = { x: J.x, z: J.z, yaw: J.yaw };
    f = campoId ? CV.mundo.campos[campoId] : null; P.f = f;
    P.ativo = true; P.modo = modo; avisou = false;
    J.visivel = false; J.bloqueado = true; J.humano.acao = null;
    if (!bola) bola = new Bola(CV.main.cena);
    bola.mesh.visible = true; bola.dono = null;
    eu = new Atleta(J.humano, 'eu');
    CV.cam.modo = 'externo'; CV.cam.ext = camera; snapCam = true;
    CV.ui.prompt(null); carga = -1; emp = 0; P.folego = 1; L = null; T = null; E = null;
  }
  P.sair = () => {
    if (!P.ativo) return;
    const J = CV.jogador;
    limpaElenco(); mostraAlvos(false); mostraCones(false);
    if (bola) bola.mesh.visible = false;
    if (mira3d) mira3d.visible = false;
    CV.ui.placar(null); CV.ui.carga(null); CV.ui.dicas(null); CV.ui.treino(null); CV.ui.embaix(null); CV.ui.rotulos(null);
    CV.audio.torcida(0);
    J.coloca(P.volta.x, P.volta.z, P.volta.yaw); J.visivel = true; J.bloqueado = false; J.humano.acao = null;
    CV.cam.modo = 'livre'; CV.cam.ext = null; CV.cam.atras();
    P.ativo = false; P.modo = null; f = null; P.f = null; L = null; T = null; E = null; cfg = null;
  };
  // pausa → "abandonar": partida vai direto ao fim (minutos simulados); treino e embaixadinhas terminam já
  P.abandonar = () => {
    if (!P.ativo) return;
    if (P.modo === 'jogo') { if (fase !== 'fim' && fase !== 'resultado') { P.iLance = P.minutos.length; L = L || { fim: 'tempo' }; L.fim = L.fim || 'tempo'; proximoPasso(); } }
    else if (P.modo === 'treino') { if (fase !== 'fim') fimTreino(); }
    else if (P.modo === 'embaix') { if (E && !E.fim) fimEmbaix(); }
  };

  /* =====================================================================
     CÂMERA (modo externo da CV.cam)
     ===================================================================== */
  function camera(dt, c3) {
    let px, py, pz, ax, ay, az, fov = 58;
    if (modoCam === 'alto') {
      const a = P.tempo * 0.12;
      px = f.cx + Math.cos(a) * 34; pz = f.cz + Math.sin(a) * 30; py = f.y + 17; ax = f.cx; ay = f.y; az = f.cz; fov = 50;
    } else if (modoCam === 'cobranca') {
      const c = L.cob, dx = Math.sin(c.ang), dz = Math.cos(c.ang);
      px = c.bx - dx * 4.6; pz = c.bz - dz * 4.6; py = f.y + 1.9; fov = 50;
      if (c.fase === 'chutou') { ax = bola.p.x; ay = bola.p.y; az = bola.p.z; }
      else { ax = f.cx + GX; ay = f.y + 1.1; az = U.lerp(c.bz, f.cz, 0.85); }
    } else if (modoCam === 'comemora') {
      const a = P.tempo * 0.5;
      px = eu.x + Math.cos(a) * 4.4; pz = eu.z + Math.sin(a) * 4.4; py = f.y + 1.9; ax = eu.x; ay = f.y + 1.1; az = eu.z; fov = 50;
    } else if (modoCam === 'embaix') {
      const fx = Math.sin(eu.yaw), fz = Math.cos(eu.yaw);
      px = eu.x + fx * 3.6 + fz * 0.9; pz = eu.z + fz * 3.6 - fx * 0.9; py = E.chao + 1.35; ax = eu.x; ay = E.chao + 1.0; az = eu.z; fov = 55;
    } else { // jogo: atrás do jogador, virado para o gol
      const gx = f.cx + GX;
      let ang = Math.atan2(gx - eu.x, f.cz - eu.z);
      ang = Math.PI / 2 + U.clamp(U.angDiff(Math.PI / 2, ang), -0.6, 0.6);
      camYaw = U.dampAng(camYaw, ang, 2.2, dt);
      const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
      const mx = U.lerp(eu.x, bola.p.x, 0.25), mz = U.lerp(eu.z, bola.p.z, 0.25);
      px = mx - fx * 7.2; pz = mz - fz * 7.2; py = f.y + 4.1; ax = mx + fx * 4.5; ay = f.y + 0.7; az = mz + fz * 4.5;
    }
    if (snapCam) { camPos.set(px, py, pz); camAlvo.set(ax, ay, az); snapCam = false; }
    else {
      const k = 1 - Math.exp(-5 * dt), k2 = 1 - Math.exp(-7 * dt);
      camPos.x += (px - camPos.x) * k; camPos.y += (py - camPos.y) * k; camPos.z += (pz - camPos.z) * k;
      camAlvo.x += (ax - camAlvo.x) * k2; camAlvo.y += (ay - camAlvo.y) * k2; camAlvo.z += (az - camAlvo.z) * k2;
    }
    c3.position.copy(camPos); c3.lookAt(camAlvo);
    if (Math.abs(c3.fov - fov) > 0.05) { c3.fov = U.damp(c3.fov, fov, 4, dt); c3.updateProjectionMatrix(); }
  }

  /* =====================================================================
     CONTROLE DO JOGADOR (jogada e treino)
     ===================================================================== */
  function controleEu(dt) {
    const ax = I.eixo();
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = -Math.cos(camYaw), rz = Math.sin(camYaw);
    const dx = fx * ax.y + rx * ax.x, dz = fz * ax.y + rz * ax.x, mag = Math.min(1, Math.hypot(dx, dz));
    const atr = CV.carreira.atr(), en = CV.carreira.fatorEnergia();
    const comBola = bola.dono === eu;
    const sprint = I.correr() && mag > 0.1 && P.folego > 0.03;
    P.folego = sprint ? Math.max(0, P.folego - dt * (0.2 - atr.folego * 0.0015)) : Math.min(1, P.folego + dt * (0.1 + atr.folego * 0.002));
    let vmax = mag * (sprint ? 5.3 + atr.velocidade * 0.028 : 3.3) * en;
    if (comBola) vmax *= sprint ? 0.9 : 0.96;
    if (carga >= 0) vmax *= 0.55;
    eu.cdPosse -= dt; eu.cdDrible -= dt; eu.drible -= dt;
    eu.vx = U.damp(eu.vx, mag > 0.05 ? dx / mag * vmax : 0, 9, dt);
    eu.vz = U.damp(eu.vz, mag > 0.05 ? dz / mag * vmax : 0, 9, dt);
    eu.x = U.clamp(eu.x + eu.vx * dt, f.cx - 30, f.cx + 30.5); eu.z = U.clamp(eu.z + eu.vz * dt, f.cz - 19.5, f.cz + 19.5);
    if (mag > 0.05) eu.yaw = U.dampAng(eu.yaw, Math.atan2(dx, dz), 12, dt);
    P.dirInput = mag > 0.05 ? { x: dx / mag, z: dz / mag } : null;
    P.sprint = sprint;

    // bola no pé: toquinhos à frente (mais longe quando corre)
    if (comBola) {
      const sp = eu.vel;
      P.toque = (P.toque || 0) + dt * (2 + sp * 0.9);
      const d = 0.42 + Math.max(0, Math.sin(P.toque)) * (sprint ? 0.55 : 0.18) + sp * 0.03;
      bola.p.set(eu.x + Math.sin(eu.yaw) * d, f.y + RB, eu.z + Math.cos(eu.yaw) * d);
      bola.v.set(eu.vx, 0, eu.vz);
      const n = Math.floor(P.toque / Math.PI);
      if (n !== P.toqueN) { P.toqueN = n; if (sp > 1) CV.audio.tocar('toque', 0.3); }
    } else if (!bola.dono && eu.cdPosse <= 0) {
      const dh = Math.hypot(bola.p.x - eu.x, bola.p.z - eu.z), rel = Math.hypot(bola.v.x - eu.vx, bola.v.z - eu.vz);
      if (dh < 0.75 && bola.p.y < f.y + 0.9 && rel < 11) {
        bola.dono = eu; bola.ultimo = eu; P.passeAlvo = null; CV.audio.tocar('toque', 0.5);
      }
    }

    // cabeceio: bola alta chegando perto
    const alta = !bola.dono && bola.p.y > f.y + 1.2 && bola.p.y < f.y + 2.6 && Math.hypot(bola.p.x - eu.x, bola.p.z - eu.z) < 1.35;
    if (alta && (I.hit('Space') || I.hit('LMB'))) { cabecear(); return; }

    // chute: segura para carregar, solta para bater
    if ((I.hit('Space') || I.hit('LMB')) && carga < 0) carga = 0;
    if (carga >= 0) {
      carga = Math.min(1.15, carga + dt / 0.85); CV.ui.carga(Math.min(1, carga));
      if (!I.down('Space') && !I.down('LMB')) chutar(Math.min(1, carga));
    }
    if (I.hit('KeyE') && comBola && comp && comp.ativo) passar(eu, comp, false);
    if (I.hit('KeyQ')) driblar();
  }

  function chutar(p) {
    carga = -1; CV.ui.carga(null);
    eu.h.faz('chute', 0.42);
    const perto = bola.dono === eu || (!bola.dono && Math.hypot(bola.p.x - eu.x, bola.p.z - eu.z) < 1.15 && bola.p.y < f.y + 1.0);
    if (!perto) { CV.audio.tocar('swoosh', 0.4); return; }
    const atr = CV.carreira.atr(), gx = f.cx + GX;
    let dx = Math.sin(eu.yaw), dz = Math.cos(eu.yaw);
    if (P.dirInput) { dx = P.dirInput.x; dz = P.dirInput.z; }
    let ax, tz;
    if (dx > 0.2) {
      // de frente para o gol, A/D na hora do chute ESCOLHEM O CANTO (no teclado só existem 0°/45°/90°:
      // usar a direção no mundo mandaria toda diagonal 15 m para fora). Sem lado: chuta para onde está virado.
      ax = gx;
      const lado = Math.abs(dz) > 0.3 ? Math.sign(dz) : 0;
      if (lado) tz = f.cz + lado * (GZ - 0.55);
      else { tz = bola.p.z + dz * (gx - bola.p.x) / dx; tz = U.lerp(tz, U.clamp(tz, f.cz - 1.8, f.cz + 1.8), 0.35 + atr.chute * 0.004); }
    } else { ax = bola.p.x + dx * 20; tz = bola.p.z + dz * 20; }
    const erro = (1.05 - atr.chute / 110) * (0.6 + p * 0.9) * CV.carreira.fatorChuteira();
    tz += (Math.random() * 2 - 1) * erro * 1.4;
    const ty = Math.max(f.y + RB, f.y + 0.25 + p * 1.75 + (Math.random() * 2 - 1) * erro * 0.5 + (p > 0.92 ? (p - 0.92) * 9 : 0));
    const vel = 13 + p * 15 + atr.chute * 0.05;
    const spin = new THREE.Vector3(0, (Math.random() * 2 - 1) * 5 + U.clamp((tz - bola.p.z) * 0.25, -4, 4), 0);
    bola.v.copy(mira(bola.p, { x: ax, y: ty, z: tz }, vel, spin)); bola.w.copy(spin);
    bola.dono = null; bola.ultimo = eu; eu.cdPosse = 0.45; idChute++;
    CV.audio.tocar('chute', 0.6 + p * 0.4); CV.cam.treme(0.08 + p * 0.1);
    if (stats) stats.chutes++;
  }
  function cabecear() {
    const atr = CV.carreira.atr(), gx = f.cx + GX;
    eu.h.faz('cabeceio', 0.4);
    let tz = f.cz + U.rand(-2.6, 2.6);
    if (P.dirInput && P.dirInput.x > 0.2) tz = bola.p.z + P.dirInput.z * (gx - bola.p.x) / P.dirInput.x;
    tz += (Math.random() * 2 - 1) * (1.2 - atr.chute * 0.008);
    const ty = f.y + U.rand(0.3, 1.9);
    bola.v.copy(mira(bola.p, { x: gx, y: ty, z: tz }, 12 + atr.chute * 0.06, new THREE.Vector3()));
    bola.w.set(0, 0, 0); bola.dono = null; bola.ultimo = eu; eu.cdPosse = 0.4; idChute++;
    CV.audio.tocar('toque', 0.9); if (stats) stats.chutes++;
  }
  function passar(de, para, alto) {
    const d0 = dist2(de, para), t = U.clamp(d0 / 13, 0.35, 1.4);
    const lx = U.clamp(para.x + para.vx * t * 0.8, f.cx - 28, f.cx + GX - 2), lz = U.clamp(para.z + para.vz * t * 0.8, f.cz - 18, f.cz + 18);
    if (alto) bola.v.copy(mira(bola.p, { x: lx, y: f.y + 1.75, z: lz }, 13, new THREE.Vector3()));
    else { const d = Math.hypot(lx - bola.p.x, lz - bola.p.z) || 1, v = U.clamp(4 + d * 0.85, 7, 20); bola.v.set((lx - bola.p.x) / d * v, 0.6, (lz - bola.p.z) / d * v); }
    bola.w.set(0, 0, 0); bola.dono = null; bola.ultimo = de; de.cdPosse = 0.5; P.passeAlvo = para; idChute++;
    de.h.faz('passe', 0.35); CV.audio.tocar('chute', 0.35);
  }
  function driblar() {
    if (eu.cdDrible > 0 || bola.dono !== eu) return;
    eu.cdDrible = 0.75;
    const fx = Math.sin(eu.yaw), fz = Math.cos(eu.yaw), lx = Math.cos(eu.yaw), lz = -Math.sin(eu.yaw);
    const ax = I.eixo();
    let lado = Math.abs(ax.x) > 0.3 ? (ax.x > 0 ? -1 : 1) : 0;
    let perto = null, dp = 99;
    for (const d of D) if (d.ativo && d.atordoado <= 0) { const dd = dist2(d, eu); if (dd < dp) { dp = dd; perto = d; } }
    if (!lado) lado = perto ? (((perto.x - eu.x) * lx + (perto.z - eu.z) * lz) > 0 ? -1 : 1) : 1;
    eu.vx += lx * lado * 4.8; eu.vz += lz * lado * 4.8; eu.drible = 0.4;
    eu.h.faz('drible', 0.4, { lado }); CV.audio.tocar('swoosh', 0.5);
    for (const d of D) {
      if (!d.ativo || d.atordoado > 0 || d.papel === 'barreira') continue;
      const rx = d.x - eu.x, rz = d.z - eu.z, frente = rx * fx + rz * fz;
      if (Math.hypot(rx, rz) < 2.6 && frente > -0.3) {
        const atr = CV.carreira.atr();
        if (Math.random() < U.clamp(0.42 + atr.drible * 0.0075 - cfg.nivel * 0.06, 0.15, 0.92)) {
          d.atordoado = 1.2; d.h.faz('tropeco', 0.9); if (stats) stats.dribles++;
          CV.audio.tocar('ole', 0.8); emp = Math.max(emp, 0.5); CV.carreira.xp('drible', 0.15);
        } else d.cd = 0; // leu o drible: bote na hora
      }
    }
  }

  /* =====================================================================
     IA: companheiro, zagueiros, goleiro, juiz
     ===================================================================== */
  function iaCompanheiro(dt) {
    if (!comp || !comp.ativo) return;
    const gx = f.cx + GX;
    comp.cdPosse -= dt;
    if (bola.dono === comp) {
      comp.tBola += dt;
      comp.vai(dt, Math.min(comp.x + 3, gx - 6), comp.z + (f.cz - comp.z) * 0.1, 4.2);
      bola.p.set(comp.x + Math.sin(comp.yaw) * 0.5, f.y + RB, comp.z + Math.cos(comp.yaw) * 0.5); bola.v.set(comp.vx, 0, comp.vz);
      let pressa = false;
      for (const d of D) if (d.ativo && d.atordoado <= 0 && dist2(d, comp) < 1.7) pressa = true;
      if (comp.tBola > 0.3 && (I.hit('KeyE') || comp.tBola > 1.8 || pressa)) {
        const naArea = eu.x > gx - 10 && Math.abs(eu.z - f.cz) < 9;
        passar(comp, eu, naArea && Math.random() < 0.6);
      }
    } else if (!bola.dono && P.passeAlvo === comp) {
      comp.vai(dt, bola.p.x + bola.v.x * 0.3, bola.p.z + bola.v.z * 0.3, 6);
      if (Math.hypot(bola.p.x - comp.x, bola.p.z - comp.z) < 0.8 && bola.p.y < f.y + 1) {
        if (bola.ultimo === eu && stats) stats.passes++;   // passe certo seu
        bola.dono = comp; bola.ultimo = comp; comp.tBola = 0; P.passeAlvo = null; CV.audio.tocar('toque', 0.4); }
    } else {
      const tx = U.clamp(eu.x + 5, f.cx - 20, gx - 7), tz = f.cz + comp.lado * (6 + Math.sin(L.t * 0.7) * 2);
      comp.vai(dt, tx, tz, 5.2);
      if (comp.vel < 0.4) comp.olha(dt, bola.p.x, bola.p.z);
    }
  }

  // o zagueiro ARMA o bote (animação + som) e o resultado sai um instante depois:
  // é a janela para o jogador ver o carrinho chegando e driblar com Q
  function bote(d, alvo) {
    d.cd = 1.5 - cfg.nivel * 0.1; d.h.faz('bote', 0.55); CV.audio.tocar('bote', 0.5);
    d.armado = { t: 0.3 - cfg.nivel * 0.03, alvo };   // 0,27 s na várzea → 0,18 s na final (reação humana ≈ 0,25 s)
  }
  function resolveBote(d) {
    const alvo = d.armado.alvo; d.armado = null;
    if (bola.dono !== alvo || dist2(d, alvo) > 2.1) { d.atordoado = 0.5; d.vx *= 0.3; d.vz *= 0.3; return; }   // escapou
    let chance = 0.35;
    if (alvo === eu) {
      const atr = CV.carreira.atr();
      chance = 0.34 + cfg.nivel * 0.07 - atr.drible * 0.0045 + (P.sprint ? 0.1 : 0) - (eu.drible > 0 ? 0.35 : 0);
    }
    if (Math.random() < U.clamp(chance, 0.06, 0.85)) roubou(d);
    else { d.atordoado = 0.6; d.vx *= 0.3; d.vz *= 0.3; }
  }
  function roubou(d) {
    bola.dono = null; bola.ultimo = d; bola.v.set(-U.rand(5, 9), 0.5, U.rand(-4, 4)); bola.w.set(0, 0, 0);
    fimLance('perdeu');
  }

  function iaDefensores(dt) {
    const gx = f.cx + GX, vD = (4.6 + cfg.nivel * 0.35) * (cfg.final ? 1.06 : 1), dono = bola.dono;
    for (const d of D) {
      if (!d.ativo) continue;
      d.cd -= dt;
      if (d.papel === 'barreira') {
        d.olha(dt, bola.p.x, bola.p.z);
        if (d.pulo > 0) { d.pulo -= dt; d.y = Math.sin(U.clamp(1 - d.pulo / 0.55, 0, 1) * Math.PI) * 0.42; } else d.y = 0;
        continue;
      }
      if (d.atordoado > 0) { d.armado = null; d.atordoado -= dt; d.vx *= 0.92; d.vz *= 0.92; d.x += d.vx * dt; d.z += d.vz * dt; continue; }
      if (d.armado) { d.armado.t -= dt; if (d.armado.t <= 0) { resolveBote(d); if (L.fim) return; } }
      if (d.papel === 'espera') { d.vai(dt, d.x, d.z, 0); d.olha(dt, bola.p.x, bola.p.z); continue; }
      let tx, tz, v = vD;
      const pressiona = d.papel === 'marca' || (d.papel === 'cobre' && (dist2(bola.p, d) < 7 || (D[0] && D[0].atordoado > 0)));
      if (pressiona) {
        if (dono && dono !== gk) {
          const ux = gx - dono.x, uz = f.cz - dono.z, l = Math.hypot(ux, uz) || 1;
          tx = dono.x + ux / l * 1.1; tz = dono.z + uz / l * 1.1;
          if (dist2(dono, d) < 1.5 && d.cd <= 0) { bote(d, dono); if (L.fim) return; }
        } else { tx = bola.p.x; tz = bola.p.z; v *= 1.05; }
      } else if (d.papel === 'cobre') {
        tx = Math.max(U.lerp(gx, bola.p.x, 0.55), gx - 16); tz = U.lerp(f.cz, bola.p.z, 0.55);
      } else { // marca o companheiro
        tx = comp.x + 1.6; tz = comp.z + (f.cz - comp.z) * 0.15;
        if (dono === comp && dist2(comp, d) < 1.5 && d.cd <= 0) { bote(d, comp); if (L.fim) return; }
      }
      d.vai(dt, tx, tz, v);
      if (d.vel < 0.5) d.olha(dt, bola.p.x, bola.p.z);
      // bola solta perto: rápida = tenta interceptar (uma vez por chute); lenta = domina
      if (!bola.dono && Math.hypot(bola.p.x - d.x, bola.p.z - d.z) < 0.75 && bola.p.y < f.y + 1) {
        const rapida = bola.v.length() > 6;
        if (!rapida) { roubou(d); return; }
        if (d.blq !== idChute) { d.blq = idChute; if (Math.random() < 0.3 + cfg.nivel * 0.08) { roubou(d); return; } }
      }
    }
  }

  // chute batendo no corpo de zagueiro (barreira bloqueia sempre; os outros às vezes)
  function colisaoCorpos() {
    if (bola.dono || bola.v.length() < 5) return;
    for (const d of D) {
      if (!d.ativo || d === bola.ultimo) continue;
      const dx = bola.p.x - d.x, dz = bola.p.z - d.z, dist = Math.hypot(dx, dz);
      if (dist < 0.36 && bola.p.y < f.y + 1.85 + d.y && bola.p.y > f.y + d.y - 0.05) {
        if (d.blq === idChute && d.papel !== 'barreira') continue;
        d.blq = idChute;
        if (d.papel === 'barreira' || Math.random() < 0.5) {
          const nx = dx / (dist || 1), nz = dz / (dist || 1), vn = bola.v.x * nx + bola.v.z * nz;
          if (vn < 0) { bola.v.x -= 1.6 * vn * nx; bola.v.z -= 1.6 * vn * nz; }
          bola.v.multiplyScalar(0.45); bola.w.set(0, 0, 0); bola.ultimo = d;
          CV.audio.tocar('defesa', 0.5);
          if (L && !L.fim) { L.bloqueio = true; L.espalmou = true; L.tReb = 1.2; }
        }
      }
    }
  }

  function iaGoleiro(dt) {
    if (!gk || !gk.ativo) return;
    const gx = f.cx + GX, nv = cfg ? cfg.nivel : 1, b = bola;
    if (gk.mergulho) {
      const m = gk.mergulho; m.t += dt;
      gk.z = U.lerp(m.z0, m.zPe, U.smooth(U.clamp(m.t / 0.34, 0, 1)));
      gk.y = Math.sin(U.clamp(m.t / 0.55, 0, 1) * Math.PI) * m.salto;
      if (m.t > 1.9) { gk.mergulho = null; gk.y = 0; }
    } else if (b.dono === gk) {
      b.p.set(gk.x + Math.sin(gk.yaw) * 0.32, f.y + 1.05, gk.z + Math.cos(gk.yaw) * 0.32); b.v.set(0, 0, 0);
      return;
    }
    // lê o chute que vem
    if (!b.dono && !gk.leu && b.v.x > 5 && b.ultimo === eu && b.p.x < gk.x) {
      const t = (gk.x - b.p.x) / b.v.x;
      if (t > 0 && t < 2.2) {
        const zc = b.p.z + b.v.z * t, yc = b.p.y + b.v.y * t - 0.5 * G * t * t;
        if (Math.abs(zc - f.cz) < GZ + 1.5 && yc < f.y + GH + 1) {
          gk.leu = true;
          const vel = b.v.length(), reacao = Math.max(0.05, U.rand(0.13, 0.25) - nv * 0.02);
          let pega;
          if (L && L.tipo === 'penalti') {
            gk.alvoZ = f.cz + gk.escolha * 2.0; gk.tReage = 0.06;
            pega = Math.abs(zc - gk.alvoZ) < 1.15 && yc < f.y + 1.95 && Math.random() < 0.85 - Math.max(0, vel - 21) * 0.04;
          } else {
            const dz = Math.abs(zc - gk.z), alcance = 2.35 + nv * 0.13;
            const ok = dz <= alcance && dz <= 0.8 + Math.max(0, t - reacao) * 6.5 && yc < f.y + 2.45;
            let ch = ok ? 0.97 - dz / alcance * 0.5 - Math.max(0, vel - 16) * 0.024 + nv * 0.05 - (yc > f.y + 1.6 && dz > 1.2 ? 0.12 : 0) : 0;
            if (Math.abs(zc - f.cz) > GZ + 0.05 || yc > f.y + GH + 0.05) ch = 0; // vai pra fora: deixa passar
            pega = Math.random() < U.clamp(ch, 0, 0.93);
            gk.alvoZ = zc; gk.tReage = reacao;
          }
          gk.alvoY = yc; gk.vaiPegar = pega;
        }
      }
    }
    if (gk.leu && !gk.feito) {
      gk.tReage -= dt;
      if (gk.tReage <= 0) {
        gk.feito = true;
        const dz = gk.alvoZ - gk.z;
        if (Math.abs(dz) > 0.55 || gk.alvoY > f.y + 1.75) {
          const lado = Math.sign(-dz * Math.sin(gk.yaw)) || 1, alto = gk.alvoY > f.y + 1.45;
          gk.mergulho = { t: 0, lado, z0: gk.z, zPe: gk.z + U.clamp(dz - Math.sign(dz) * 1.35, -1.8, 1.8), salto: alto ? 0.55 : 0.2, alto };
        }
      }
    }
    // a defesa acontece quando a bola chega na linha do goleiro
    if (gk.vaiPegar && !b.dono && b.p.x >= gk.x - 0.3 && b.ultimo === eu) {
      gk.vaiPegar = false;
      if (stats) stats.noAlvo++;
      if (b.v.length() < 17 && Math.abs(gk.alvoY - (f.y + 1.0)) < 0.7 && Math.random() < 0.6) { b.dono = gk; CV.audio.tocar('defesa', 0.8); }
      else {
        const s = Math.sign(b.p.z - f.cz) || 1;
        b.v.set(-Math.abs(b.v.x) * U.rand(0.15, 0.35), U.rand(1.5, 4.5), s * U.rand(3, 7)); b.w.set(0, 0, 0);
        b.ultimo = gk; CV.audio.tocar('defesa', 1); if (L) { L.espalmou = true; L.tReb = 0; }
      }
      emp = Math.max(emp, 0.7); CV.cam.treme(0.15);
      return;
    }
    if (gk.leu || gk.mergulho) return;
    // posicionamento: fecha o ângulo; sai do gol para abafar
    const dBola = Math.hypot(b.p.x - gx, b.p.z - f.cz);
    let tx = gx - 0.7 - U.clamp((24 - dBola) * 0.07, 0, 1.4), tz = f.cz + U.clamp((b.p.z - f.cz) * 0.42, -2.2, 2.2), v = 3.6 + nv * 0.25;
    if (dBola < 8.5 && (b.dono === eu || (!b.dono && b.v.length() < 9 && b.p.x > gx - 10))) { tx = Math.max(b.p.x + 0.5, gx - 9); tz = b.p.z; v = 5.2; }
    gk.vai(dt, tx, tz, v); gk.olha(dt, b.p.x, b.p.z);
    if (!b.dono && Math.hypot(b.p.x - gk.x, b.p.z - gk.z) < 1.0 && b.p.y < f.y + 2.3 && b.v.length() < 15) { b.dono = gk; CV.audio.tocar('defesa', 0.6); }
    if (b.dono === eu && dist2(eu, gk) < 1.2 && Math.random() < dt * (1.4 + nv * 0.4)) { b.dono = gk; CV.audio.tocar('defesa', 0.8); }
  }
  function poseGoleiro(dt) {
    const m = gk.mergulho;
    if (!m) { gk.pose(dt, f, { goleiro: {} }); return; }
    const k = U.clamp(m.t / 0.3, 0, 1), volta = m.t > 1.5 ? U.clamp(1 - (m.t - 1.5) / 0.4, 0, 1) : 1;
    gk.h.anima(dt, 0, true, { goleiro: { mergulho: k * volta, lado: m.lado } });
    const ang = -m.lado * (m.alto ? 0.95 : 1.3) * U.smooth(k) * volta;
    gk.h.root.position.set(gk.x, f.y + gk.y + Math.abs(Math.sin(ang)) * 0.22, gk.z);
    gk.h.root.rotation.set(0, gk.yaw, ang);
  }
  function iaJuiz(dt) {
    if (!juiz) return;
    juiz.vai(dt, U.clamp(bola.p.x - 7, f.cx - 26, f.cx + 22), U.clamp(bola.p.z + (bola.p.z > f.cz ? -11 : 11), f.cz - 18, f.cz + 18), 4);
    if (juiz.vel < 0.5) juiz.olha(dt, bola.p.x, bola.p.z);
  }
  function separa() {
    const l = todos();
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d < 0.62 && d > 1e-4) { const p = (0.62 - d) / 2, nx = dx / d, nz = dz / d; a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p; }
    }
  }
  function posesTodos(dt) {
    eu.pose(dt, f, carga >= 0 ? { carregando: Math.min(1, carga) } : null);
    if (comp && comp.ativo) comp.pose(dt, f);
    for (const d of D) if (d.ativo) d.pose(dt, f);
    if (gk && gk.ativo) poseGoleiro(dt);
    if (juiz) juiz.pose(dt, f);
  }
  function parados(dt) {
    for (const a of [eu, comp, juiz, ...D]) if (a && a.ativo) { a.vx = U.damp(a.vx, 0, 6, dt); a.vz = U.damp(a.vz, 0, 6, dt); a.x += a.vx * dt; a.z += a.vz * dt; }
    if (gk && gk.ativo && gk.mergulho) iaGoleiro(dt);
    posesTodos(dt);
  }

  /* =====================================================================
     PARTIDA
     ===================================================================== */
  // cfg: { campo, nos:{nome,sigla,cores,forca}, eles:{...}, nivel 1..4, lances, final, titulo }
  P.iniciarJogo = c => {
    entra(c.campo, 'jogo');
    cfg = c; stats = novaStats();
    P.golsNos = 0; P.golsEles = 0; P.min = 0; P.iLance = 0;
    const n = c.lances || 4, minutos = [];
    for (let i = 0; i < n; i++) minutos.push(Math.round(U.lerp(6, 86, (i + U.rand(0.15, 0.85)) / n)));
    P.minutos = minutos;
    const tipos = []; for (let i = 0; i < n; i++) tipos.push('jogada');
    tipos[U.randi(0, n - 1)] = 'falta';
    if (Math.random() < 0.4 || c.final) { let k; do { k = U.randi(0, n - 1); } while (tipos[k] === 'falta'); tipos[k] = 'penalti'; }
    P.tipos = tipos;
    // elenco
    comp = novoAtleta(kit(c.nos, 9), 'comp'); comp.nome = U.pick(NOMES_TIME);
    for (let i = 0; i < 4; i++) D.push(novoAtleta(kit(c.eles, [4, 3, 6, 2][i]), 'def'));
    gk = novoAtleta(kit(c.eles, 1, true), 'gk');
    juiz = novoAtleta(Object.assign(visualAleatorio(), { camisa: '#151515', detalhe: '#ffd23f', calcao: '#151515', meiao: '#151515', chuteira: '#151515' }), 'juiz');
    if (CV.mundo.coresTorcida && f.torcida) CV.mundo.coresTorcida(f, [c.nos.cores.camisa, c.nos.cores.detalhe, c.eles.cores.camisa]);
    formacao();
    fase = 'intro'; tFase = 0; modoCam = 'alto'; snapCam = true;
    CV.ui.placar(placar());
    CV.ui.banner(c.titulo || 'DIA DE JOGO', `${c.nos.nome} x ${c.eles.nome}`, 3600);
    CV.ui.dicas('Espaço pula a apresentação');
    CV.audio.tocar('apitoLongo', 0.7);
  };
  function formacao() {
    eu.coloca(f.cx - 1, f.cz + 1, Math.PI / 2); comp.coloca(f.cx - 1, f.cz - 3, Math.PI / 2); comp.lado = -1;
    D.forEach((d, i) => d.coloca(f.cx + 8 + (i % 2) * 6, f.cz + (i - 1.5) * 5, -Math.PI / 2));
    gk.coloca(f.cx + GX - 1, f.cz, -Math.PI / 2); juiz.coloca(f.cx + 2, f.cz + 10, Math.PI);
    bola.coloca(f.cx, f.y + RB, f.cz);
  }
  const placar = () => cfg && ({ a: cfg.nos.sigla, b: cfg.eles.sigla, ga: P.golsNos, gb: P.golsEles, min: P.min, corA: cfg.nos.cores.camisa, corB: cfg.eles.cores.camisa, detA: cfg.nos.cores.detalhe, detB: cfg.eles.cores.detalhe });

  function proximoPasso() {
    if (P.iLance < P.minutos.length) {
      const i = P.iLance;
      iniciaSim(P.minutos[i], () => iniciaLance(P.tipos[i]));
    } else iniciaSim(90, () => {
      fase = 'fim'; tFase = 0; modoCam = 'alto'; CV.audio.tocar('apitoFim', 1); CV.ui.dicas(null);
      CV.ui.banner('FIM DE JOGO', `${cfg.nos.sigla} ${P.golsNos} x ${P.golsEles} ${cfg.eles.sigla}`, 2800);
    });
  }
  function iniciaSim(ate, depois) {
    fase = 'sim'; tFase = 0; P.simAte = ate; P.simDepois = depois; P.simAcc = 0; P.simPausa = 0.4; modoCam = 'alto'; CV.ui.dicas(null); CV.ui.carga(null);
    if (mira3d) mira3d.visible = false;
  }
  function atualizaSim(dt) {
    if (P.simPausa > 0) { P.simPausa -= dt; return; }
    P.simAcc += dt * 11;
    while (P.simAcc >= 1 && P.min < P.simAte) {
      P.simAcc -= 1; P.min++;
      if (P.min === 45) { CV.ui.banner('INTERVALO', `${cfg.nos.sigla} ${P.golsNos} x ${P.golsEles} ${cfg.eles.sigla}`, 1300); CV.audio.tocar('apitoFim', 0.5); P.simPausa = 1.4; break; }
      const fn = cfg.nos.forca, fe = cfg.eles.forca;
      if (Math.random() < 0.0105 * Math.pow(fn / fe, 1.6)) {
        P.golsNos++; CV.ui.banner('GOL DO ' + cfg.nos.nome.toUpperCase() + '!', `${U.pick(NOMES_TIME)} · ${P.min}'`, 1500); CV.audio.tocar('gol', 0.55); emp = 0.9; P.simPausa = 1.6; break;
      }
      if (Math.random() < 0.0105 * Math.pow(fe / fn, 1.6)) {
        P.golsEles++; CV.ui.banner('Gol do ' + cfg.eles.nome, `${P.min}'`, 1500, 'ruim'); CV.audio.tocar('uuh', 0.8); P.simPausa = 1.6; break;
      }
    }
    CV.ui.placar(placar());
    if (P.min >= P.simAte && P.simPausa <= 0) P.simDepois();
  }

  function iniciaLance(tipo) {
    P.iLance++;
    L = { tipo, t: 0, fim: null, espalmou: false, tReb: 0, trave: false };
    carga = -1; P.folego = 1; idChute++; P.passeAlvo = null;
    if (tipo === 'jogada') montaJogada(); else montaCobranca(tipo);
    fase = 'prep'; tFase = 0; snapCam = true;
    const sub = tipo === 'jogada' ? U.pick(['Contra-ataque! Parta para o gol', 'Bola no pé, área à frente', 'Você recebe no meio-campo']) : tipo === 'falta' ? 'Falta perigosa! Mire e bata' : 'PÊNALTI! Escolha o canto';
    CV.ui.banner(`LANCE ${P.iLance} DE ${P.minutos.length} · ${P.min}'`, sub, 1700);
    CV.ui.dicas(tipo === 'jogada' ? DICAS.jogo : DICAS.cobranca);
    CV.ui.rotulos(tipo === 'jogada' ? { Space: 'Chutar', KeyE: 'Passe', KeyQ: 'Drible', ShiftLeft: 'Correr' } : { Space: 'Bater', KeyE: '—', KeyQ: '—', ShiftLeft: '—' });
  }
  function montaJogada() {
    const gx = f.cx + GX, z0 = f.cz + U.rand(-8, 8), x0 = f.cx + U.rand(-4, 4);
    eu.coloca(x0, z0, Math.PI / 2);
    bola.coloca(x0 + 0.5, f.y + RB, z0); bola.dono = eu; bola.ultimo = eu;
    const lado = z0 > f.cz ? -1 : 1;
    comp.coloca(x0 + U.rand(1, 4), f.cz + lado * U.rand(7, 11), Math.PI / 2); comp.lado = lado;
    D[0].coloca(x0 + U.rand(6, 9), z0 + U.rand(-1.5, 1.5), -Math.PI / 2); D[0].papel = 'marca';
    D[1].coloca(gx - U.rand(11, 14), f.cz + (z0 - f.cz) * 0.4, -Math.PI / 2); D[1].papel = 'cobre';
    if (cfg.nivel >= 2) { D[2].coloca(comp.x + 4, comp.z - lado * 1.5, -Math.PI / 2); D[2].papel = 'marcaComp'; } else D[2].some();
    D[3].some();
    gk.coloca(gx - 1, f.cz, -Math.PI / 2);
    juiz.coloca(x0 - 4, f.cz + (z0 > f.cz ? -12 : 12), Math.PI / 2);
    modoCam = 'jogo'; camYaw = Math.PI / 2;
    if (mira3d) mira3d.visible = false;
  }
  function montaCobranca(tipo) {
    const gx = f.cx + GX;
    let bx, bz;
    if (tipo === 'penalti') { bx = gx - 7.5; bz = f.cz; } else { bx = gx - U.rand(14, 19); bz = f.cz + U.rand(-7, 7); }
    bola.coloca(bx, f.y + RB, bz); bola.ultimo = eu;
    const ang = Math.atan2(gx - bx, f.cz - bz), fx = Math.sin(ang), fz = Math.cos(ang), lx = Math.cos(ang), lz = -Math.sin(ang);
    eu.coloca(bx - fx * 2.2, bz - fz * 2.2, ang);
    comp.coloca(bx - 7, bz + (bz > f.cz ? -6 : 6), ang); comp.lado = bz > f.cz ? -1 : 1;
    const nB = tipo === 'falta' ? (cfg.nivel >= 3 ? 4 : 3) : 0;
    const wx = bx + fx * 6, wz = bz + fz * 6;
    for (let i = 0; i < 4; i++) {
      if (i < nB) { const o = (i - (nB - 1) / 2) * 0.62; D[i].coloca(wx + lx * o, wz + lz * o, ang + Math.PI); D[i].papel = 'barreira'; }
      else if (tipo === 'penalti' && i < 2) { D[i].coloca(gx - 11.5, f.cz + (i ? 4 : -4), -Math.PI / 2); D[i].papel = 'espera'; }
      else D[i].some();
    }
    gk.coloca(gx - 0.4, f.cz, -Math.PI / 2);
    gk.escolha = Math.random() < 0.16 ? 0 : (Math.random() < 0.5 ? -1 : 1);
    juiz.coloca(bx - 3, bz + (bz > f.cz ? -5 : 5), ang);
    L.cob = { bx, bz, ang, fase: 'mira', pot: 0, t: 0 };
    P.miraZ = f.cz + (bz > f.cz ? -1.6 : 1.6); P.miraY = f.y + 1.1;
    if (!mira3d) criaMira();
    mira3d.visible = true;
    modoCam = 'cobranca';
  }
  function criaMira() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    mira3d = new THREE.Group();
    const anel = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 28), mat), ponto = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), mat);
    anel.renderOrder = ponto.renderOrder = 20;
    mira3d.add(anel, ponto); mira3d.rotation.y = -Math.PI / 2;
    CV.main.cena.add(mira3d);
  }
  function controleCobranca(dt) {
    const c = L.cob; c.t += dt;
    if (c.fase === 'mira') {
      const ax = I.eixo();
      P.miraZ = U.clamp(P.miraZ + ax.x * 2.6 * dt + I.look.dx * 0.004, f.cz - 4.2, f.cz + 4.2);
      P.miraY = U.clamp(P.miraY + ax.y * 1.8 * dt - I.look.dy * 0.004, f.y + 0.15, f.y + 3.0);
      mira3d.position.set(f.cx + GX - 0.05, P.miraY, P.miraZ);
      mira3d.scale.setScalar(1 + Math.sin(P.tempo * 6) * 0.06);
      if ((I.hit('Space') || I.hit('LMB')) && carga < 0) carga = 0;
      if (carga >= 0) {
        carga = Math.min(1.15, carga + dt / 0.9); CV.ui.carga(Math.min(1, carga));
        if (!I.down('Space') && !I.down('LMB')) { c.pot = Math.min(1, carga); carga = -1; CV.ui.carga(null); c.fase = 'corrida'; c.t = 0; }
      }
      eu.vx = eu.vz = 0;
    } else if (c.fase === 'corrida') {
      eu.vai(dt, bola.p.x - Math.sin(c.ang) * 0.45, bola.p.z - Math.cos(c.ang) * 0.45, 5);
      eu.yaw = c.ang;
      if (dist2(eu, { x: bola.p.x - Math.sin(c.ang) * 0.45, z: bola.p.z - Math.cos(c.ang) * 0.45 }) < 0.2 || c.t > 0.6) { chuteCobranca(c); c.fase = 'chutou'; c.t = 0; mira3d.visible = false; }
    } else eu.vai(dt, eu.x, eu.z, 0);
  }
  function chuteCobranca(c) {
    const atr = CV.carreira.atr(), p = c.pot;
    eu.h.faz('chute', 0.42);
    const erro = (1.05 - atr.chute / 110) * (0.4 + p * 0.7) * CV.carreira.fatorChuteira();
    const tz = P.miraZ + (Math.random() * 2 - 1) * erro * 0.9;
    const ty = Math.max(f.y + RB, P.miraY + (Math.random() * 2 - 1) * erro * 0.45 + (p > 0.9 ? (p - 0.9) * 7 : 0) - (p < 0.35 ? (0.35 - p) * 2 : 0));
    const vel = 15 + p * 14 + atr.chute * 0.05;
    const spin = new THREE.Vector3(0, L.tipo === 'falta' ? Math.sign(tz - f.cz || 1) * (5 + p * 4) : 0, 0);
    bola.v.copy(mira(bola.p, { x: f.cx + GX, y: ty, z: tz }, vel, spin)); bola.w.copy(spin);
    bola.dono = null; bola.ultimo = eu; idChute++;
    for (const d of D) if (d.ativo && d.papel === 'barreira') d.pulo = 0.55 * U.rand(0.75, 1);
    CV.audio.tocar('chute', 0.7 + p * 0.3); if (stats) stats.chutes++;
  }

  function atualizaLance(dt) {
    L.t += dt;
    if (L.tipo === 'jogada') controleEu(dt); else controleCobranca(dt);
    if (L.fim) return;
    if (L.tipo === 'jogada') { iaCompanheiro(dt); iaDefensores(dt); if (L.fim) return; }
    else { iaDefensores(dt); comp.vai(dt, comp.x, comp.z, 0); }
    iaGoleiro(dt); iaJuiz(dt);
    separa();
    const ev = bola.atualiza(dt, f);
    colisaoCorpos();
    posesTodos(dt);
    checaFim(ev, dt);
  }
  function checaFim(ev, dt) {
    if (L.fim) return;
    if (ev.trave) { CV.audio.tocar('trave', U.clamp(ev.trave / 14, 0.4, 1)); L.trave = true; emp = Math.max(emp, 0.6); }
    if (ev.quique > 1.5) CV.audio.tocar('toque', U.clamp(ev.quique / 8, 0.12, 0.35));
    if (ev.gol === 1) return fimLance('gol');
    if (bola.dono === gk) return fimLance('defesa');
    if (!bola.dono) {
      if (bola.p.x > f.cx + GX + RB + 0.02) return fimLance(L.espalmou ? 'defesa' : 'fora');
      if (Math.abs(bola.p.z - f.cz) > 19.3 || bola.p.x < f.cx - GX - 0.2) return fimLance(L.espalmou ? 'defesa' : 'fora');
    }
    if (L.espalmou) { L.tReb += dt; if (L.tReb > 2.6) return fimLance('defesa'); }
    if (L.cob && L.cob.fase === 'chutou' && L.cob.t > 3.5) return fimLance('fora');
    if (L.t > (L.tipo === 'jogada' ? 16 : 14)) return fimLance('tempo');
  }
  function fimLance(res) {
    if (!L || L.fim) return;
    L.fim = res; fase = 'pos'; tFase = 0; carga = -1; CV.ui.carga(null); CV.ui.dicas(null);
    if (mira3d) mira3d.visible = false;
    if (res === 'gol') {
      const meu = bola.ultimo !== comp;
      P.golsNos++; if (meu) stats.gols++; if (bola.ultimo === eu) stats.noAlvo++;
      CV.audio.tocar('gol', 1); emp = 1; CV.cam.treme(0.35);
      CV.ui.banner('GOOOOL!', `${meu ? CV.carreira.S.nome : comp.nome} · ${P.min}'`, 2800, 'gol');
      (meu ? eu : comp).h.faz(Math.random() < 0.6 ? 'comemora' : 'vibra', 3.6);
      for (const d of D) if (d.ativo) d.h.faz('triste', 3.5);
      modoCam = 'comemora';
    } else if (res === 'defesa') {
      CV.audio.tocar('uuh', 0.9);
      CV.ui.banner(L.bloqueio ? 'NA BARREIRA!' : L.trave ? 'NA TRAVE!' : 'DEFENDEU!', L.bloqueio ? 'A zaga travou o chute' : 'Grande defesa do goleiro', 1800);
    } else if (res === 'fora') {
      CV.audio.tocar('uuh', 0.75); CV.ui.banner(L.trave ? 'NA TRAVE!' : 'PRA FORA!', L.trave ? 'Faltou um palmo' : 'Não foi dessa vez', 1700);
    } else if (res === 'perdeu') {
      stats.perdas++; CV.ui.banner('PERDEU A BOLA', 'O zagueiro chegou junto', 1700);
    } else {
      stats.perdas++; CV.ui.banner('LANCE ENCERRADO', 'Demorou demais com a bola', 1700);
    }
    CV.ui.placar(placar());
  }
  function atualizaPos(dt) {
    bola.atualiza(dt, f);
    if (bola.dono === gk) iaGoleiro(dt);
    if (L.fim === 'gol') {
      const heroi = bola.ultimo === comp ? comp : eu, outro = heroi === eu ? comp : eu;
      heroi.vai(dt, f.cx + 26, f.cz + (heroi.z > f.cz ? 17 : -17), 4.6);
      outro.vai(dt, heroi.x - 1, heroi.z, 5.5);
      for (const d of [...D, juiz]) if (d && d.ativo) { d.vx = U.damp(d.vx, 0, 4, dt); d.vz = U.damp(d.vz, 0, 4, dt); d.x += d.vx * dt; d.z += d.vz * dt; }
      if (gk.mergulho) iaGoleiro(dt);
      posesTodos(dt);
    } else parados(dt);
  }

  function atualizaJogo(dt) {
    switch (fase) {
      case 'intro': parados(dt); if (tFase > 4.2 || (tFase > 0.6 && (I.hit('Space') || I.hit('Enter')))) proximoPasso(); break;
      case 'sim': parados(dt); bola.atualiza(dt, f); atualizaSim(dt); break;
      case 'prep': parados(dt); bola.atualiza(dt, f); if (tFase > 1.7) { fase = 'lance'; tFase = 0; CV.audio.tocar('apito', 0.8); } break;
      case 'lance': atualizaLance(dt); break;
      case 'pos': atualizaPos(dt); if (tFase > (L.fim === 'gol' ? 3.9 : 2.6)) proximoPasso(); break;
      case 'fim':
        parados(dt);
        if (tFase > 3 && !avisou) {
          avisou = true; fase = 'resultado';
          CV.carreira.fimDeJogo({ golsNos: P.golsNos, golsEles: P.golsEles, stats, cfg });
        }
        break;
      default: parados(dt);
    }
  }

  /* =====================================================================
     TREINOS (Campo da Vila)
     ===================================================================== */
  function mostraAlvos(b) {
    if (b && !alvos.length) for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.9, toneMapped: false }));
      m.rotation.y = -Math.PI / 2; CV.main.cena.add(m); alvos.push(m);
    }
    for (const a of alvos) a.visible = b;
  }
  function mostraCones(b) {
    if (b && !cones.length) {
      const g = new THREE.ConeGeometry(0.16, 0.42, 10); g.translate(0, 0.21, 0);
      for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xff7a1a })); m.castShadow = true; CV.main.cena.add(m); cones.push(m); }
    }
    for (const c of cones) c.visible = b;
  }
  P.iniciarTreino = tipo => {
    entra('campo', 'treino');
    cfg = { nivel: 1 }; stats = novaStats();
    T = { tipo, n: 0, total: tipo === 'finalizacao' ? 6 : 1, pts: 0, t: 0, tBola: 0, portao: 0, rodando: false, res: null };
    const gx = f.cx + GX;
    if (tipo === 'finalizacao') {
      mostraAlvos(true);
      [[-2.25, 0.6], [2.25, 0.6], [-2.25, 1.72], [2.25, 1.72]].forEach(([z, y], i) => { alvos[i].position.set(gx - 0.05, f.y + y, f.cz + z); alvos[i].material.color.set('#ffd23f'); });
      proximaBolaTreino();
    } else {
      mostraCones(true);
      T.portoes = [];
      for (let i = 0; i < 5; i++) {
        const x = f.cx - 12 + i * 5.5, z = f.cz + (i % 2 ? 3.2 : -3.2);
        T.portoes.push({ x, z, ok: null });
        cones[i * 2].position.set(x, f.y, z - 1.2); cones[i * 2 + 1].position.set(x, f.y, z + 1.2);
        cones[i * 2].material.color.set('#ff7a1a'); cones[i * 2 + 1].material.color.set('#ff7a1a');
      }
      eu.coloca(f.cx - 18, f.cz, Math.PI / 2); bola.coloca(f.cx - 17.5, f.y + RB, f.cz); bola.dono = eu; bola.ultimo = eu;
    }
    fase = 'prep'; tFase = 0; modoCam = 'jogo'; camYaw = Math.PI / 2; snapCam = true;
    CV.ui.banner(tipo === 'finalizacao' ? 'TREINO DE FINALIZAÇÃO' : 'CIRCUITO DE CONES', tipo === 'finalizacao' ? '6 bolas · alvo no canto vale 3 pontos' : 'Passe pelos 5 portões e finalize no gol', 2200);
    CV.ui.dicas(DICAS.jogo);
    CV.ui.rotulos({ Space: 'Chutar', KeyE: '—', KeyQ: 'Drible', ShiftLeft: 'Correr' });
    hudTreino();
  };
  function proximaBolaTreino() {
    const gx = f.cx + GX, x = gx - U.rand(12, 19), z = f.cz + U.rand(-8, 8);
    eu.coloca(x - 0.5, z, Math.atan2(gx - x, f.cz - z)); bola.coloca(x, f.y + RB, z); bola.dono = eu; bola.ultimo = eu;
    T.tBola = 0; camYaw = Math.PI / 2; snapCam = true;
    for (const a of alvos) a.material.color.set('#ffd23f');
  }
  function hudTreino() {
    if (!T) return;
    if (T.tipo === 'finalizacao') CV.ui.treino({ titulo: 'Finalização', linha: `Bola ${Math.min(T.n + 1, T.total)}/${T.total} · ${T.pts} pts` });
    else CV.ui.treino({ titulo: 'Circuito de cones', linha: `${T.t.toFixed(1)} s · portões ${T.portao}/5` });
  }
  function atualizaTreino(dt) {
    if (fase === 'prep') { parados(dt); bola.atualiza(dt, f); if (tFase > 1.8) { fase = 'lance'; tFase = 0; CV.audio.tocar('apito', 0.6); } return; }
    if (fase === 'fim') {
      parados(dt); bola.atualiza(dt, f);
      if (tFase > 1.4 && !avisou) { avisou = true; CV.carreira.fimTreino(T.res); }
      return;
    }
    if (fase === 'pos') {
      parados(dt); bola.atualiza(dt, f);
      if (tFase > 1.3) { T.n++; if (T.n >= T.total) fimTreino(); else { proximaBolaTreino(); fase = 'lance'; tFase = 0; } }
      hudTreino(); return;
    }
    controleEu(dt);
    const ev = bola.atualiza(dt, f);
    if (ev.trave) CV.audio.tocar('trave', U.clamp(ev.trave / 14, 0.4, 1));
    eu.pose(dt, f, carga >= 0 ? { carregando: Math.min(1, carga) } : null);
    const gx = f.cx + GX, fora = !bola.dono && (bola.p.x > gx + RB + 0.02 || Math.abs(bola.p.z - f.cz) > 19.3);
    if (T.tipo === 'finalizacao') {
      T.tBola += dt;
      if (ev.gol === 1) {
        let pts = 1;
        for (const a of alvos) if (Math.hypot(bola.p.z - a.position.z, bola.p.y - a.position.y) < 0.62) { pts = 3; a.material.color.set('#3fe07a'); }
        T.pts += pts; CV.audio.tocar(pts === 3 ? 'ok' : 'moeda', 0.7); CV.ui.bonus(pts === 3 ? 'NO ALVO! +3' : 'GOL +1');
        fase = 'pos'; tFase = 0;
      } else if (fora || T.tBola > 9 || (bola.ultimo === eu && !bola.dono && bola.v.length() < 0.3 && eu.cdPosse < -1.2)) {
        CV.ui.bonus(fora ? 'PRA FORA' : 'SEM PONTOS', true); CV.audio.tocar('uuh', 0.5);
        fase = 'pos'; tFase = 0;
      }
    } else {
      if (!T.rodando && eu.vel > 0.5) T.rodando = true;
      if (T.rodando) T.t += dt;
      const pt = T.portoes[T.portao];
      if (pt && bola.p.x >= pt.x) {
        pt.ok = Math.abs(bola.p.z - pt.z) < 1.2;
        const cor = pt.ok ? '#3fe07a' : '#e63946';
        cones[T.portao * 2].material.color.set(cor); cones[T.portao * 2 + 1].material.color.set(cor);
        if (pt.ok) CV.audio.tocar('clique', 0.8); else { T.t += 3; CV.audio.tocar('erro', 0.6); CV.ui.bonus('+3 s', true); }
        T.portao++;
      }
      if (ev.gol === 1 && T.portao >= 5) { CV.audio.tocar('ok', 0.8); fimTreino(); }
      else if (ev.gol === 1 || fora) { T.t += 2; CV.ui.bonus('+2 s', true); bola.coloca(eu.x + 0.5, f.y + RB, eu.z); bola.dono = eu; CV.audio.tocar('erro', 0.4); }
      if (T.t > 60) fimTreino();
    }
    hudTreino();
  }
  function fimTreino() {
    fase = 'fim'; tFase = 0; carga = -1; CV.ui.carga(null); CV.audio.tocar('apitoFim', 0.7);
    T.res = T.tipo === 'finalizacao' ? { tipo: T.tipo, pts: T.pts, total: T.total } : { tipo: T.tipo, tempo: T.t, erros: T.portoes.filter(p => p.ok === false).length, completo: T.portao >= 5 };
  }

  /* =====================================================================
     EMBAIXADINHAS (Praça do Skate)
     ===================================================================== */
  const PARTES = { pe: { h: 0.32, tecla: 'Space', nome: 'Pé' }, coxa: { h: 0.8, tecla: 'KeyE', nome: 'Coxa' }, cabeca: { h: 1.88, tecla: 'KeyQ', nome: 'Cabeça' } };
  P.iniciarEmbaix = () => {
    entra(null, 'embaix');
    const pe = CV.mundo.pontoEmbaix;
    E = { x: pe.x, z: pe.z, chao: CV.mundo.chao(pe.x, pe.z, 5, 0), combo: 0, melhor: 0, toques: 0, vidas: 3, t: 75, gorjeta: 0, parte: 'pe', estado: 'prep', y: 0, vy: 0, tCaiu: 0, fim: false, prep: 2.6 };
    eu.coloca(E.x, E.z, -Math.PI / 2);
    f = { y: E.chao, cx: E.x, cz: E.z };   // "campo" mínimo para a pose
    modoCam = 'embaix'; snapCam = true;
    bola.coloca(E.x - 0.32, E.chao + RB, E.z);
    CV.ui.banner('DESAFIO DAS EMBAIXADINHAS', 'A cada 10 toques seguidos a galera dá gorjeta', 2400);
    CV.ui.dicas(DICAS.embaix);
    CV.ui.rotulos({ Space: 'Pé', KeyE: 'Coxa', KeyQ: 'Cabeça', ShiftLeft: '—' });
  };
  function lancaBola(prox) {
    const apice = Math.max(E.chao + PARTES[prox].h, E.y) + U.rand(0.55, 0.95);
    E.vy = Math.sqrt(2 * G * Math.max(0.05, apice - E.y));
  }
  function atualizaEmbaix(dt) {
    const fx = Math.sin(eu.yaw), fz = Math.cos(eu.yaw);
    eu.pose(dt, f);
    if (E.fim) { if (tFase > 1.6 && !avisou) { avisou = true; CV.carreira.fimEmbaix({ melhor: E.melhor, toques: E.toques, gorjeta: E.gorjeta }); } bola.atualiza(dt, null); return; }
    if (E.estado === 'prep') {
      E.prep -= dt;
      bola.p.set(E.x + fx * 0.32, E.chao + RB, E.z + fz * 0.32);
      if (E.prep <= 0) { E.estado = 'voo'; E.y = E.chao + 0.35; E.parte = 'pe'; lancaBola('pe'); eu.h.faz('embaix', 0.3, { parte: 'pe' }); CV.audio.tocar('toque', 0.6); }
    } else if (E.estado === 'voo') {
      E.t -= dt;
      E.vy -= G * dt; E.y += E.vy * dt;
      const p = PARTES[E.parte], hc = E.chao + p.h;
      const tol = Math.max(0.13, 0.34 - E.combo * 0.006) + (E.parte === 'cabeca' ? 0.05 : 0);
      const naJanela = E.vy < 0 && Math.abs(E.y - hc) < tol;
      let tecla = null;
      for (const [nome, q] of Object.entries(PARTES)) if (I.hit(q.tecla)) tecla = nome;
      if (I.hit('LMB')) tecla = 'pe';
      if (tecla) { if (tecla === E.parte && naJanela) toca(); else erra(tecla === E.parte ? 'Cedo demais!' : 'Parte errada!'); }
      else if (E.vy < 0 && E.y < hc - tol) erra('Deixou cair!');
      const frente = E.parte === 'cabeca' ? 0.06 : E.parte === 'coxa' ? 0.28 : 0.36;
      bola.p.set(E.x + fx * frente, E.y, E.z + fz * frente);
      bola.mesh.rotation.x += dt * 4;
      // anel: tempo até a bola chegar na altura do toque (1 = longe, 0 = agora)
      // raiz de descida de  y + vy·t − g·t²/2 = hc
      const tAte = E.y > hc || E.vy > 0 ? (E.vy + Math.sqrt(Math.max(0, E.vy * E.vy + 2 * G * (E.y - hc)))) / G : 0;
      CV.ui.embaix({ parte: E.parte, nomes: PARTES, anel: U.clamp(tAte / 0.7, 0, 1), janela: naJanela, combo: E.combo, vidas: E.vidas, t: Math.max(0, E.t), gorjeta: E.gorjeta, melhor: E.melhor });
      if (E.t <= 0 && E.estado === 'voo') fimEmbaix();
    } else if (E.estado === 'caiu') {
      E.tCaiu += dt;
      bola.atualiza(dt, f);
      if (E.tCaiu > 1.4) {
        if (E.vidas <= 0 || E.t <= 0) fimEmbaix();
        else { E.estado = 'prep'; E.prep = 0.8; }
      }
      CV.ui.embaix({ parte: null, nomes: PARTES, anel: 1, janela: false, combo: E.combo, vidas: E.vidas, t: Math.max(0, E.t), gorjeta: E.gorjeta, melhor: E.melhor });
    }
    if (E.estado !== 'caiu') bola.mesh.position.copy(bola.p);
  }
  function toca() {
    E.combo++; E.toques++; E.melhor = Math.max(E.melhor, E.combo);
    eu.h.faz('embaix', 0.3, { parte: E.parte });
    CV.audio.tocar('toque', 0.6);
    if (E.combo % 10 === 0) {
      const g = 2 + CV.carreira.estrelas() * 2; E.gorjeta += g;
      CV.audio.tocar('moeda', 0.8); CV.ui.bonus(`${E.combo} TOQUES! +${U.dinheiro(g)}`);
    }
    const r = Math.random();
    E.parte = E.combo < 3 ? 'pe' : r < 0.5 ? 'pe' : r < 0.8 ? 'coxa' : 'cabeca';
    lancaBola(E.parte);
  }
  function erra(msg) {
    E.estado = 'caiu'; E.vidas--; E.tCaiu = 0; E.combo = 0;
    CV.audio.tocar('erro', 0.6); CV.ui.bonus(msg, true);
    bola.dono = null; bola.v.set(U.rand(-1.5, 1.5), 1.2, U.rand(-1.5, 1.5)); bola.w.set(0, 0, 0);
  }
  function fimEmbaix() { E.fim = true; tFase = 0; CV.audio.tocar('apitoFim', 0.6); CV.ui.embaix(null); }

  /* =====================================================================
     LAÇO
     ===================================================================== */
  P.atualiza = dt => {
    if (!P.ativo) return;
    P.tempo += dt; tFase += dt;
    if (P.modo === 'jogo') atualizaJogo(dt);
    else if (P.modo === 'treino') atualizaTreino(dt);
    else if (P.modo === 'embaix') atualizaEmbaix(dt);
    emp = Math.max(0, emp - dt * 0.22);
    if (f && f.torcida) CV.mundo.animaTorcida(f, P.tempo, emp);
    CV.audio.torcida(P.modo === 'jogo' ? 0.3 + emp * 0.7 : 0);
  };
  P.foco = () => (eu ? { x: eu.x, z: eu.z } : { x: 0, z: 0 });
  P.estado = () => ({ modo: P.modo, fase, min: P.min, placar: [P.golsNos, P.golsEles], lance: L && { tipo: L.tipo, t: +L.t.toFixed(2), fim: L.fim }, bola: bola && { x: +bola.p.x.toFixed(2), y: +bola.p.y.toFixed(2), z: +bola.p.z.toFixed(2), dono: bola.dono ? bola.dono.papel : null }, stats, treino: T && { n: T.n, pts: T.pts, t: T.t, portao: T.portao }, embaix: E && { combo: E.combo, vidas: E.vidas, estado: E.estado } });
  // ganchos de teste
  P._dbg = { get eu() { return eu; }, get bola() { return bola; }, get gk() { return gk; }, get D() { return D; }, get L() { return L; }, chutar, fimLance, mira };
})();
