/* =====================================================================
   CRAQUE DA VILA — bike.js
   Bicicleta no estilo dos clássicos de mundo aberto:
   · segurar W pedala em ritmo de passeio; TOCAR Shift várias vezes dá
     arrancadas (o ciclista fica em pé nos pedais e a bike balança);
   · Espaço = bunny hop (sobe meio-fio e banco), Q = empinar;
   · rampas lançam a bike (velocidade vertical herdada da rampa),
     pouso torto ou queda alta = tombo; batida forte em parede = tombo.
   O ciclista põe pés nos pedais e mãos no guidão por IK (personagem.js).
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U;

  const BIKES = CV.BIKES = {
    bmx: { nome: 'BMX Vila', cor: '#e63946', cruzeiro: 6.4, max: 11.6, acel: 3.4, pulo: 4.7, roda: 0.3, entre: 0.98, selim: 0.82, guidao: 1.02, preco: 0, manobra: 1, desc: 'Leve e boa de pulo. A primeira bike do craque.' },
    speed: { nome: 'Speed 21v', cor: '#1d4ed8', cruzeiro: 8.2, max: 14.6, acel: 3.1, pulo: 3.8, roda: 0.34, entre: 1.06, selim: 0.94, guidao: 1.0, preco: 380, manobra: 1, desc: 'A mais rápida da vila. Pula menos.' },
    pro: { nome: 'BMX Pro', cor: '#f59e0b', cruzeiro: 7.0, max: 12.9, acel: 3.9, pulo: 5.9, roda: 0.3, entre: 0.98, selim: 0.82, guidao: 1.04, preco: 700, manobra: 2, desc: 'Pulo alto. Manobras pagam o dobro.' },
  };

  const geos = {};
  const geo = (k, f) => geos[k] || (geos[k] = f());
  const cil = (r, h) => geo(`c${r}_${h}`, () => new THREE.CylinderGeometry(r, r, h, 8));
  const caixa = (x, y, z) => geo(`b${x}_${y}_${z}`, () => new THREE.BoxGeometry(x, y, z));
  const toro = (r, t) => geo(`t${r}_${t}`, () => new THREE.TorusGeometry(r, t, 6, 22));
  const _up = new THREE.Vector3(0, 1, 0);
  function tubo(a, b, r, mat) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const m = new THREE.Mesh(cil(r, 1), mat);
    m.scale.y = len; m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(_up, d.normalize());
    m.castShadow = true; return m;
  }

  class Bike {
    constructor(cena, tipo) {
      this.grupo = new THREE.Group(); this.grupo.rotation.order = 'YXZ';
      this.inclina = new THREE.Group(); this.grupo.add(this.inclina);
      this.pivo = new THREE.Group(); this.inclina.add(this.pivo);
      this.corpo = new THREE.Group(); this.pivo.add(this.corpo);
      cena.add(this.grupo);
      Object.assign(this, {
        x: 0, z: 0, y: 0.15, yaw: 0, v: 0, vy: 0, noChao: true, pitch: 0, pitchChao: 0, roll: 0, vira: 0,
        pedivela: 0, giroRoda: 0, impulso: 0, empe: false, pedalando: false, tAr: 0, giroAr: 0, vyChao: 0,
        caida: false, ladoQueda: 1, hop: 0, empinada: 0, tCatraca: 0, apoio: false, ent: { x: 0, z: 0, y: 0.15 },
      });
      this.setTipo(tipo || 'bmx');
    }
    setTipo(tipo) {
      this.tipo = tipo; this.P = BIKES[tipo] || BIKES.bmx;
      while (this.corpo.children.length) this.corpo.remove(this.corpo.children[0]);
      this.monta();
    }
    monta() {
      const P = this.P, R = P.roda, e = P.entre, C = this.corpo;
      const quadro = CV.matCor(P.cor), preto = CV.matCor('#1b1b1b'), metal = CV.matCor('#b9c0c8'), cinza = CV.matCor('#5b6169');
      this.pivo.position.z = -e / 2; C.position.z = e / 2; // empinar gira em volta da roda traseira
      const V = (x, y, z) => new THREE.Vector3(x, y, z);
      const ra = V(0, R, -e / 2), fa = V(0, R, e / 2), bb = V(0, R * 0.98, -0.06);
      const st = V(0, P.selim - 0.07, -e / 2 + 0.3);
      const ht = V(0, P.guidao - 0.14, e / 2 - 0.16), hb = V(0, P.guidao - 0.36, e / 2 - 0.1);
      const t = (a, b, r, m) => C.add(tubo(a, b, r, m));
      t(bb, st, 0.022, quadro); t(bb, hb, 0.027, quadro); t(st, ht, 0.023, quadro);
      for (const s of [-1, 1]) { t(V(s * 0.04, bb.y, bb.z), V(s * 0.06, R, ra.z), 0.014, quadro); t(V(s * 0.035, st.y - 0.04, st.z - 0.02), V(s * 0.06, R, ra.z), 0.013, quadro); }
      const selim = new THREE.Mesh(caixa(0.13, 0.05, 0.27), preto); selim.position.set(0, P.selim, st.z - 0.03); selim.castShadow = true; C.add(selim);
      t(st, V(0, P.selim - 0.02, st.z - 0.02), 0.014, metal);
      this.selimY = P.selim; this.selimZ = st.z - 0.03;
      // guidão: grupo inclinado no eixo da caixa de direção
      const eixo = new THREE.Vector3().subVectors(ht, hb).normalize();
      const dir = new THREE.Group(); dir.position.copy(hb); dir.quaternion.setFromUnitVectors(_up, eixo); C.add(dir);
      this.guidao = new THREE.Group(); dir.add(this.guidao);
      const inv = dir.quaternion.clone().invert();
      const L = p => p.clone().sub(hb).applyQuaternion(inv);
      const tg = (a, b, r, m) => this.guidao.add(tubo(L(a), L(b), r, m));
      tg(hb, ht, 0.03, quadro);
      const topo = V(0, P.guidao + 0.04, ht.z - 0.05); tg(ht, topo, 0.018, metal);
      const yb = P.guidao + 0.07, zb = ht.z - 0.09;
      tg(V(0.3, yb, zb), V(-0.3, yb, zb), 0.016, metal);
      for (const s of [-1, 1]) tg(V(s * 0.19, yb, zb), V(s * 0.31, yb, zb), 0.024, preto);
      for (const s of [-1, 1]) tg(V(s * 0.05, hb.y, hb.z), V(s * 0.06, R, fa.z), 0.016, quadro);
      this.maoL = new THREE.Object3D(); this.maoL.position.copy(L(V(0.25, yb, zb))); this.guidao.add(this.maoL);
      this.maoR = new THREE.Object3D(); this.maoR.position.copy(L(V(-0.25, yb, zb))); this.guidao.add(this.maoR);
      const farol = new THREE.Mesh(caixa(0.07, 0.06, 0.05), CV.matCor('#e8e8e8')); farol.position.copy(L(V(0, P.guidao - 0.06, ht.z + 0.05))); this.guidao.add(farol);
      // feixe do farol (só à noite)
      const cone = new THREE.ConeGeometry(2.4, 10, 16, 1, true); cone.translate(0, -5, 0);
      this.feixe = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
      this.feixe.position.copy(farol.position); this.feixe.rotation.x = -Math.PI / 2 + 0.16; this.feixe.visible = false; this.guidao.add(this.feixe);
      // rodas
      const roda = () => {
        const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
        const pneu = new THREE.Mesh(toro(R - 0.026, 0.03), preto); pneu.rotation.y = Math.PI / 2; pneu.castShadow = true; s.add(pneu);
        const aro = new THREE.Mesh(toro(R - 0.058, 0.011), metal); aro.rotation.y = Math.PI / 2; s.add(aro);
        for (let k = 0; k < 6; k++) { const r = new THREE.Mesh(caixa(0.006, (R - 0.06) * 2, 0.006), metal); r.rotation.x = k / 6 * Math.PI; s.add(r); }
        const cubo = new THREE.Mesh(cil(0.03, 0.11), cinza); cubo.rotation.z = Math.PI / 2; s.add(cubo);
        g.userData.s = s; return g;
      };
      this.rodaT = roda(); this.rodaT.position.copy(ra); C.add(this.rodaT);
      this.rodaF = roda(); this.rodaF.position.copy(L(fa)); this.guidao.add(this.rodaF);
      // pedivela e pedais (alvos do IK)
      this.pedG = new THREE.Group(); this.pedG.position.copy(bb); C.add(this.pedG);
      const coroa = new THREE.Mesh(cil(0.09, 0.012), metal); coroa.rotation.z = Math.PI / 2; coroa.position.x = -0.045; this.pedG.add(coroa);
      for (const [s, sx, sy] of [['R', -1, -1], ['L', 1, 1]]) {
        const braco = new THREE.Group(); braco.position.x = sx * 0.075; this.pedG.add(braco);
        const haste = new THREE.Mesh(caixa(0.02, 0.17, 0.026), metal); haste.position.y = sy * 0.085; braco.add(haste);
        const pedal = new THREE.Group(); pedal.position.set(sx * 0.05, sy * 0.17, 0); braco.add(pedal);
        pedal.add(new THREE.Mesh(caixa(0.095, 0.022, 0.075), cinza));
        this['pedal' + s] = pedal;
      }
      // bagageiro com a caixa de pizza (entregas)
      const rack = new THREE.Mesh(caixa(0.17, 0.016, 0.36), cinza); rack.position.set(0, R * 2 + 0.07, ra.z + 0.04); C.add(rack);
      for (const s of [-1, 1]) t(V(s * 0.06, R, ra.z), V(s * 0.07, R * 2 + 0.06, ra.z + 0.12), 0.008, cinza);
      this.pizza = new THREE.Group(); this.pizza.position.set(0, R * 2 + 0.13, ra.z + 0.02);
      const cx = new THREE.Mesh(caixa(0.42, 0.1, 0.42), CV.matCor('#f4efe6')); cx.castShadow = true; this.pizza.add(cx);
      const tampa = new THREE.Mesh(caixa(0.3, 0.012, 0.3), CV.matCor('#c1121f')); tampa.position.y = 0.056; this.pizza.add(tampa);
      this.pizza.visible = false; C.add(this.pizza);
      this.visual();
    }

    // ponto no chão à esquerda (pé de apoio quando parado)
    pontoChao(v) {
      const lx = Math.cos(this.yaw), lz = -Math.sin(this.yaw), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      return v.set(this.x + lx * 0.36 + fx * 0.05, this.y + 0.02, this.z + lz * 0.36 + fz * 0.05);
    }
    coloca(x, z, yaw) {
      this.x = x; this.z = z; this.yaw = yaw || 0; this.y = CV.mundo.chao(x, z, 5, 0); this.v = 0; this.vy = 0;
      this.noChao = true; this.caida = false; this.roll = -0.14; this.pitch = 0; this.visual();
    }
    derruba(lado) { this.caida = true; this.ladoQueda = lado || (Math.random() < 0.5 ? -1 : 1); this.impulso = 0; this.empe = false; this.pedalando = false; this.empinada = 0; }

    /* ctrl = { acel, freio, vira(-1..1, + = esquerda), toque, segura, pulo, empina } ou null (sem ciclista)
       devolve eventos: { queda, pouso, batida, empinada } */
    atualiza(dt, ctrl, skill) {
      const P = this.P, M = CV.mundo, ev = {};
      const atrito = (v, a) => (Math.abs(v) <= a ? 0 : v - Math.sign(v) * a);
      if (this.caida) {
        this.v = atrito(this.v, 6 * dt);
        this.roll = U.damp(this.roll, this.ladoQueda * 1.4, 9, dt); this.pitch = U.damp(this.pitch, 0, 8, dt);
      }
      if (ctrl && !this.caida) {
        if (ctrl.toque) this.impulso = Math.min(1, this.impulso + 0.27);
        this.impulso = Math.max(ctrl.segura ? 0.36 : 0, this.impulso - 0.55 * dt);
        const pedala = (ctrl.acel || this.impulso > 0.05) && !ctrl.freio;
        const alvo = (P.cruzeiro + (P.max - P.cruzeiro) * this.impulso) * (0.92 + skill * 0.0012);
        if (pedala && this.noChao && this.v < alvo) this.v = Math.min(alvo, this.v + P.acel * (1 + this.impulso * 0.9) * dt);
        else if (this.noChao) this.v = atrito(this.v, (0.32 + 0.011 * this.v * this.v) * dt);
        if (ctrl.freio && this.noChao) this.v = this.v > 0.25 ? Math.max(0, this.v - 8.5 * dt) : Math.max(-1.6, this.v - 2.4 * dt);
        this.pedalando = pedala && this.v > 0.2 && this.noChao;
        this.empe = this.impulso > 0.32 && this.noChao && this.v > 1;
        this.vira = U.damp(this.vira, ctrl.vira, 9, dt);
        this.apoio = Math.abs(this.v) < 0.35 && !ctrl.acel && !ctrl.toque && this.noChao;
      } else if (!this.caida) {
        this.pedalando = this.empe = false; this.impulso = 0; this.vira = U.damp(this.vira, 0, 5, dt); this.apoio = false;
        if (this.noChao) this.v = atrito(this.v, 2.2 * dt);
      }
      const absV = Math.abs(this.v);
      // direção
      if (!this.caida) {
        if (this.noChao) {
          const taxa = 2.3 / (1 + 0.085 * absV) * U.clamp(absV / 1.4, 0.22, 1);
          this.yaw += this.vira * taxa * dt * (this.v < 0 ? -1 : 1);
        } else { const g = this.vira * 3.5 * dt; this.yaw += g; this.giroAr += g; }
      }
      // movimento com colisão
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), e = this.ent;
      e.x = this.x; e.z = this.z; e.y = this.y;
      const res = M.mover(e, fx * this.v * dt, fz * this.v * dt, 0.42, this.noChao ? 0.32 : 0.1);
      if (res.bateu) {
        const nl = Math.hypot(res.nx, res.nz) || 1, nx = res.nx / nl, nz = res.nz / nl;
        const contra = -(fx * nx + fz * nz) * this.v;
        if (contra > 7.5 && ctrl && !this.caida) ev.queda = { forca: contra };
        else if (contra > 1) { this.v *= 0.4; ev.batida = contra; }
      }
      this.x = e.x; this.z = e.z;
      // chão, rampas e voo
      const he = P.entre / 2;
      if (this.noChao) {
        const gF = M.chao(this.x + fx * he, this.z + fz * he, this.y, 0.32), gT = M.chao(this.x - fx * he, this.z - fz * he, this.y, 0.32);
        const g = Math.max(gF, gT), yAntes = this.y;
        if (g >= this.y - 0.26) {
          this.y = g;
          this.vyChao = U.damp(this.vyChao, U.clamp((this.y - yAntes) / Math.max(dt, 1e-4), -4, 9), 16, dt);
          if (gF > this.y - 0.3 && gT > this.y - 0.3) this.pitchChao = -Math.atan2(gF - gT, P.entre);
        } else { // passou da borda: decola com a velocidade vertical da rampa
          this.noChao = false; this.vy = Math.max(0, this.vyChao) * 1.18; this.tAr = 0; this.giroAr = 0; this.saltoHop = false;
        }
        if (ctrl && ctrl.pulo && this.noChao && !this.caida) {
          this.noChao = false; this.vy = P.pulo * (0.86 + skill * 0.003); this.tAr = 0; this.giroAr = 0; this.hop = 0.22; this.saltoHop = true;
          this.pitch = Math.min(this.pitch, this.pitchChao - 0.28);   // o hop sai com a frente levantada
          CV.audio.tocar('pulo', 0.35);
        }
      } else {
        const yAnt = this.y;
        this.vy -= 15 * dt; this.y += this.vy * dt; this.tAr += dt;
        // no ar o nariz acompanha a trajetória (sobe subindo, desce caindo); Q puxa o nariz para cima.
        // W continua sendo "pedalar": se ele também inclinasse a bike, todo hop com W apertado viraria tombo
        const alvoAr = -Math.atan2(this.vy, Math.max(Math.abs(this.v), 4)) * 0.6 + (ctrl && ctrl.empina ? -0.45 : 0);
        this.pitch = U.damp(this.pitch, alvoAr, 3.2, dt);
        // procura o chão a partir da altura ANTES do passo: caindo a 9 m/s a bike desce 0,15 por quadro
        // e atravessaria pisos finos (calçada, pista de skate) se usasse a altura nova
        const gF = M.chao(this.x + fx * he, this.z + fz * he, yAnt, 0.05), gT = M.chao(this.x - fx * he, this.z - fz * he, yAnt, 0.05);
        const g = Math.max(gF, gT);
        if (this.y <= g) {
          const inc = -Math.atan2(gF - gT, P.entre), erro = Math.abs(this.pitch - inc);
          this.y = g; this.noChao = true; this.vyChao = 0; this.pitchChao = inc;
          if (ctrl && !this.caida && (erro > 0.85 || this.vy < -12.5)) ev.queda = { forca: 8 };
          else if (this.tAr > 0.25) { ev.pouso = { tAr: this.tAr, giro: this.giroAr, vy: this.vy, hop: !!this.saltoHop }; CV.audio.tocar('aterrissa', U.clamp(-this.vy / 8, 0.3, 1)); }
          this.vy = 0;
        }
      }
      // empinar
      if (ctrl && ctrl.empina && this.noChao && absV > 1.5 && !this.caida) { this.empinada += dt; ev.empinada = this.empinada; } else this.empinada = 0;
      this.hop = Math.max(0, this.hop - dt);
      if (this.noChao && !this.caida) {
        const alvoP = this.pitchChao + (this.empinada > 0 ? -0.6 : 0) + (this.hop > 0 ? -0.32 : 0);
        this.pitch = U.damp(this.pitch, alvoP, this.empinada > 0 ? 5 : 14, dt);
      }
      // inclinação lateral (curva, balanço em pé, descanso)
      if (!this.caida) {
        let alvoR = -this.vira * U.clamp(absV / 7, 0, 1) * 0.42 + (this.empe ? Math.sin(this.pedivela) * 0.11 : 0);
        if (!ctrl) alvoR = -0.14; else if (this.apoio) alvoR = -0.12; // tomba para o lado do pé no chão
        this.roll = U.damp(this.roll, alvoR, 8, dt);
      }
      // rodas, pedivela, catraca
      this.giroRoda += this.v / P.roda * dt;
      if (this.pedalando) this.pedivela += this.v / P.roda / 2.3 * dt + (this.empe ? 1.5 * dt : 0);
      if (!this.pedalando && absV > 1 && this.noChao && ctrl) { this.tCatraca -= dt * absV; if (this.tCatraca <= 0) { this.tCatraca = 0.8; CV.audio.tocar('catraca', 0.7); } }
      this.feixe.visible = !!ctrl && (CV.mundo.noite || 0) > 0.45;
      this.visual();
      return ev;
    }
    visual() {
      const caidaY = this.caida ? Math.abs(this.roll) / 1.4 * 0.16 : 0;
      this.grupo.position.set(this.x, this.y + caidaY, this.z); this.grupo.rotation.set(0, this.yaw, 0);
      this.inclina.rotation.z = this.roll; this.pivo.rotation.x = this.pitch;
      this.rodaT.userData.s.rotation.x = this.giroRoda; this.rodaF.userData.s.rotation.x = this.giroRoda;
      this.guidao.rotation.y = this.vira * 0.45 * U.clamp(1.4 - Math.abs(this.v) / 10, 0.4, 1);
      this.pedG.rotation.x = this.pedivela; this.pedalL.rotation.x = -this.pedivela; this.pedalR.rotation.x = -this.pedivela;
    }
  }
  CV.Bike = Bike;
})();
