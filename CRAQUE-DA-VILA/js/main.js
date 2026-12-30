/* =====================================================================
   CRAQUE DA VILA — main.js
   Renderer e qualidade (alta/média/baixa + resolução dinâmica), tela
   título com a cidade ao vivo, criação do craque com prévia 3D, laço do
   jogo, pausa, salvar, ganchos de teste (window.G) e parâmetros de URL:
   ?auto ?mudo ?bike ?hora=17 ?lugar=loja ?partida=campo|estadio|arena|final
   ?treino=finalizacao|cones ?embaix ?qual=alta|media|baixa ?captura
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U, I = CV.input;
  const Q = new URLSearchParams(location.search);
  const MAIN = CV.main = {};
  const QUAL = {
    alta: { nome: 'Alta', dpr: 1.5, sombras: true, sombraTam: 2048, sombraArea: 70 },
    media: { nome: 'Média', dpr: 1.0, sombras: true, sombraTam: 1024, sombraArea: 55 },
    baixa: { nome: 'Baixa', dpr: 0.75, sombras: false, sombraTam: 512, sombraArea: 40 },
  };
  const ORDEM_Q = ['alta', 'media', 'baixa'];
  let qualId = 'media', qual = QUAL.media, renderer, cena, camera, estado = 'carregando', tempo = 0, escalaDin = 1, fps = 0;
  let J, P, C, M, T, dbg = () => {};
  const camAlvo = new THREE.Vector3();
  const $ = id => document.getElementById(id);

  /* ---------------- erros visíveis ---------------- */
  function mostraErro(msg) {
    let e = $('erro');
    if (!e) { e = document.createElement('div'); e.id = 'erro'; document.body.appendChild(e); }
    e.textContent = 'Algo deu errado: ' + msg + '  ·  aperte F3 e mande um print';
    e.hidden = false;
  }
  addEventListener('error', e => mostraErro(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
  addEventListener('unhandledrejection', e => mostraErro('promessa: ' + ((e.reason && e.reason.message) || e.reason)));

  /* ---------------- qualidade ---------------- */
  function detectaQualidade(gl) {
    const pedido = Q.get('qual'); if (QUAL[pedido]) return pedido;
    const salvo = U.store.get('cv-qual', null); if (QUAL[salvo]) return salvo;
    if (I.toque) return 'baixa';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      if (/intel|swiftshader|llvmpipe|mali|adreno|powervr/i.test(r)) return 'media';
    } catch (e) { /* sem info: segue */ }
    return 'alta';
  }
  function aplicaQualidade(id) {
    qualId = id; qual = QUAL[id];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, qual.dpr) * escalaDin);
    renderer.setSize(innerWidth, innerHeight, false);
    if (M && M.sol) {
      const mudouSombra = renderer.shadowMap.enabled !== qual.sombras;
      renderer.shadowMap.enabled = qual.sombras; M.sol.castShadow = qual.sombras;
      M.sol.shadow.mapSize.set(qual.sombraTam, qual.sombraTam);
      if (M.sol.shadow.map) { M.sol.shadow.map.dispose(); M.sol.shadow.map = null; }
      const sc = M.sol.shadow.camera; sc.left = -qual.sombraArea; sc.right = qual.sombraArea; sc.top = qual.sombraArea; sc.bottom = -qual.sombraArea; sc.updateProjectionMatrix();
      if (mudouSombra) cena.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
    }
  }
  MAIN.qualNome = () => qual.nome;
  MAIN.trocaQualidade = () => { const id = ORDEM_Q[(ORDEM_Q.indexOf(qualId) + 1) % 3]; U.store.set('cv-qual', id); escalaDin = 1; aplicaQualidade(id); atualizaBotoesTitulo(); };

  /* ---------------- montagem ---------------- */
  function boot() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('captura') });
    const canvas = renderer.domElement; canvas.id = 'tela'; $('jogo').appendChild(canvas);
    qualId = detectaQualidade(renderer.getContext()); qual = QUAL[qualId];
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = qual.sombras; renderer.shadowMap.type = THREE.PCFShadowMap;
    cena = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1400);
    Object.assign(MAIN, { cena, camera, renderer });
    aplicaQualidade(qualId);
    J = CV.jogador; P = CV.partida; C = CV.carreira; M = CV.mundo; T = CV.transito;
    M.build(cena, qual);
    T.build(cena);
    J.visivel = false;
    CV.ui.init($('hud'));
    I.ligaMouse(canvas);
    if (I.toque) { I.ligaToque($('toque')); document.body.classList.add('toque'); }
    dbg = I.painelDebug(() => `estado ${estado} · ${fps} fps · dpr ${renderer.getPixelRatio().toFixed(2)} · ${qual.nome} · draws ${renderer.info.render.calls}\nJ ${J.estado} x ${J.x.toFixed(1)} z ${J.z.toFixed(1)} vel ${J.vel.toFixed(1)}${J.bike ? ' · bike ' + J.bike.v.toFixed(1) + (J.bike.noChao ? '' : ' (ar)') : ''}\n${P.ativo ? JSON.stringify(P.estado()) : ''}`);
    C.antesDeSalvar = () => {
      if (!J.humano) return;
      C.S.pos = P.ativo ? Object.assign({}, P.volta) : { x: J.x, z: J.z, yaw: J.yaw };
      if (J.bike) C.S.posBike = { x: J.bike.x, z: J.bike.z, yaw: J.bike.yaw };
    };
    // eventos de janela
    addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
    const gesto = () => { CV.audio.init(); };
    addEventListener('pointerdown', gesto); addEventListener('keydown', gesto);
    canvas.addEventListener('click', () => { if (estado === 'jogo' && !CV.ui.pausado && !CV.ui.aberto && !CV.ui.mapaAberto) I.travar(canvas); });
    document.addEventListener('pointerlockchange', () => {
      // Esc com o mouse travado: o navegador solta a trava e engole a tecla → abre a pausa
      if (!document.pointerLockElement && estado === 'jogo' && !CV.ui.aberto && !CV.ui.mapaAberto && !CV.ui.pausado && performance.now() - (I.tDestravar || 0) > 400) CV.ui.pausa(true);
    });
    addEventListener('keydown', teclasGlobais);
    addEventListener('beforeunload', () => { if (estado === 'jogo') C.salvar(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && estado === 'jogo') { C.salvar(); if (!CV.ui.aberto) CV.ui.pausa(true); } });
    ligaTelas();
    // compila os shaders antes do primeiro quadro (evita engasgo)
    camera.position.set(0, 80, 160); camera.lookAt(0, 0, 0);
    try { renderer.compile(cena, camera); } catch (e) { /* ok */ }
  }

  function teclasGlobais(e) {
    if (e.code === 'Escape') {
      if (estado !== 'jogo') { if (estado === 'novo') titulo(); return; }
      if (CV.ui.mapaAberto) CV.ui.mapa(false);
      else if (CV.ui.aberto) { if (!CV.ui.painelFixo) CV.ui.fechaPainel(); }
      else CV.ui.pausa(!CV.ui.pausado);
      e.preventDefault();
    } else if (e.code === 'KeyM' && estado === 'jogo' && !P.ativo && !CV.ui.pausado && !CV.ui.aberto) CV.ui.mapa();
  }

  /* ---------------- telas: título, novo craque, ajuda ---------------- */
  const PELES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5a3b', '#5a3825'];
  const CABELOS = [['Curto', 0], ['Black power', 1], ['Moicano', 2]];
  const CORES_CAB = ['#17110d', '#3b2416', '#6b4423', '#c9a15b', '#d94f2a'];
  const novoCraque = { nome: 'CRAQUE', numero: 10, visual: { pele: '#8d5a3b', cabelo: '#17110d', tipoCabelo: 0 } };
  function ligaTelas() {
    const sw = (box, cores, chave) => {
      box.innerHTML = cores.map(c => `<button style="background:${c}" data-v="${c}" aria-label="${c}"></button>`).join('');
      box.onclick = e => { const b = e.target.closest('button'); if (!b) return; novoCraque.visual[chave] = b.dataset.v; marca(box, b); prevVisual(); };
      marca(box, box.querySelector(`[data-v="${novoCraque.visual[chave]}"]`));
    };
    const marca = (box, b) => { box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); CV.audio.tocar('clique', 0.7); };
    sw($('n-pele'), PELES, 'pele'); sw($('n-cabcor'), CORES_CAB, 'cabelo');
    const cab = $('n-cab');
    cab.innerHTML = CABELOS.map(([n, v]) => `<button data-v="${v}">${n}</button>`).join('');
    cab.onclick = e => { const b = e.target.closest('button'); if (!b) return; novoCraque.visual.tipoCabelo = +b.dataset.v; marca(cab, b); prevVisual(); };
    marca(cab, cab.querySelector('[data-v="0"]'));
    $('n-nome').oninput = e => { novoCraque.nome = e.target.value.trim().toUpperCase().slice(0, 11) || 'CRAQUE'; };
    $('n-nome').onchange = prevVisual;
    $('n-num').oninput = e => { novoCraque.numero = U.clamp(parseInt(e.target.value, 10) || 10, 1, 99); };
    $('n-num').onchange = prevVisual;
    $('n-voltar').onclick = () => titulo();
    $('n-ok').onclick = () => { CV.audio.init(); C.apagar(); comeca(null, novoCraque); };
    $('t-cont').onclick = () => { CV.audio.init(); const s = C.carregar(); if (s) comeca(s, null); };
    $('t-novo').onclick = () => { CV.audio.init(); telaNovo(); };
    $('t-ajuda').onclick = () => { $('ajuda').hidden = false; };
    $('ajuda-x').onclick = () => { $('ajuda').hidden = true; };
    $('t-som').onclick = () => { CV.audio.init(); CV.audio.setMudo(!CV.audio.mudo); atualizaBotoesTitulo(); };
    $('t-qual').onclick = () => MAIN.trocaQualidade();
    // toque: mapa e pausa são botões diretos (não passam pelo teclado)
    $('tq-mapa').onclick = () => { if (estado === 'jogo' && !P.ativo && !CV.ui.pausado && !CV.ui.aberto) CV.ui.mapa(); };
    $('tq-pausa').onclick = () => { if (estado === 'jogo' && !CV.ui.aberto) CV.ui.pausa(!CV.ui.pausado); };
  }
  function atualizaBotoesTitulo() {
    $('t-cont').hidden = !C.carregar();
    $('t-som').textContent = CV.audio.mudo ? '🔇 Som desligado' : '🔊 Som ligado';
    $('t-qual').textContent = 'Gráficos: ' + qual.nome;
    $('n-ok').textContent = C.carregar() ? 'Começar (apaga a carreira salva)' : 'Começar';
  }
  function mostraTela(id) {
    for (const t of ['titulo', 'novo', 'carregando']) $(t).hidden = t !== id;
    $('hud').hidden = id !== null; $('toque').hidden = !(id === null && I.toque);
  }
  function titulo() {
    if (estado === 'jogo') { if (P.ativo) P.sair(); C.salvar(); }
    estado = 'titulo'; CV.ui.pausa(false); I.destravar();
    if (CV.ui.aberto) CV.ui.fechaPainel();
    if (CV.ui.mapaAberto) CV.ui.mapa(false);
    if (J.humano) J.mostra(false); if (J.bike) J.bike.grupo.visible = true;
    J.visivel = false;
    mostraTela('titulo'); atualizaBotoesTitulo();
    const h1 = document.querySelector('#titulo h1');
    h1.classList.remove('is-in'); void h1.offsetWidth; h1.classList.add('is-in');
    document.querySelector('#titulo .mask-line').classList.add('is-in');
  }
  MAIN.titulo = titulo;
  function telaNovo() {
    estado = 'novo'; mostraTela('novo'); atualizaBotoesTitulo();
    $('n-nome').value = novoCraque.nome; $('n-num').value = novoCraque.numero;
    prevVisual();
  }
  function visualNovo() {
    const k = C.CLUBES.vila.cores;
    return Object.assign({}, novoCraque.visual, { camisa: k.camisa, detalhe: k.detalhe, calcao: k.calcao, meiao: k.meiao, numCor: k.numCor, numero: novoCraque.numero, nome: novoCraque.nome });
  }
  function prevVisual() {
    if (!J.humano) J.cria(visualNovo(), 'bmx'); else J.vestir(visualNovo());
    const s = M.spawn; J.coloca(s.x, s.z, 0); J.mostra(true);
  }

  /* ---------------- começar / continuar carreira ---------------- */
  function comeca(salvo, opcoes) {
    C.init(salvo);
    if (opcoes) { C.S.nome = opcoes.nome; C.S.numero = opcoes.numero; C.S.visual = Object.assign({}, opcoes.visual); }
    if (Q.get('hora')) C.S.min = U.clamp(parseFloat(Q.get('hora')), 0, 23.9) * 60;
    if (!J.humano) J.cria(C.visual(), C.S.bike); else { J.vestir(C.visual()); J.bike.setTipo(C.S.bike); }
    const pos = C.S.pos || M.spawn, pb = C.S.posBike || M.vagaBike;
    J.coloca(pos.x, pos.z, pos.yaw); J.bike.coloca(pb.x, pb.z, pb.yaw); J.bike.pizza.visible = false;
    J.mostra(true); J.visivel = true; J.bloqueado = false;
    CV.cam.modo = 'livre'; CV.cam.yaw = J.yaw; CV.cam.atras(); camera.fov = 62; camera.updateProjectionMatrix();
    estado = 'jogo'; mostraTela(null);
    C.comecar(!salvo);
    if (Q.has('bike')) { J.bike.coloca(J.x, J.z, J.yaw); J.montarAgora(); }
    const lg = Q.get('lugar') && M.lugares.find(l => l.id === Q.get('lugar'));
    if (lg) J.coloca(lg.x, lg.z + 3, Math.PI);
    if (Q.get('partida')) { const id = Q.get('partida'); C.abrirLugar({ id: id === 'final' ? 'final' : 'jogo-' + id }); }
    if (Q.get('treino')) P.iniciarTreino(Q.get('treino'));
    if (Q.has('embaix')) P.iniciarEmbaix();
  }
  MAIN.comeca = comeca;

  /* ---------------- laço ---------------- */
  let accT = 0, accN = 0;
  function ajustaResolucao(dt) {
    accT += dt; accN++;
    if (accT < 2) return;
    const media = accT / accN * 1000; accT = 0; accN = 0; fps = Math.round(1000 / media);
    if (Q.has('captura')) return;
    if (media > 26 && escalaDin > 0.6) escalaDin = Math.max(0.6, escalaDin - 0.1);
    else if (media < 15 && escalaDin < 1) escalaDin = Math.min(1, escalaDin + 0.05);
    const alvo = Math.min(devicePixelRatio || 1, qual.dpr) * escalaDin;
    if (Math.abs(renderer.getPixelRatio() - alvo) > 0.01) { renderer.setPixelRatio(alvo); renderer.setSize(innerWidth, innerHeight, false); }
  }
  function camTitulo(dt) {
    const a = tempo * 0.045;
    camera.position.set(Math.cos(a) * 165, 62, Math.sin(a) * 165 + 30);
    camAlvo.set(0, 4, 20); camera.lookAt(camAlvo);
    if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
  }
  function camNovo(dt) {
    const h = J.humano; if (!h) return;
    J.yaw += dt * 0.55; h.root.rotation.y = J.yaw; h.anima(dt, 0, true);
    // câmera na rua olhando a fachada da casa; o alvo fica 0,95 m à esquerda
    // na tela (+x, pois olhando para +z a direita da tela é -x), então o
    // craque aparece à direita do cartão de criação
    const s = M.spawn;
    camera.position.set(s.x + 1.5, 1.6, s.z - 4.3); camAlvo.set(s.x + 0.95, 1.08, s.z); camera.lookAt(camAlvo);
    if (camera.fov !== 45) { camera.fov = 45; camera.updateProjectionMatrix(); }
  }
  function atualiza(dt) {
    tempo += dt;
    if (estado === 'jogo') {
      if (!CV.ui.pausado) {
        if (P.ativo) P.atualiza(dt); else J.atualiza(dt);
        C.atualiza(dt);
        T.atualiza(dt, J, tempo);
        CV.ui.rotulosCidade(J.estado === 'bike');
        CV.cam.atualiza(dt, camera);
      }
    } else {
      T.atualiza(dt, J, tempo);
      if (estado === 'novo') camNovo(dt); else camTitulo(dt);
    }
    const hora = estado === 'jogo' ? C.hora() : 17.4;
    const foco = estado === 'jogo' ? (P.ativo ? P.foco() : J) : camAlvo;
    M.atualiza(dt, hora, foco, tempo);
    // jogo à noite: refletores do estádio clareiam o campo
    if (estado === 'jogo' && P.ativo && P.f && M.noite > 0.25) { M.hemi.intensity = Math.max(M.hemi.intensity, 0.85); M.sol.intensity = Math.max(M.sol.intensity, 0.55); }
    CV.audio.atualiza(dt, hora, estado !== 'jogo' || !P.ativo);
    if (estado === 'jogo') CV.ui.atualiza(dt);
  }
  function frame(dt) {
    atualiza(dt);
    ajustaResolucao(dt);
    renderer.render(cena, camera);
    dbg();
    I.endFrame();
  }
  let ult = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = ult ? Math.min(0.05, Math.max(0, (t - ult) / 1000)) : 1 / 60; ult = t;
    try { frame(dt); } catch (e) { console.error(e); mostraErro(e.message); }
  }

  /* ---------------- ganchos de teste ---------------- */
  window.G = {
    step(n = 60, dt = 1 / 60) { for (let i = 0; i < n; i++) frame(dt); return G.info(); },
    upd(n = 60, dt = 1 / 60) { for (let i = 0; i < n; i++) { atualiza(dt); I.endFrame(); } return G.info(); },
    press(...codes) { for (const c of codes) { I.pressed.add(c); I.keys.add(c); } },
    solta(...codes) { for (const c of codes) { if (I.keys.has(c)) I.released.add(c); I.keys.delete(c); } },
    info: () => ({ estado, J: J && { estado: J.estado, x: +J.x.toFixed(2), y: +J.y.toFixed(2), z: +J.z.toFixed(2), vel: +J.vel.toFixed(2) }, bike: J && J.bike && { x: +J.bike.x.toFixed(2), y: +J.bike.y.toFixed(2), z: +J.bike.z.toFixed(2), v: +J.bike.v.toFixed(2), noChao: J.bike.noChao, caida: J.bike.caida, pitch: +J.bike.pitch.toFixed(2) }, hora: C && U.hora(C.S.min), partida: P && P.ativo ? P.estado() : null }),
    get estado() { return estado; }, comeca: (...a) => comeca(...a), titulo, novo: telaNovo,
    get J() { return J; }, get P() { return P; }, get C() { return C; }, get M() { return M; }, get T() { return T; }, get cam() { return CV.cam; }, get ui() { return CV.ui; },
    get renderer() { return renderer; }, get cena() { return cena; }, get camera() { return camera; },
  };

  /* ---------------- início ---------------- */
  function iniciar(data) {
    mostraTela('carregando');
    if (Q.has('mudo')) CV.audio.mudo = true;
    const fontes = document.fonts ? Promise.all([document.fonts.load('400 24px Bungee'), document.fonts.load('700 24px "Barlow Condensed"'), document.fonts.load('800 24px "Barlow Condensed"')]).catch(() => {}) : Promise.resolve();
    Promise.race([fontes, new Promise(r => setTimeout(r, 1800))]).then(() => setTimeout(() => {
      try { boot(); } catch (e) { console.error(e); mostraErro(e.message); return; }
      if (data && data.S) comeca(data.S, null);
      else if (Q.has('auto')) comeca(Q.has('continuar') ? C.carregar() : null, Q.has('continuar') ? null : novoCraque);
      else titulo();
      if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => (estado === 'jogo' ? (C.antesDeSalvar(), { S: C.S }) : {}));
      requestAnimationFrame(loop);
    }, 30));
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(iniciar) : iniciar(window.claude?.hot?.data ?? {});
})();
