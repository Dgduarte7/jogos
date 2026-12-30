/* =====================================================================
   CRAQUE DA VILA — personagem.js
   Jogador de futebol low-poly montado com primitivas e animado por código:
   corrida, chute, drible, goleiro, queda, comemoração e pose na bike
   (pernas e braços por IK de dois ossos, como manda a skill: alvo de mão e
   pé, nunca ângulo chutado).
   Espaço do personagem: +Y para cima, +Z para a frente, esquerda = +X.
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U;
  const geos = {}, mats = {};
  const geo = (k, fab) => geos[k] || (geos[k] = fab());
  const mat = cor => {
    const c = new THREE.Color(cor).getHex();
    return mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
  };
  CV.matCor = mat;

  // cilindro pendurado na origem (pivô no topo), para membros
  function membro(r1, r2, len, cor, seg = 7) {
    const g = geo(`m${r1}_${r2}_${len}_${seg}`, () => { const c = new THREE.CylinderGeometry(r1, r2, len, seg); c.translate(0, -len / 2, 0); return c; });
    const m = new THREE.Mesh(g, mat(cor)); m.castShadow = true; return m;
  }

  // comprimentos usados pelo IK
  const COXA = 0.44, CANELA = 0.44, BRACO = 0.29, ANTEBRACO = 0.29;

  /* IK de dois ossos no plano YZ do pai: (ty, tz) = alvo relativo à junta.
     joelho = true: articulação dobra para a frente (perna); false: para trás (braço). */
  function ik2(j1, j2, ty, tz, a, b, joelho) {
    const d = U.clamp(Math.hypot(ty, tz), 0.06, a + b - 0.002);
    const phi = Math.atan2(tz, -ty);
    const alpha = Math.acos(U.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    const gamma = Math.acos(U.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    if (joelho) { j1.rotation.x = -(phi + alpha); j2.rotation.x = Math.PI - gamma; }
    else { j1.rotation.x = -(phi - alpha); j2.rotation.x = -(Math.PI - gamma); }
  }
  CV.ik2 = ik2;

  const _v = new THREE.Vector3();

  class Humano {
    constructor(o = {}) {
      this.o = o = Object.assign({
        pele: '#8d5a3b', cabelo: '#17110d', tipoCabelo: 0, camisa: '#ffd23f', detalhe: '#1b7f3a',
        calcao: '#1b7f3a', meiao: '#ffd23f', chuteira: '#151515', numero: null, nome: '', numCor: '#1b3a2a',
        goleiro: false, luva: '#f4f4f4',
      }, o);
      const root = this.root = new THREE.Group();
      root.rotation.order = 'YXZ';
      const hips = this.hips = new THREE.Group(); hips.position.y = 0.98; root.add(hips);

      // calção
      const calcao = new THREE.Mesh(geo('calcao', () => { const g = new THREE.CylinderGeometry(0.17, 0.195, 0.25, 8); g.scale(1, 1, 0.72); g.translate(0, -0.07, 0); return g; }), mat(o.calcao));
      calcao.castShadow = true; hips.add(calcao);

      // tronco e camisa
      const torso = this.torso = new THREE.Group(); torso.position.y = 0.03; hips.add(torso);
      const peito = new THREE.Mesh(geo('peito', () => { const g = new THREE.CylinderGeometry(0.215, 0.165, 0.52, 8); g.scale(1, 1, 0.64); g.translate(0, 0.27, 0); return g; }), mat(o.camisa));
      peito.castShadow = true; torso.add(peito);
      const gola = new THREE.Mesh(geo('gola', () => { const g = new THREE.CylinderGeometry(0.085, 0.1, 0.05, 8); g.translate(0, 0.53, 0); return g; }), mat(o.detalhe));
      torso.add(gola);
      const faixa = new THREE.Mesh(geo('faixa', () => { const g = new THREE.CylinderGeometry(0.2, 0.19, 0.07, 8, 1, true); g.scale(1, 1, 0.66); g.translate(0, 0.33, 0); return g; }), mat(o.detalhe));
      torso.add(faixa);

      // pescoço e cabeça
      const pescoco = membro(0.055, 0.06, 0.1, o.pele); pescoco.position.y = 0.63; torso.add(pescoco);
      const head = this.head = new THREE.Group(); head.position.y = 0.58; torso.add(head);
      const cranio = new THREE.Mesh(geo('cranio', () => { const g = new THREE.SphereGeometry(0.125, 12, 9); g.scale(0.92, 1.06, 1); g.translate(0, 0.15, 0); return g; }), mat(o.pele));
      cranio.castShadow = true; head.add(cranio);
      const cab = new THREE.Mesh(geo('cabelo' + o.tipoCabelo, () => {
        let g;
        if (o.tipoCabelo === 1) { g = new THREE.SphereGeometry(0.15, 12, 9); g.scale(1, 0.95, 1); g.translate(0, 0.19, -0.01); }           // black power
        else if (o.tipoCabelo === 2) { g = new THREE.BoxGeometry(0.06, 0.07, 0.24); g.translate(0, 0.285, -0.01); }                         // moicano
        else { g = new THREE.SphereGeometry(0.131, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52); g.scale(0.94, 1.06, 1.03); g.translate(0, 0.155, -0.008); } // curto
        return g;
      }), mat(o.cabelo));
      head.add(cab);
      if (o.tipoCabelo === 2) { const lados = new THREE.Mesh(geo('raspado', () => { const g = new THREE.SphereGeometry(0.128, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5); g.scale(0.93, 1.05, 1.02); g.translate(0, 0.155, -0.006); return g; }), mat(new THREE.Color(o.pele).multiplyScalar(0.6))); head.add(lados); }
      const olhoG = geo('olho', () => new THREE.SphereGeometry(0.017, 6, 5));
      for (const s of [-1, 1]) { const e = new THREE.Mesh(olhoG, mat('#120d0a')); e.position.set(s * 0.043, 0.165, 0.112); head.add(e); }
      const orelhaG = geo('orelha', () => { const g = new THREE.SphereGeometry(0.03, 6, 5); g.scale(0.6, 1, 0.8); return g; });
      for (const s of [-1, 1]) { const e = new THREE.Mesh(orelhaG, mat(o.pele)); e.position.set(s * 0.115, 0.15, 0); head.add(e); }

      // braços (sh = ombro, el = cotovelo)
      const braco = lado => {
        const sh = new THREE.Group(); sh.position.set(lado * 0.245, 0.47, 0); torso.add(sh);
        sh.add(membro(0.068, 0.062, 0.13, o.camisa));
        const longo = o.goleiro;
        sh.add(membro(0.052, 0.046, BRACO, longo ? o.camisa : o.pele));
        const el = new THREE.Group(); el.position.y = -BRACO; sh.add(el);
        el.add(membro(0.046, 0.038, 0.25, longo ? o.camisa : o.pele));
        const mao = new THREE.Mesh(geo('mao', () => new THREE.SphereGeometry(0.05, 7, 6)), mat(longo ? o.luva : o.pele));
        mao.position.y = -0.27; mao.castShadow = true; el.add(mao);
        return { sh, el };
      };
      // pernas (hip = quadril, kn = joelho, ank = tornozelo)
      const perna = lado => {
        const hip = new THREE.Group(); hip.position.set(lado * 0.1, -0.03, 0); hips.add(hip);
        hip.add(membro(0.09, 0.082, 0.17, o.calcao));
        hip.add(membro(0.078, 0.06, COXA, o.pele));
        const kn = new THREE.Group(); kn.position.y = -COXA; hip.add(kn);
        kn.add(membro(0.06, 0.05, 0.2, o.pele));
        const meiao = membro(0.066, 0.052, 0.27, o.meiao); meiao.position.y = -0.16; kn.add(meiao);
        const ank = new THREE.Group(); ank.position.y = -CANELA; kn.add(ank);
        const pe = new THREE.Mesh(geo('pe', () => { const g = new THREE.BoxGeometry(0.11, 0.085, 0.27); g.translate(0, -0.032, 0.06); return g; }), mat(o.chuteira));
        pe.castShadow = true; ank.add(pe);
        return { hip, kn, ank, pe };
      };
      this.B = { L: braco(1), R: braco(-1) };
      this.P = { L: perna(1), R: perna(-1) };

      if (o.numero != null) this.numeroCostas(o.numero, o.nome);

      this.fase = 0; this.t = 0; this.acao = null; this.peso = 0;
    }

    numeroCostas(num, nome) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const tex = new THREE.CanvasTexture(c);
      const desenha = () => {
        const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128);
        g.fillStyle = this.o.numCor; g.textAlign = 'center';
        if (nome) { g.font = '700 26px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.fillText(String(nome).toUpperCase().slice(0, 11), 64, 30); }
        g.font = '800 86px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.fillText(String(num), 64, 112);
        tex.needsUpdate = true;
      };
      desenha();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(desenha);
      const m = new THREE.Mesh(geo('placaNum', () => new THREE.PlaneGeometry(0.3, 0.3)), new THREE.MeshLambertMaterial({ map: tex, transparent: true }));
      m.position.set(0, 0.3, -0.128); m.rotation.y = Math.PI; this.torso.add(m);
    }

    // zera rotações das juntas (antes de cada pose)
    neutro() {
      const { B, P } = this;
      for (const s of ['L', 'R']) {
        B[s].sh.rotation.set(0, 0, 0); B[s].el.rotation.set(0, 0, 0);
        P[s].hip.rotation.set(0, 0, 0); P[s].kn.rotation.set(0, 0, 0); P[s].ank.rotation.set(0, 0, 0);
      }
      this.torso.rotation.set(0, 0, 0); this.head.rotation.set(0, 0, 0);
      this.hips.rotation.set(0, 0, 0); this.hips.position.set(0, 0.98, 0);
    }

    /* locomoção: parado, andando, correndo ou no ar */
    locomove(dt, vel, noChao) {
      const { B, P } = this;
      this.t += dt;
      const run = U.clamp((vel - 2.4) / 3.4, 0, 1), walk = U.clamp(vel / 1.5, 0, 1);
      if (vel > 0.05) this.fase += dt * (4.6 + vel * 1.5);
      const s = Math.sin(this.fase), c = Math.cos(this.fase);
      this.neutro();
      if (!noChao) {
        P.L.hip.rotation.x = -0.75; P.L.kn.rotation.x = 1.1; P.R.hip.rotation.x = -0.1; P.R.kn.rotation.x = 0.5;
        B.L.sh.rotation.set(-0.5, 0, 0.5); B.R.sh.rotation.set(-0.3, 0, -0.5);
        B.L.el.rotation.x = B.R.el.rotation.x = -0.6;
        this.torso.rotation.x = 0.1;
        return;
      }
      const aC = (0.42 + run * 0.52) * walk, aB = (0.32 + run * 0.6) * walk;
      P.L.hip.rotation.x = -s * aC; P.R.hip.rotation.x = s * aC;
      const kb = (0.06 + run * 0.25) * walk, ka = (0.5 + run * 1.15) * walk;
      P.L.kn.rotation.x = kb + Math.max(0, c) * ka;
      P.R.kn.rotation.x = kb + Math.max(0, -c) * ka;
      B.L.sh.rotation.x = s * aB; B.R.sh.rotation.x = -s * aB;
      B.L.sh.rotation.z = 0.09; B.R.sh.rotation.z = -0.09;
      B.L.el.rotation.x = B.R.el.rotation.x = -(0.2 + run * 1.05) * walk - 0.12;
      this.torso.rotation.x = 0.04 + run * 0.2;
      this.torso.rotation.y = -s * 0.1 * walk;
      this.hips.rotation.y = s * 0.12 * walk;
      this.hips.position.y = 0.98 - run * 0.05 + Math.abs(c) * 0.035 * walk * (1 + run);
      if (walk < 0.05) { // respiração
        const b = Math.sin(this.t * 1.8);
        this.torso.rotation.x = 0.02 + b * 0.015; B.L.sh.rotation.z = 0.11 + b * 0.015; B.R.sh.rotation.z = -0.11 - b * 0.015;
      }
    }

    // ação com tempo (chute, passe, drible, bote, comemora, mergulho, embaixadinha, cabeceio)
    faz(tipo, dur, dados) { this.acao = { tipo, t: 0, dur, dados: dados || {} }; }

    /* chamada a cada quadro: locomoção + ação por cima */
    anima(dt, vel, noChao = true, extra) {
      this.locomove(dt, vel, noChao);
      if (extra && extra.carregando != null) this.poseCarga(extra.carregando);
      if (extra && extra.goleiro) this.poseGoleiro(extra.goleiro);
      const a = this.acao;
      if (!a) return;
      a.t += dt;
      const k = U.clamp(a.t / a.dur, 0, 1);
      if (this['p_' + a.tipo]) this['p_' + a.tipo](k, a);
      if (a.t >= a.dur && !a.dados.segura) this.acao = null;
    }

    // perna direita armada para chutar (0..1 de força)
    poseCarga(p) {
      const { B, P } = this;
      P.R.hip.rotation.x = 0.45 + p * 0.45; P.R.kn.rotation.x = 1.0 + p * 0.45;
      P.L.hip.rotation.x = -0.12; P.L.kn.rotation.x = 0.28;
      B.L.sh.rotation.set(-0.2, 0, 0.75); B.R.sh.rotation.set(0.35, 0, -0.45);
      this.torso.rotation.x = -0.04; this.torso.rotation.y = 0.2 * p;
    }
    p_chute(k) {
      const { B, P } = this;
      // golpe rápido (saída quártica) e acompanhamento que passa do ponto
      const g = k < 0.28 ? 1 - Math.pow(1 - k / 0.28, 4) : 1;
      const f = k < 0.28 ? 0 : (k - 0.28) / 0.72;
      P.R.hip.rotation.x = U.lerp(0.85, -1.25, g) + f * 0.9;
      P.R.kn.rotation.x = U.lerp(1.4, 0.08, g) + f * 0.3;
      P.L.kn.rotation.x = 0.3;
      B.L.sh.rotation.set(-0.3, 0, 0.8 - f * 0.4); B.R.sh.rotation.set(0.5, 0, -0.5);
      this.torso.rotation.x = U.lerp(-0.08, 0.18, g) - f * 0.1;
      this.torso.rotation.y = U.lerp(0.25, -0.15, g);
    }
    p_passe(k) {
      const { P, B } = this;
      const g = k < 0.35 ? Math.sin(k / 0.35 * Math.PI / 2) : 1 - (k - 0.35) / 0.65;
      P.R.hip.rotation.x = U.lerp(0.4, -0.7, g); P.R.hip.rotation.y = -0.5 * g; P.R.kn.rotation.x = 0.35;
      B.L.sh.rotation.z = 0.5; B.R.sh.rotation.z = -0.4;
    }
    p_drible(k, a) {
      const { P, B } = this; const lado = a.dados.lado || 1;
      const g = Math.sin(k * Math.PI);
      P.R.hip.rotation.x = -0.5 * g; P.R.hip.rotation.z = -0.55 * g * lado; P.R.kn.rotation.x = 0.7 * g;
      this.torso.rotation.z = 0.22 * g * lado; this.hips.position.y -= 0.06 * g;
      B.L.sh.rotation.z = 0.6 * g + 0.1; B.R.sh.rotation.z = -0.6 * g - 0.1;
    }
    p_bote(k) {
      const { P, B } = this;
      const g = Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * (1 - Math.max(0, k - 0.6) / 0.4);
      P.R.hip.rotation.x = -1.25 * g; P.R.kn.rotation.x = 0.15; P.L.kn.rotation.x = 0.9 * g; P.L.hip.rotation.x = 0.3 * g;
      this.torso.rotation.x = 0.5 * g; this.hips.position.y -= 0.28 * g;
      B.L.sh.rotation.set(-0.6 * g, 0, 0.5); B.R.sh.rotation.set(0.4 * g, 0, -0.5);
    }
    p_tropeco(k) { // foi driblado
      const g = Math.sin(k * Math.PI);
      this.torso.rotation.x = -0.35 * g; this.torso.rotation.z = 0.3 * g;
      this.B.L.sh.rotation.set(-1.2 * g, 0, 0.9 * g); this.B.R.sh.rotation.set(-0.9 * g, 0, -1.1 * g);
      this.P.L.kn.rotation.x = 0.6 * g;
    }
    p_comemora(k, a) { // aviãozinho
      const { B } = this;
      B.L.sh.rotation.set(0, 0, 1.45); B.R.sh.rotation.set(0, 0, -1.45);
      B.L.el.rotation.x = B.R.el.rotation.x = 0;
      this.torso.rotation.z = Math.sin(a.t * 3.2) * 0.28;
    }
    p_vibra(k, a) { // soco no ar
      const { B, P } = this; const pulo = Math.abs(Math.sin(a.t * 5));
      B.R.sh.rotation.set(-2.9, 0, -0.1); B.R.el.rotation.x = -0.3;
      B.L.sh.rotation.set(-0.4, 0, 0.5); B.L.el.rotation.x = -1.2;
      this.hips.position.y += pulo * 0.12; P.L.kn.rotation.x = P.R.kn.rotation.x = 0.4 * pulo;
    }
    p_triste(k) {
      this.head.rotation.x = 0.45; this.torso.rotation.x = 0.25;
      this.B.L.sh.rotation.set(-0.3, 0, 0.05); this.B.R.sh.rotation.set(-0.3, 0, -0.05);
      this.B.L.el.rotation.x = this.B.R.el.rotation.x = -1.6;
    }
    // goleiro: base (pronto) e mergulho para um lado
    poseGoleiro(gk) {
      const { B, P } = this;
      if (gk.mergulho) {
        const d = gk.lado, g = U.clamp(gk.mergulho, 0, 1);
        B.L.sh.rotation.set(-0.2, 0, U.lerp(0.5, d > 0 ? 2.7 : 1.4, g)); B.R.sh.rotation.set(-0.2, 0, U.lerp(-0.5, d > 0 ? -1.4 : -2.7, g));
        B.L.el.rotation.x = B.R.el.rotation.x = -0.1;
        P.L.hip.rotation.z = 0.3 * g; P.R.hip.rotation.z = -0.3 * g;
        P.L.kn.rotation.x = P.R.kn.rotation.x = 0.15;
        return;
      }
      P.L.hip.rotation.x = P.R.hip.rotation.x = -0.4; P.L.kn.rotation.x = P.R.kn.rotation.x = 0.75;
      P.L.hip.rotation.z = 0.12; P.R.hip.rotation.z = -0.12;
      this.hips.position.y = 0.86; this.torso.rotation.x = 0.28;
      B.L.sh.rotation.set(-0.6, 0, 0.55); B.R.sh.rotation.set(-0.6, 0, -0.55);
      B.L.el.rotation.x = B.R.el.rotation.x = -0.5;
      this.head.rotation.x = -0.2;
    }
    p_embaix(k, a) { // toque de embaixadinha: pé, coxa ou cabeça
      const { P, B } = this; const g = Math.sin(k * Math.PI);
      const parte = a.dados.parte || 'pe';
      if (parte === 'pe') { P.R.hip.rotation.x = -0.75 * g; P.R.kn.rotation.x = 0.35 + 0.2 * g; P.R.ank.rotation.x = -0.3 * g; }
      else if (parte === 'coxa') { P.L.hip.rotation.x = -1.35 * g; P.L.kn.rotation.x = 1.4 * g; }
      else { this.head.rotation.x = -0.5 * g; this.hips.position.y += 0.05 * g; this.torso.rotation.x = -0.1 * g; }
      B.L.sh.rotation.z = 0.5; B.R.sh.rotation.z = -0.5;
    }
    p_cabeceio(k) {
      const g = Math.sin(k * Math.PI);
      this.torso.rotation.x = -0.3 + 0.7 * g; this.head.rotation.x = 0.4 * g; this.hips.position.y += 0.25 * g;
    }
    // caído (deitado de costas) e levantando
    p_deitado() {
      const { P, B } = this;
      B.L.sh.rotation.set(-0.3, 0, 1.2); B.R.sh.rotation.set(-0.3, 0, -1.2);
      P.L.kn.rotation.x = 0.6; P.L.hip.rotation.x = -0.4; P.R.hip.rotation.x = -0.1;
      this.head.rotation.x = -0.3;
    }
    p_rolando(k, a) {
      const { P, B } = this; const t = a.t * 9;
      // encolhido em bola (tronco e cabeça dobrados, joelhos no peito) para a cambalhota não enterrar a cabeça
      this.torso.rotation.x = 0.95; this.head.rotation.x = 0.55;
      B.L.sh.rotation.set(-1.5 + Math.sin(t) * 0.6, 0, 0.9); B.R.sh.rotation.set(-1.2 + Math.cos(t) * 0.6, 0, -0.9);
      B.L.el.rotation.x = B.R.el.rotation.x = -1.3;
      P.L.hip.rotation.x = -1.7 + Math.sin(t) * 0.3; P.L.kn.rotation.x = 1.9; P.R.hip.rotation.x = -1.4; P.R.kn.rotation.x = 1.7;
    }
    p_levanta(k) {
      const { P, B } = this; const g = 1 - k;
      P.L.hip.rotation.x = P.R.hip.rotation.x = -1.2 * g; P.L.kn.rotation.x = P.R.kn.rotation.x = 1.8 * g;
      this.torso.rotation.x = 0.6 * g; B.L.sh.rotation.x = B.R.sh.rotation.x = -0.4 * g;
      this.hips.position.y = 0.98 - 0.5 * g;
    }

    /* pose de ciclista: senta no selim e põe pés nos pedais e mãos no guidão por IK.
       bike = instância de CV.Bike (já posicionada no mundo). */
    poseBike(bike, empe, apoio) {
      const { B, P } = this;
      this.neutro();
      const sobe = empe ? 0.14 : 0;
      this.root.position.set(0, bike.selimY + 0.07 - 0.98 + sobe, bike.selimZ - 0.05 + (empe ? 0.14 : 0));
      this.root.rotation.set(0, 0, empe ? -Math.sin(bike.pedivela) * 0.09 : 0);
      this.torso.rotation.x = empe ? 0.62 : 0.36;
      this.head.rotation.x = empe ? -0.45 : -0.3;
      this.root.updateMatrixWorld(true);
      // pernas
      for (const s of ['L', 'R']) {
        const p = P[s];
        if (apoio && s === 'L') { // pé esquerdo no chão com a bike parada
          bike.pontoChao(_v); this.hips.worldToLocal(_v);
          p.hip.rotation.z = 0.32;
        } else {
          bike['pedal' + s].getWorldPosition(_v); this.hips.worldToLocal(_v);
          _v.y += 0.07; _v.z -= 0.05;
        }
        ik2(p.hip, p.kn, _v.y - p.hip.position.y, _v.z - p.hip.position.z, COXA, CANELA, true);
        p.ank.rotation.x = -p.hip.rotation.x - p.kn.rotation.x; // pé paralelo ao pedal
      }
      // braços
      for (const s of ['L', 'R']) {
        const b = B[s];
        bike['mao' + s].getWorldPosition(_v); this.torso.worldToLocal(_v);
        ik2(b.sh, b.el, _v.y - b.sh.position.y, _v.z - b.sh.position.z, BRACO, ANTEBRACO, false);
        b.sh.rotation.z = s === 'L' ? 0.12 : -0.12;
      }
    }
  }
  CV.Humano = Humano;
  CV.COMP = { COXA, CANELA, BRACO, ANTEBRACO };
})();
