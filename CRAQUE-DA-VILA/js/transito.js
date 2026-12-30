/* =====================================================================
   CRAQUE DA VILA — transito.js
   Carros e ônibus que rodam pela grade de ruas (mão inglesa? não: mão
   brasileira, pela direita), param para o jogador e buzinam; e pedestres
   (instanciados: 4 chamadas de desenho para todos) que andam nas calçadas,
   caem se a bike passar por cima e reclamam.
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U;
  const T = CV.transito = { carros: [], peds: [] };
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];      // 0 leste, 1 sul, 2 oeste, 3 norte
  const FAIXA = 2.6;
  const dir = d => DIRS[d];
  const direita = d => [-DIRS[d][1], DIRS[d][0]];       // lado direito de quem anda em d

  /* ---------------- modelos ---------------- */
  const matCarro = new THREE.MeshLambertMaterial({ vertexColors: true });
  const matFarol = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  function malha(caixas, mat) { // caixas: [x,y,z,sx,sy,sz,cor]
    const geos = [];
    const base = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const pos = [], nor = [], col = [];
    const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color();
    for (const [x, y, z, sx, sy, sz, cc, rx] of caixas) {
      m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, 0, 0)), new THREE.Vector3(sx, sy, sz));
      nm.getNormalMatrix(m); c.set(cc);
      const p = base.attributes.position, n = base.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    const me = new THREE.Mesh(g, mat); me.castShadow = mat === matCarro; return me;
  }
  function modeloCarro(tipo, c) {
    const g = new THREE.Group();
    if (tipo === 'onibus') {
      g.add(malha([
        [0, 1.65, 0, 2.5, 2.7, 11, c], [0, 0.42, 0, 2.3, 0.3, 10.6, '#2a2d33'],
        [0, 2.1, 0, 2.54, 0.9, 9.6, '#25313d'], [0, 1.0, 0, 2.54, 0.35, 10.9, '#ffffff'],
        [0, 1.95, 5.48, 2.2, 1.3, 0.06, '#25313d'], [0, 3.05, 0, 2.3, 0.12, 9, '#d9d9d9'],
        [1.26, 0.45, 3.6, 0.3, 0.9, 0.9, '#111'], [-1.26, 0.45, 3.6, 0.3, 0.9, 0.9, '#111'],
        [1.26, 0.45, -3.4, 0.3, 0.9, 0.9, '#111'], [-1.26, 0.45, -3.4, 0.3, 0.9, 0.9, '#111'],
      ], matCarro));
      g.add(malha([[0.85, 0.75, 5.52, 0.4, 0.22, 0.05, '#fff6d8'], [-0.85, 0.75, 5.52, 0.4, 0.22, 0.05, '#fff6d8'], [0.95, 0.85, -5.52, 0.3, 0.3, 0.05, '#ff2a2a'], [-0.95, 0.85, -5.52, 0.3, 0.3, 0.05, '#ff2a2a'], [0, 2.9, 5.52, 1.6, 0.3, 0.05, '#ffb000']], matFarol));
    } else {
      g.add(malha([
        [0, 0.62, 0, 1.84, 0.62, 4.2, c], [0, 1.16, -0.25, 1.62, 0.52, 2.2, '#263140'],
        [0, 1.44, -0.25, 1.56, 0.06, 2.0, c], [0, 0.36, 2.12, 1.86, 0.24, 0.12, '#2a2d33'], [0, 0.36, -2.12, 1.86, 0.24, 0.12, '#2a2d33'],
        [0.86, 0.34, 1.32, 0.26, 0.66, 0.66, '#111'], [-0.86, 0.34, 1.32, 0.26, 0.66, 0.66, '#111'],
        [0.86, 0.34, -1.32, 0.26, 0.66, 0.66, '#111'], [-0.86, 0.34, -1.32, 0.26, 0.66, 0.66, '#111'],
      ], matCarro));
      g.add(malha([[0.62, 0.72, 2.11, 0.36, 0.14, 0.04, '#fff6d8'], [-0.62, 0.72, 2.11, 0.36, 0.14, 0.04, '#fff6d8'], [0.66, 0.76, -2.11, 0.3, 0.14, 0.04, '#ff2a2a'], [-0.66, 0.76, -2.11, 0.3, 0.14, 0.04, '#ff2a2a']], matFarol));
    }
    return g;
  }

  /* ---------------- carros ---------------- */
  class Carro {
    constructor(cena, tipo, c, i, j, d, s) {
      this.tipo = tipo; this.comp = tipo === 'onibus' ? 11 : 4.3; this.larg = tipo === 'onibus' ? 2.5 : 1.9;
      this.mesh = modeloCarro(tipo, c); cena.add(this.mesh);
      this.i = i; this.j = j; this.d = d; this.s = s; this.v = 0;
      this.vmax = tipo === 'onibus' ? 7.5 : U.rand(8.5, 11.5);
      this.curva = null; this.x = 0; this.z = 0; this.yaw = 0; this.parado = 0; this.tBuzina = 0; this.susto = 0;
      this.posiciona();
    }
    no(i, j) { return [CV.mundo.C(i), CV.mundo.C(j)]; }
    posiciona() {
      if (this.curva) {
        const c = this.curva, u = c.u, a = 1 - u;
        this.x = a * a * c.p0[0] + 2 * a * u * c.p1[0] + u * u * c.p2[0];
        this.z = a * a * c.p0[1] + 2 * a * u * c.p1[1] + u * u * c.p2[1];
        const tx = 2 * a * (c.p1[0] - c.p0[0]) + 2 * u * (c.p2[0] - c.p1[0]), tz = 2 * a * (c.p1[1] - c.p0[1]) + 2 * u * (c.p2[1] - c.p1[1]);
        if (Math.abs(tx) + Math.abs(tz) > 1e-6) this.yaw = Math.atan2(tx, tz);
      } else {
        const [nx, nz] = this.no(this.i, this.j), [dx, dz] = dir(this.d), [rx, rz] = direita(this.d);
        this.x = nx + dx * this.s + rx * FAIXA; this.z = nz + dz * this.s + rz * FAIXA; this.yaw = Math.atan2(dx, dz);
      }
      this.mesh.position.set(this.x, 0, this.z); this.mesh.rotation.y = this.yaw;
    }
    // escolhe a próxima direção no cruzamento (sem fazer retorno e sem sair da grade)
    escolhe(bi, bj) {
      const N = CV.mundo.N, op = [];
      for (const d2 of [this.d, (this.d + 1) % 4, (this.d + 3) % 4]) {
        const [dx, dz] = dir(d2), ni = bi + dx, nj = bj + dz;
        if (ni < 0 || nj < 0 || ni > N || nj > N) continue;
        op.push(d2, d2 === this.d ? d2 : null);
      }
      const f = op.filter(x => x !== null);
      return f.length ? U.pick(f) : (this.d + 2) % 4;
    }
    atualiza(dt, J, todos) {
      const P = CV.mundo.P;
      // olha à frente: jogador, pedestre caído ou outro carro
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = -fz, rz = fx;
      const alcance = this.comp / 2 + 3 + this.v * 0.9;
      let alvo = this.vmax, obstJog = false;
      const ve = (ox, oz, larg) => {
        const lx = (ox - this.x) * rx + (oz - this.z) * rz, lz = (ox - this.x) * fx + (oz - this.z) * fz;
        return lz > 0 && lz < alcance && Math.abs(lx) < this.larg / 2 + larg;
      };
      if (J && J.visivel && ve(J.x, J.z, 0.9)) { alvo = 0; obstJog = true; }
      for (const o of todos) if (o !== this && ve(o.x, o.z, o.larg / 2 + 0.3)) { alvo = 0; break; }
      // cruzamento ocupado: espera antes de entrar
      if (!this.curva && this.s > P - 9.5) {
        const [dx, dz] = dir(this.d), bi = this.i + dx, bj = this.j + dz, [cx, cz] = this.no(bi, bj);
        for (const o of todos) if (o !== this && Math.hypot(o.x - cx, o.z - cz) < 7.5) { alvo = 0; break; }
      }
      if (this.susto > 0) { this.susto -= dt; alvo = 0; }
      this.v = this.v < alvo ? Math.min(alvo, this.v + 3.2 * dt) : Math.max(alvo, this.v - 11 * dt);
      // buzina se o jogador fica parado na frente
      if (obstJog && this.v < 0.5) { this.parado += dt; if (this.parado > 1.4 && this.tBuzina <= 0) { this.tBuzina = 4; const d = Math.hypot(J.x - this.x, J.z - this.z); CV.audio.tocar('buzina', U.clamp(1 - d / 40, 0.1, 1)); } }
      else this.parado = 0;
      this.tBuzina -= dt;
      // anda
      const passo = this.v * dt;
      if (this.curva) {
        const c = this.curva; c.u += passo / c.len;
        if (c.u >= 1) { this.i = c.bi; this.j = c.bj; this.d = c.d2; this.s = 7; this.curva = null; }
      } else {
        this.s += passo;
        if (this.s >= P - 7) {
          const [dx, dz] = dir(this.d), bi = this.i + dx, bj = this.j + dz;
          const d2 = this.escolhe(bi, bj), [cx, cz] = this.no(bi, bj);
          const [rx1, rz1] = direita(this.d), [rx2, rz2] = direita(d2), [ex, ez] = dir(d2);
          const p0 = [cx - dx * 7 + rx1 * FAIXA, cz - dz * 7 + rz1 * FAIXA];
          const p2 = [cx + ex * 7 + rx2 * FAIXA, cz + ez * 7 + rz2 * FAIXA];
          const p1 = d2 === this.d ? [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] : (d2 === (this.d + 2) % 4 ? [cx, cz] : [cx + (rx1 + rx2) * FAIXA, cz + (rz1 + rz2) * FAIXA]);
          const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
          this.curva = { p0, p1, p2, u: 0, len: Math.max(4, len), bi, bj, d2 };
        }
      }
      this.posiciona();
    }
  }

  /* ---------------- pedestres instanciados ---------------- */
  const FALAS_BIKE = ['Ei! Olha a bike!', 'Vai devagar, craque!', 'Calçada é de pedestre!', 'Quase me derruba!', 'Ô, cuidado aí!'];
  const FALAS_FAMA = ['É o {n}! Joga muito!', 'Ô camisa {k}!', 'Faz um gol pra mim domingo!', 'Tira uma foto comigo, {n}!', 'Vai pra seleção, hein!'];
  function criaPedestres(cena, n) {
    const torsoG = new THREE.BoxGeometry(0.42, 0.58, 0.26); torsoG.translate(0, 0.29, 0);
    const cabG = new THREE.IcosahedronGeometry(0.13, 1);
    const pernaG = new THREE.BoxGeometry(0.15, 0.82, 0.16); pernaG.translate(0, -0.41, 0);
    const bracoG = new THREE.BoxGeometry(0.11, 0.6, 0.12); bracoG.translate(0, -0.3, 0);
    const mat = new THREE.MeshLambertMaterial();
    const I = {
      torso: new THREE.InstancedMesh(torsoG, mat, n), cab: new THREE.InstancedMesh(cabG, mat, n),
      perna: new THREE.InstancedMesh(pernaG, mat, n * 2), braco: new THREE.InstancedMesh(bracoG, mat, n * 2),
    };
    for (const k in I) { I[k].castShadow = true; I[k].frustumCulled = false; cena.add(I[k]); }
    const peles = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#5a3825', '#ffdbac'];
    const roupas = ['#e63946', '#457b9d', '#2a9d8f', '#f4a261', '#ffffff', '#264653', '#ffd23f', '#8e44ad', '#ff7a1a', '#1d3557', '#c9184a'];
    const calcas = ['#1d3557', '#3d405b', '#6c757d', '#2b2d42', '#a68a64', '#e9e4da'];
    const M = CV.mundo, peds = [];
    const blocos = M.blocos.filter(b => b.tipo !== 'arena' && b.tipo !== 'estadio');
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const b = U.pick(blocos);
      const p = {
        b, s: Math.random() * 268, sent: Math.random() < 0.5 ? 1 : -1, v: U.rand(1.0, 1.6), fase: Math.random() * 6,
        x: 0, z: 0, yaw: 0, caido: 0, levanta: 0, falaT: 0, parado: 0,
      };
      I.torso.setColorAt(i, c.set(U.pick(roupas))); I.cab.setColorAt(i, c.set(U.pick(peles)));
      const calca = U.pick(calcas);
      I.perna.setColorAt(i * 2, c.set(calca)); I.perna.setColorAt(i * 2 + 1, c.set(calca));
      const braco = Math.random() < 0.6 ? U.pick(peles) : U.pick(roupas);
      I.braco.setColorAt(i * 2, c.set(braco)); I.braco.setColorAt(i * 2 + 1, c.set(braco));
      peds.push(p);
    }
    T.I = I; T.peds = peds;
  }
  // posição no anel de calçada do quarteirão (s em metros ao longo do perímetro)
  function noAnel(b, s) {
    const x0 = b.x0 + 1.4, x1 = b.x1 - 1.4, z0 = b.z0 + 1.4, z1 = b.z1 - 1.4, w = x1 - x0, h = z1 - z0, per = 2 * (w + h);
    s = ((s % per) + per) % per;
    if (s < w) return [x0 + s, z0, 0];
    if (s < w + h) return [x1, z0 + (s - w), 1];
    if (s < 2 * w + h) return [x1 - (s - w - h), z1, 2];
    return [x0, z1 - (s - 2 * w - h), 3];
  }
  const _o = new THREE.Object3D(), _m = new THREE.Matrix4(), _mb = new THREE.Matrix4();
  function atualizaPedestres(dt, J, tempo) {
    const I = T.I; if (!I) return;
    const fama = CV.carreira ? CV.carreira.estrelas() : 0;
    for (let i = 0; i < T.peds.length; i++) {
      const p = T.peds[i];
      const longe = J ? Math.hypot(p.x - J.x, p.z - J.z) > 170 : false;
      if (p.caido > 0) { p.caido -= dt; if (p.caido <= 0) p.levanta = 0.6; }
      else if (p.levanta > 0) p.levanta -= dt;
      else if (!longe || p.x === 0) {
        // para se o jogador está bem na frente
        let pare = false;
        if (J && J.visivel) {
          const d = Math.hypot(p.x - J.x, p.z - J.z);
          if (d < 1.1 && J.vel < 3) pare = true;
          // atropelado pela bike
          if (d < 0.75 && J.naBike && J.vel > 3.5) {
            p.caido = 2.6; p.yawQueda = Math.atan2(p.x - J.x, p.z - J.z);
            CV.audio.tocar('queda', 0.5);
            CV.ui && CV.ui.fala(p.x, 1.9, p.z, U.pick(FALAS_BIKE));
            J.onAtropelo && J.onAtropelo();
          }
          // fãs reconhecem o jogador
          p.falaT -= dt;
          if (fama >= 2 && d < 5 && p.falaT <= 0 && Math.random() < dt * 0.25) {
            p.falaT = 40; const n = CV.carreira.S.nome, k = CV.carreira.S.numero;
            CV.ui && CV.ui.fala(p.x, 1.9, p.z, U.pick(FALAS_FAMA).replace('{n}', n).replace('{k}', k));
          }
        }
        if (!pare) { p.s += p.sent * p.v * dt; p.fase += dt * p.v * 5.5; }
        const [x, z, lado] = noAnel(p.b, p.s);
        p.x = x; p.z = z;
        const alvoYaw = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][lado] + (p.sent < 0 ? Math.PI : 0);
        p.yaw = U.dampAng(p.yaw, alvoYaw, 8, dt);
      }
      // matrizes das partes
      const sw = p.caido > 0 || p.levanta > 0 ? 0 : Math.sin(p.fase) * 0.5;
      const deit = p.caido > 0 ? 1 : p.levanta > 0 ? p.levanta / 0.6 : 0;
      _o.position.set(p.x, 0.15 + deit * 0.14, p.z);
      _o.rotation.set(-deit * 1.5, p.caido > 0 ? p.yawQueda : p.yaw, 0, 'YXZ'); _o.scale.set(1, 1, 1);
      _o.updateMatrix(); _mb.copy(_o.matrix);
      const parte = (inst, idx, x, y, z, rx) => { _o.position.set(x, y, z); _o.rotation.set(rx, 0, 0); _o.updateMatrix(); _m.multiplyMatrices(_mb, _o.matrix); inst.setMatrixAt(idx, _m); };
      parte(I.torso, i, 0, 0.9, 0, 0);
      parte(I.cab, i, 0, 1.62, 0, 0);
      parte(I.perna, i * 2, 0.11, 0.9, 0, sw); parte(I.perna, i * 2 + 1, -0.11, 0.9, 0, -sw);
      parte(I.braco, i * 2, 0.28, 1.42, 0, -sw * 0.8 - deit * 2.6); parte(I.braco, i * 2 + 1, -0.28, 1.42, 0, sw * 0.8 - deit * 2.6);
    }
    for (const k in I) I[k].instanceMatrix.needsUpdate = true;
  }

  /* ---------------- interface pública ---------------- */
  T.build = cena => {
    const M = CV.mundo, N = M.N;
    const cores = ['#e63946', '#f1faee', '#1d3557', '#ffd23f', '#2a9d8f', '#adb5bd', '#ff7a1a', '#6d597a', '#222831', '#c1121f', '#ffffff', '#3a86ff'];
    const usados = new Set();
    for (let k = 0; k < 20; k++) {
      let i, j, d, tries = 0;
      do {
        i = U.randi(0, N); j = U.randi(0, N); d = U.randi(0, 3); tries++;
        const [dx, dz] = DIRS[d];
        if (i + dx < 0 || j + dz < 0 || i + dx > N || j + dz > N) continue;
        if (!usados.has(i + ',' + j + ',' + d)) break;
      } while (tries < 60);
      usados.add(i + ',' + j + ',' + d);
      const tipo = k < 2 ? 'onibus' : 'carro';
      T.carros.push(new Carro(cena, tipo, tipo === 'onibus' ? (k ? '#ffd23f' : '#2a9d8f') : U.pick(cores), i, j, d, U.rand(12, 60)));
    }
    criaPedestres(cena, 56);
  };
  T.atualiza = (dt, J, tempo) => {
    for (const c of T.carros) c.atualiza(dt, J, T.carros);
    atualizaPedestres(dt, J, tempo);
  };
  // colisão do jogador (círculo) com carros: devolve o carro e a posição local
  T.colisao = (x, z, r) => {
    for (const c of T.carros) {
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = -fz, rz = fx;
      const dx = x - c.x, dz = z - c.z;
      const lx = dx * rx + dz * rz, lz = dx * fx + dz * fz;
      const hx = c.larg / 2 + r, hz = c.comp / 2 + r;
      if (Math.abs(lx) < hx && Math.abs(lz) < hz) return { c, lx, lz, hx, hz, fx, fz, rx, rz };
    }
    return null;
  };
  T.visivel = b => { for (const c of T.carros) c.mesh.visible = b; if (T.I) for (const k in T.I) T.I[k].visible = b; };
})();
