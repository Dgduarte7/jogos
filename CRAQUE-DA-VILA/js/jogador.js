/* =====================================================================
   CRAQUE DA VILA — jogador.js
   Controle do jogador no mundo aberto (a pé, montando, na bike, caído)
   e a câmera em terceira pessoa (mouse/toque, volta sozinha para trás
   da bike, não atravessa prédio, treme em batidas).
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U, I = CV.input;
  const J = CV.jogador = {
    estado: 'pe', x: 0, z: 0, y: 0.15, vy: 0, yaw: Math.PI, vx: 0, vz: 0, vel: 0, noChao: true, folego: 1,
    visivel: true, naBike: false, yawMov: Math.PI, humano: null, bike: null, ent: { x: 0, z: 0, y: 0 },
    tEstado: 0, bloqueado: false, bikeSolta: false, fase: '', ang: 0, ultimoPasso: 0,
  };
  const NEUTRO = { acel: false, freio: true, vira: 0, toque: false, segura: false, pulo: false, empina: false };

  /* ---------------- criação ---------------- */
  J.vestir = visual => {
    const cena = CV.main.cena;
    const antigo = J.humano;
    const h = new CV.Humano(visual);
    if (antigo) { antigo.root.parent && antigo.root.parent.remove(antigo.root); }
    J.humano = h; cena.add(h.root);
    if (J.estado === 'bike' && J.bike) J.bike.corpo.add(h.root);
    J.poseAtual();
  };
  J.cria = (visual, tipoBike) => {
    J.vestir(visual);
    J.bike = new CV.Bike(CV.main.cena, tipoBike || 'bmx');
    const v = CV.mundo.vagaBike; J.bike.coloca(v.x, v.z, v.yaw);
  };
  J.coloca = (x, z, yaw) => {
    if (J.estado === 'bike' || J.estado === 'montando') { CV.main.cena.attach(J.humano.root); }
    J.estado = 'pe'; J.x = x; J.z = z; J.y = CV.mundo.chao(x, z, 5, 0); J.vx = J.vz = J.vy = 0; J.noChao = true;
    J.yaw = yaw != null ? yaw : J.yaw; J.yawMov = J.yaw; J.humano.acao = null; J.poseAtual();
  };
  J.poseAtual = () => {
    const r = J.humano.root;
    if (J.estado === 'pe') { r.position.set(J.x, J.y, J.z); r.rotation.set(0, J.yaw, 0); }
  };
  J.mostra = b => { J.visivel = b; J.humano.root.visible = b; };

  /* ---------------- bike: montar e descer ---------------- */
  function montar() {
    const b = J.bike, h = J.humano;
    if (b.caida) { b.caida = false; }
    b.grupo.updateMatrixWorld(true);
    b.corpo.attach(h.root);
    J.montaIni = h.root.position.clone(); J.montaRotY = h.root.rotation.y;
    J.estado = 'montando'; J.tEstado = 0; J.naBike = true;
  }
  function desmontar(pulando) {
    const b = J.bike, h = J.humano;
    CV.main.cena.attach(h.root);
    const lx = Math.cos(b.yaw), lz = -Math.sin(b.yaw), fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    J.naBike = false;
    if (pulando) {
      J.x = b.x + lx * 0.5; J.z = b.z + lz * 0.5; J.y = b.y + 0.3; J.yaw = b.yaw;
      J.bikeSolta = true;
      J.cair(fx * b.v * 0.75 + lx * 1.5, fz * b.v * 0.75 + lz * 1.5, 2.5, true);
      return;
    }
    J.x = b.x + lx * 0.7; J.z = b.z + lz * 0.7; J.y = b.y; J.yaw = b.yaw; J.vx = J.vz = 0;
    const e = J.ent; e.x = J.x; e.z = J.z; e.y = J.y; CV.mundo.mover(e, 0, 0, 0.32, 0.45); J.x = e.x; J.z = e.z;
    J.estado = 'pe'; J.poseAtual();
  }
  J.desmontaAgora = () => { if (J.estado === 'bike' || J.estado === 'montando') desmontar(false); };
  // já começa pedalando (testes e ?bike)
  J.montarAgora = () => {
    if (J.estado === 'bike') return;
    const b = J.bike; b.caida = false; b.corpo.add(J.humano.root);
    J.estado = 'bike'; J.naBike = true; J.x = b.x; J.z = b.z; J.y = b.y; J.yaw = J.yawMov = b.yaw;
    b.grupo.updateMatrixWorld(true); J.humano.poseBike(b, false, true);
  };

  /* ---------------- tombo ---------------- */
  const _c = new THREE.Vector3(), _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _w = new THREE.Vector3();
  J.cair = (vx, vz, vy, jaSolto) => {
    const h = J.humano;
    if (!jaSolto && (J.estado === 'bike' || J.estado === 'montando')) {
      h.root.getWorldPosition(_w);
      CV.main.cena.attach(h.root);
      J.bike.derruba(Math.random() < 0.5 ? -1 : 1); J.bike.v *= 0.5;
      J.x = _w.x; J.z = _w.z; J.y = Math.max(J.bike.y, _w.y);
      J.naBike = false;
    }
    J.estado = 'caido'; J.tEstado = 0; J.fase = 'rola'; J.vx = vx; J.vz = vz; J.vy = vy; J.noChao = false;
    if (Math.hypot(vx, vz) > 0.5) J.yaw = Math.atan2(vx, vz);
    J.ang = 0;
    h.faz('rolando', 9, { segura: true });
    CV.audio.tocar('queda', 0.9); CV.cam.treme(0.7);
    CV.carreira && CV.carreira.tombo();
  };
  // gira o corpo em volta do centro (cy,cz no espaço do boneco): bolinha na cambalhota, reto deitado
  function poseQueda(ang, alt, mistura = 1) {
    const h = J.humano;
    _eu.set(ang, J.yaw, 0, 'YXZ');
    _c.set(0, U.lerp(0.95, 1.02, mistura), U.lerp(0, 0.22, mistura)).applyEuler(_eu);
    h.root.rotation.copy(_eu);
    h.root.position.set(J.x - _c.x, J.y + alt - _c.y, J.z - _c.z);
  }
  function atualizaCaido(dt) {
    const h = J.humano; J.tEstado += dt;
    const e = J.ent; e.x = J.x; e.z = J.z; e.y = J.y;
    CV.mundo.mover(e, J.vx * dt, J.vz * dt, 0.3, 0.45); J.x = e.x; J.z = e.z;
    if (!J.noChao) J.vy -= 20 * dt;
    J.y += J.vy * dt;
    const g = CV.mundo.chao(J.x, J.z, J.y, 0.45);
    if (J.y <= g) { J.y = g; if (J.vy < -4) { J.vy = -J.vy * 0.28; J.noChao = false; } else { J.vy = 0; J.noChao = true; } }
    if (J.noChao) { const f = Math.exp(-3.8 * dt); J.vx *= f; J.vz *= f; }
    const vel = Math.hypot(J.vx, J.vz);
    if (J.fase === 'rola') {
      J.ang += dt * (5 + vel * 0.9);
      poseQueda(J.ang, 0.5, 1);
      h.anima(dt, 0, true);
      if (vel < 1.1 && J.noChao && J.tEstado > 0.5) { J.fase = 'deita'; J.tFase = 0; J.alvoAng = -Math.PI / 2 + Math.round((J.ang + Math.PI / 2) / U.TAU) * U.TAU; h.faz('deitado', 9, { segura: true }); }
    } else if (J.fase === 'deita') {
      J.tFase += dt; J.ang = U.damp(J.ang, J.alvoAng, 10, dt);
      poseQueda(J.ang, U.damp(0.5, 0.14, 1, J.tFase * 4), U.clamp(1 - J.tFase / 0.3, 0, 1));
      h.anima(dt, 0, true);
      if (J.tFase > 1.0) { J.fase = 'levanta'; J.tFase = 0; J.angIni = J.ang; h.faz('levanta', 0.6); }
    } else {
      J.tFase += dt; const k = U.clamp(J.tFase / 0.6, 0, 1);
      const alvo0 = Math.round(J.angIni / U.TAU) * U.TAU;
      J.ang = U.lerp(J.angIni, alvo0, U.smooth(k));
      poseQueda(J.ang, U.lerp(0.14, 0.95, U.smooth(k)), 0);
      h.anima(dt, 0, true);
      if (k >= 1) { J.estado = 'pe'; J.vx = J.vz = 0; h.acao = null; J.poseAtual(); }
    }
  }

  /* ---------------- carros ---------------- */
  function bateuCarro(hit, naBike) {
    const c = hit.c, b = J.bike;
    const vjx = naBike ? Math.sin(b.yaw) * b.v : J.vx, vjz = naBike ? Math.cos(b.yaw) * b.v : J.vz;
    const vcx = hit.fx * c.v, vcz = hit.fz * c.v;
    const rel = Math.hypot(vjx - vcx, vjz - vcz);
    const carroVeio = c.v > 4 && hit.lz > 0;          // você estava na frente de um carro andando
    if (rel > 6.5 || carroVeio) {
      c.susto = 1.6; c.v *= 0.25; CV.audio.tocar('buzina', 0.9);
      const lado = Math.sign(hit.lx) || 1, sx = hit.rx * lado * 1.6, sz = hit.rz * lado * 1.6;
      // atropelado: vai na direção do carro; batendo num carro: volta para trás e para o lado
      if (carroVeio) J.cair(vcx * 0.8 + vjx * 0.2 + sx, vcz * 0.8 + vjz * 0.2 + sz, 3.2);
      else J.cair(-vjx * 0.3 + sx, -vjz * 0.3 + sz, 3.6);
      return true;
    }
    // empurra para fora do carro pelo lado de menor penetração
    const px = hit.hx - Math.abs(hit.lx), pz = hit.hz - Math.abs(hit.lz);
    let dx, dz;
    if (px < pz) { const s = Math.sign(hit.lx) || 1; dx = hit.rx * s * px; dz = hit.rz * s * px; }
    else { const s = Math.sign(hit.lz) || 1; dx = hit.fx * s * pz; dz = hit.fz * s * pz; }
    if (naBike) { b.x += dx; b.z += dz; b.v *= 0.6; } else { J.x += dx; J.z += dz; }
    return false;
  }

  /* ---------------- a pé ---------------- */
  function atualizaPe(dt) {
    const h = J.humano, ax = J.bloqueado ? { x: 0, y: 0 } : I.eixo(), cam = CV.cam;
    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), rx = -Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
    let dx = fx * ax.y + rx * ax.x, dz = fz * ax.y + rz * ax.x;
    const mag = Math.min(1, Math.hypot(dx, dz));
    const atr = CV.carreira.atr();
    const querCorrer = !J.bloqueado && I.correr() && mag > 0.1;
    if (querCorrer && J.folego > 0.02) J.folego = Math.max(0, J.folego - dt * (0.16 - atr.folego * 0.0011));
    else J.folego = Math.min(1, J.folego + dt * (0.12 + atr.folego * 0.002));
    const correndo = querCorrer && J.folego > 0.02;
    const vmax = mag * (correndo ? 5.4 + atr.velocidade * 0.026 : 2.4);
    if (mag > 0.05) J.yaw = U.dampAng(J.yaw, Math.atan2(dx, dz), 11, dt);
    J.yawMov = J.yaw;
    const tvx = mag > 0.05 ? dx / mag * vmax : 0, tvz = mag > 0.05 ? dz / mag * vmax : 0;
    const k = J.noChao ? 10 : 1.5;
    J.vx = U.damp(J.vx, tvx, k, dt); J.vz = U.damp(J.vz, tvz, k, dt);
    if (!J.bloqueado && I.hit('Space') && J.noChao) { J.vy = 6.2; J.noChao = false; CV.audio.tocar('pulo', 0.35); }
    const e = J.ent; e.x = J.x; e.z = J.z; e.y = J.y;
    CV.mundo.mover(e, J.vx * dt, J.vz * dt, 0.32, J.noChao ? 0.45 : 0.1);
    J.x = e.x; J.z = e.z;
    const hit = CV.transito.colisao(J.x, J.z, 0.32);
    if (hit && bateuCarro(hit, false)) return;
    const g = CV.mundo.chao(J.x, J.z, J.y, J.noChao ? 0.45 : 0.05);
    if (J.noChao) {
      if (g < J.y - 0.55) { J.noChao = false; J.vy = 0; }
      else J.y = U.damp(J.y, g, 28, dt);
    } else {
      J.vy -= 20 * dt; J.y += J.vy * dt;
      if (J.y <= g) { J.y = g; J.vy = 0; J.noChao = true; }
    }
    J.vel = Math.hypot(J.vx, J.vz);
    h.anima(dt, J.vel, J.noChao);
    h.root.position.set(J.x, J.y, J.z); h.root.rotation.set(0, J.yaw, 0);
    // passos
    const p = Math.floor(h.fase / Math.PI);
    if (p !== J.ultimoPasso) { J.ultimoPasso = p; if (J.noChao && J.vel > 0.5) CV.audio.tocar('passo', J.vel > 4 ? 0.9 : 0.5); }
  }

  /* ---------------- na bike ---------------- */
  function atualizaBike(dt) {
    const b = J.bike, ax = I.eixo();
    const ctrl = J.bloqueado ? NEUTRO : { acel: ax.y > 0.3, freio: ax.y < -0.3, vira: -ax.x, toque: I.tocouCorrer(), segura: I.correr(), pulo: I.hit('Space'), empina: I.down('KeyQ') };
    const S = CV.carreira.S;
    const ev = b.atualiza(dt, ctrl, S.bikeSkill);
    J.x = b.x; J.z = b.z; J.y = b.y; J.yaw = b.yaw; J.yawMov = b.yaw; J.vel = Math.abs(b.v);
    const hit = CV.transito.colisao(b.x, b.z, 0.45);
    if (hit && bateuCarro(hit, true)) return;
    if (ev.queda) { J.cair(Math.sin(b.yaw) * b.v * 0.8, Math.cos(b.yaw) * b.v * 0.8, 3); return; }
    if (ev.pouso) CV.carreira.manobra(ev.pouso, b.P.manobra);
    if (ev.empinada) CV.carreira.empinada(ev.empinada, b.P.manobra);
    if (ev.batida > 3) CV.cam.treme(0.3);
    if (!J.bloqueado && I.hit('KeyH')) CV.audio.tocar('sino', 0.8);
    b.grupo.updateMatrixWorld(true);
    J.humano.poseBike(b, b.empe, b.apoio);
    CV.carreira.pedalou(J.vel * dt);
  }
  J.onAtropelo = () => { if (J.bike && J.naBike) J.bike.v *= 0.55; CV.cam.treme(0.2); };

  /* ---------------- atualização principal ---------------- */
  J.atualiza = dt => {
    const b = J.bike;
    switch (J.estado) {
      case 'pe': atualizaPe(dt); break;
      case 'montando': {
        J.tEstado += dt; const k = U.clamp(J.tEstado / 0.32, 0, 1);
        b.atualiza(dt, NEUTRO, CV.carreira.S.bikeSkill);
        b.grupo.updateMatrixWorld(true);
        J.humano.poseBike(b, false, true);
        const alvo = J.humano.root.position.clone();
        J.humano.root.position.lerpVectors(J.montaIni, alvo, U.smooth(k));
        J.humano.root.rotation.y = J.montaRotY + U.angDiff(J.montaRotY, 0) * U.smooth(k);   // gira pelo lado mais curto
        J.x = b.x; J.z = b.z; J.y = b.y; J.vel = 0;
        if (k >= 1) J.estado = 'bike';
        break;
      }
      case 'bike': atualizaBike(dt); break;
      case 'caido': atualizaCaido(dt); break;
    }
    // bike sem ninguém: anda até parar e tomba se você pulou dela
    if (b && J.estado !== 'bike' && J.estado !== 'montando') {
      b.atualiza(dt, null, 0);
      if (J.bikeSolta && Math.abs(b.v) < 1.2) { b.derruba(); J.bikeSolta = false; }
    }
    if (!J.bloqueado) interacoes();
  };

  function interacoes() {
    const b = J.bike, C = CV.carreira;
    let txt = null;
    if (J.estado === 'pe') {
      const db = b ? Math.hypot(b.x - J.x, b.z - J.z) : 99;
      const lugar = C.lugarPerto(J.x, J.z, 1.8);
      if (lugar) { txt = 'E · ' + lugar.nome; if (I.hit('KeyE')) { CV.ui.prompt(null); C.abrirLugar(lugar); return; } }
      else if (db < 2.3) txt = b.caida ? 'F · Levantar a bike' : 'F · Subir na bike';
      if (db < 2.3 && I.hit('KeyF')) montar();
    } else if (J.estado === 'bike') {
      const lugar = C.lugarPerto(J.x, J.z, 2.8);
      if (lugar) { txt = 'E · ' + lugar.nome; if (I.hit('KeyE')) { CV.ui.prompt(null); C.abrirLugar(lugar); return; } }
      if (I.hit('KeyF')) desmontar(J.bike.v > 4.5);
    }
    if (I.hit('KeyR')) CV.ui.aviso(CV.audio.radio.proxima(), 1800);
    CV.ui.prompt(txt);
  }

  /* =====================================================================
     CÂMERA
     ===================================================================== */
  const cam = CV.cam = { yaw: Math.PI, pitch: 0.3, dist: 4.4, tLook: 9, tremor: 0, modo: 'livre', ext: null, alvo: new THREE.Vector3(), alvoY: 1.6, pos: new THREE.Vector3() };
  cam.treme = v => { cam.tremor = Math.max(cam.tremor, v); };
  cam.atras = () => { cam.yaw = J.yawMov; cam.pitch = 0.28; cam.tLook = 9; };
  cam.atualiza = (dt, camera) => {
    if (cam.modo === 'externo' && cam.ext) cam.ext(dt, camera);
    else {
      const L = I.look;
      if (L.dx || L.dy) { cam.yaw -= L.dx * 0.0032; cam.pitch = U.clamp(cam.pitch + L.dy * 0.0026, -0.25, 1.25); cam.tLook = 0; }
      else cam.tLook += dt;
      const naBike = J.estado === 'bike';
      if (J.vel > 1 && cam.tLook > (naBike ? 0.45 : 1.4)) cam.yaw = U.dampAng(cam.yaw, J.yawMov, naBike ? 2.4 : 0.9, dt);
      if (cam.tLook > 2.5) cam.pitch = U.damp(cam.pitch, naBike ? 0.24 : 0.28, 1.2, dt);
      cam.dist = U.damp(cam.dist, naBike ? 5.0 + U.clamp(J.vel, 0, 14) * 0.13 : 4.4, 3, dt);
      const altAlvo = naBike ? 1.5 : J.estado === 'caido' ? 0.9 : 1.55;
      cam.alvoY = U.damp(cam.alvoY, J.y + altAlvo, 12, dt);
      cam.alvo.set(J.x, cam.alvoY, J.z);
      const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      let d = cam.dist;
      for (let s = 0.6; s <= d; s += 0.35) {
        if (CV.mundo.solido(cam.alvo.x - fx * s * cp, cam.alvo.y + s * sp, cam.alvo.z - fz * s * cp)) { d = Math.max(0.6, s - 0.45); break; }
      }
      cam.pos.set(cam.alvo.x - fx * d * cp, Math.max(cam.alvo.y + d * sp, 0.4), cam.alvo.z - fz * d * cp);
      camera.position.copy(cam.pos); camera.lookAt(cam.alvo);
      const fovAlvo = 62 + (naBike ? U.clamp((J.vel - 6) * 1.5, 0, 13) : 0);
      if (Math.abs(camera.fov - fovAlvo) > 0.05) { camera.fov = U.damp(camera.fov, fovAlvo, 3, dt); camera.updateProjectionMatrix(); }
    }
    if (cam.tremor > 0) {
      const a = cam.tremor * 0.14;
      camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; camera.position.z += (Math.random() - 0.5) * a;
      cam.tremor = Math.max(0, cam.tremor - dt * 2);
    }
  };
})();
