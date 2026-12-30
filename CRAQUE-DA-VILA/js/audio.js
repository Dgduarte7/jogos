/* =====================================================================
   CRAQUE DA VILA — audio.js
   Sons sintetizados com Web Audio (sem arquivos): chute, apito, torcida,
   campainha da bike, buzina, moeda… e um "rádio" com 3 estações feitas
   num sequenciador de passos (Batucada, Baile e Brisa).
   Volumes: música ≈ 1/3 dos efeitos, como recomenda a skill de jogos.
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U;
  let ctx = null, master, sfxBus, ambBus, musBus, ruido = null;
  let torcida = null, cidade = null, tTorcida = 0, alvoTorcida = 0, tPassaro = 3;

  const A = CV.audio = {
    mudo: U.store.get('cv-mudo', false),
    ok: false,
    init() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ctx.createGain(); master.gain.value = A.mudo ? 0 : 0.85;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      master.connect(comp); comp.connect(ctx.destination);
      sfxBus = ganho(1, master); ambBus = ganho(0.55, master); musBus = ganho(0.3, master);
      // 3 s de ruído branco (laço longo: não dá para ouvir a repetição)
      ruido = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const d = ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      A.ok = true;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setMudo(b) {
      A.mudo = b; U.store.set('cv-mudo', b);
      if (master) master.gain.setTargetAtTime(b ? 0 : 0.85, ctx.currentTime, 0.05);
    },
    agora: () => (ctx ? ctx.currentTime : 0),
  };

  function ganho(v, dest) { const g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }
  // envelope ataque/decaimento num GainNode
  function env(g, t, a, d, pico) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function osc(tipo, f, t, dur, vol, dest, f2) {
    const o = ctx.createOscillator(), g = ganho(0, dest || sfxBus);
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    o.connect(g); env(g, t, Math.min(0.01, dur * 0.2), dur, vol);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function ruidoF(t, dur, vol, ftipo, f, Q, dest, f2, ataque) {
    const s = ctx.createBufferSource(); s.buffer = ruido;
    s.playbackRate.value = 1;
    const fl = ctx.createBiquadFilter(); fl.type = ftipo; fl.frequency.setValueAtTime(f, t); fl.Q.value = Q || 1;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ganho(0, dest || sfxBus);
    s.connect(fl); fl.connect(g);
    env(g, t, ataque || 0.004, dur, vol);
    s.start(t, Math.random() * 2); s.stop(t + dur + (ataque || 0) + 0.05);
  }
  function apito(t, dur, vol) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 2850;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 2985;
    const trem = ctx.createOscillator(); trem.type = 'square'; trem.frequency.value = 31;
    const tg = ganho(0.32); trem.connect(tg);
    const g = ganho(0.55); tg.connect(g.gain);
    const out = ganho(0, sfxBus);
    o.connect(g); o2.connect(g); g.connect(out);
    out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(vol, t + 0.02);
    out.gain.setValueAtTime(vol, t + dur - 0.05); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const x of [o, o2, trem]) { x.start(t); x.stop(t + dur + 0.05); }
  }

  /* ---------------- efeitos ---------------- */
  const SONS = {
    chute(t, v) { ruidoF(t, 0.07, 0.7 * v, 'bandpass', 1500, 1.2); osc('sine', 120, t, 0.13, 0.9 * v, null, 50); },
    toque(t, v) { osc('sine', 190, t, 0.06, 0.45 * v, null, 90); ruidoF(t, 0.03, 0.25 * v, 'bandpass', 2200, 1); },
    apito(t, v) { apito(t, 0.32, 0.35 * v); },
    apitoLongo(t, v) { apito(t, 0.9, 0.35 * v); },
    apitoFim(t, v) { apito(t, 0.28, 0.35 * v); apito(t + 0.42, 0.28, 0.35 * v); apito(t + 0.84, 1.0, 0.35 * v); },
    gol(t, v) {
      ruidoF(t, 3.6, 0.85 * v, 'bandpass', 650, 0.6, ambBus, null, 0.35);
      ruidoF(t + 0.1, 3.0, 0.45 * v, 'bandpass', 1700, 1.4, ambBus, null, 0.3);
    },
    uuh(t, v) { ruidoF(t, 1.4, 0.6 * v, 'bandpass', 720, 1.6, ambBus, 380, 0.15); },
    ole(t, v) { ruidoF(t, 0.7, 0.45 * v, 'bandpass', 950, 2.5, ambBus, 700, 0.08); },
    trave(t, v) { for (const [f, a] of [[1180, 0.3], [1790, 0.22], [2730, 0.14], [3960, 0.08]]) osc('sine', f, t, 1.1, a * v); ruidoF(t, 0.02, 0.4 * v, 'highpass', 3000); },
    sino(t, v) { for (const k of [0, 0.17]) { osc('sine', 2080, t + k, 0.9, 0.2 * v); osc('sine', 2610, t + k, 0.7, 0.12 * v); osc('sine', 4170, t + k, 0.3, 0.05 * v); } },
    moeda(t, v) { osc('square', 988, t, 0.07, 0.12 * v); osc('square', 1319, t + 0.075, 0.28, 0.12 * v); },
    notif(t, v) { osc('sine', 880, t, 0.09, 0.22 * v); osc('sine', 1320, t + 0.1, 0.14, 0.22 * v); },
    clique(t, v) { osc('sine', 640, t, 0.035, 0.14 * v); },
    erro(t, v) { osc('square', 220, t, 0.16, 0.1 * v, null, 150); },
    pulo(t, v) { osc('sine', 300, t, 0.12, 0.18 * v, null, 620); },
    queda(t, v) { ruidoF(t, 0.35, 0.8 * v, 'lowpass', 450); osc('sine', 80, t, 0.22, 0.7 * v, null, 40); ruidoF(t + 0.05, 0.5, 0.25 * v, 'bandpass', 2500, 0.8); },
    aterrissa(t, v) { ruidoF(t, 0.14, 0.55 * v, 'lowpass', 700); osc('sine', 95, t, 0.12, 0.5 * v, null, 50); },
    buzina(t, v) { for (const f of [330, 415]) { const o = ctx.createOscillator(), g = ganho(0, sfxBus), fl = ctx.createBiquadFilter(); o.type = 'square'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 1400; o.connect(fl); fl.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * v, t + 0.02); g.gain.setValueAtTime(0.09 * v, t + 0.38); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.start(t); o.stop(t + 0.5); } },
    catraca(t, v) { ruidoF(t, 0.008, 0.16 * v, 'highpass', 4200); },
    ok(t, v) { [523, 659, 784, 1046].forEach((f, i) => osc('triangle', f, t + i * 0.085, 0.22, 0.17 * v)); },
    falha(t, v) { [392, 330, 262].forEach((f, i) => osc('triangle', f, t + i * 0.12, 0.25, 0.17 * v)); },
    swoosh(t, v) { ruidoF(t, 0.4, 0.22 * v, 'bandpass', 400, 1.2, null, 3200, 0.1); },
    bote(t, v) { ruidoF(t, 0.25, 0.5 * v, 'lowpass', 900); osc('sine', 70, t, 0.15, 0.4 * v); },
    defesa(t, v) { ruidoF(t, 0.12, 0.6 * v, 'lowpass', 1200); osc('sine', 160, t, 0.1, 0.5 * v, null, 80); },
    passo(t, v) { ruidoF(t, 0.04, 0.12 * v, 'lowpass', 900); },
  };
  A.tocar = (nome, v = 1) => {
    if (!ctx || A.mudo || !SONS[nome]) return;
    try { SONS[nome](ctx.currentTime + 0.005, v); } catch (e) { /* som é opcional */ }
  };

  /* ---------------- ambiente: torcida e cidade ---------------- */
  function laco(dest, ftipo, f, Q) {
    const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = ftipo; fl.frequency.value = f; fl.Q.value = Q;
    const g = ganho(0, dest); s.connect(fl); fl.connect(g); s.start();
    return { s, fl, g };
  }
  A.torcida = nivel => { alvoTorcida = nivel; };
  A.atualiza = (dt, hora, naCidade) => {
    if (!ctx || A.mudo) return;
    const t = ctx.currentTime;
    if (!torcida) torcida = laco(ambBus, 'bandpass', 520, 0.55);
    if (!cidade) cidade = laco(ambBus, 'lowpass', 320, 0.7);
    tTorcida -= dt;
    if (tTorcida <= 0) { // oscila o volume da torcida para soar "viva"
      tTorcida = U.rand(0.4, 1.1);
      torcida.g.gain.setTargetAtTime(alvoTorcida * U.rand(0.18, 0.32), t, 0.35);
      torcida.fl.frequency.setTargetAtTime(U.rand(430, 640), t, 0.5);
    }
    cidade.g.gain.setTargetAtTime(naCidade ? 0.07 : 0, t, 0.5);
    // passarinhos de dia e grilos à noite
    if (naCidade) {
      tPassaro -= dt;
      if (tPassaro <= 0) {
        const dia = hora > 6 && hora < 18.5;
        tPassaro = dia ? U.rand(2, 6) : U.rand(0.6, 1.6);
        if (dia) { const f = U.rand(2600, 4200); for (let k = 0; k < U.randi(2, 4); k++) osc('sine', f, t + k * 0.11, 0.07, 0.035, ambBus, f * U.rand(1.2, 1.5)); }
        else for (let k = 0; k < 3; k++) osc('sine', 4400, t + k * 0.06, 0.03, 0.025, ambBus);
      }
    }
  };

  /* ---------------- rádio: sequenciador de 16 passos ---------------- */
  // instrumentos
  const INST = {
    surdo(t, v) { osc('sine', 72, t, 0.45, 0.75 * v, musBus, 48); },
    surdoAbafado(t, v) { osc('sine', 75, t, 0.12, 0.45 * v, musBus, 55); },
    tamborim(t, v) { osc('square', 760, t, 0.04, 0.12 * v, musBus, 600); ruidoF(t, 0.03, 0.2 * v, 'highpass', 3500, 1, musBus); },
    caixa(t, v) { ruidoF(t, 0.06, 0.3 * v, 'highpass', 2600, 0.8, musBus); },
    ganza(t, v) { ruidoF(t, 0.04, 0.12 * v, 'highpass', 6000, 0.7, musBus); },
    agogoA(t, v) { osc('triangle', 930, t, 0.18, 0.13 * v, musBus); },
    agogoB(t, v) { osc('triangle', 700, t, 0.18, 0.13 * v, musBus); },
    bumbo(t, v) { osc('sine', 120, t, 0.32, 1.0 * v, musBus, 42); },
    palma(t, v) { for (const k of [0, 0.012, 0.024]) ruidoF(t + k, 0.07, 0.32 * v, 'bandpass', 1300, 1.3, musBus); },
    chimbal(t, v) { ruidoF(t, 0.03, 0.09 * v, 'highpass', 7000, 1, musBus); },
    bumboLofi(t, v) { osc('sine', 90, t, 0.28, 0.6 * v, musBus, 45); },
    caixaLofi(t, v) { ruidoF(t, 0.12, 0.18 * v, 'bandpass', 1500, 0.7, musBus); },
  };
  function acorde(t, notas, dur, vol) {
    for (const n of notas) {
      const f = 440 * Math.pow(2, (n - 69) / 12);
      const o = ctx.createOscillator(), g = ganho(0, musBus), fl = ctx.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 1100;
      o.connect(fl); fl.connect(g);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.25); g.gain.setTargetAtTime(0.0001, t + dur * 0.7, dur * 0.25);
      o.start(t); o.stop(t + dur + 0.6);
    }
  }
  const x = s => s.split('').map(c => (c === 'X' ? 1 : c === 'x' ? 0.55 : 0));
  const ESTACOES = [
    { nome: 'Batucada FM', bpm: 100, trilhas: [
      ['surdoAbafado', x('x.......x.......')], ['surdo', x('....X.......X...')],
      ['tamborim', x('X.XX.X.XX.XX.X.X')], ['caixa', x('xxXxxxXxxxXxxxXx')],
      ['ganza', x('xxxxxxxxxxxxxxxx')], ['agogoA', x('X...X.....X.....')], ['agogoB', x('..X...X.X...X...')]] },
    { nome: 'Baile 130', bpm: 130, trilhas: [
      ['bumbo', x('X..X..X...X..X..')], ['palma', x('....X.......X...')],
      ['chimbal', x('..x...x...x...x.')], ['tamborim', x('......X.......X.')]] },
    { nome: 'Brisa Lo-fi', bpm: 78, acordes: [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]], trilhas: [
      ['bumboLofi', x('X.........X.....')], ['caixaLofi', x('....X.......X...')], ['chimbal', x('x.x.x.x.x.x.x.x.')]] },
  ];
  const R = A.radio = { estacao: -1, passo: 0, proximo: 0, compasso: 0, timer: null };
  R.nome = () => (R.estacao < 0 ? 'Rádio desligado' : ESTACOES[R.estacao].nome);
  R.proxima = () => {
    R.estacao = R.estacao + 1 >= ESTACOES.length ? -1 : R.estacao + 1;
    if (!ctx) return R.nome();
    clearInterval(R.timer); R.timer = null;
    if (R.estacao >= 0) {
      R.passo = 0; R.compasso = 0; R.proximo = ctx.currentTime + 0.08;
      R.timer = setInterval(agenda, 25);
    }
    return R.nome();
  };
  R.desliga = () => { clearInterval(R.timer); R.timer = null; R.estacao = -1; };
  R.pausa = b => { musBus && musBus.gain.setTargetAtTime(b ? 0 : 0.3, ctx.currentTime, 0.15); };
  function agenda() {
    if (!ctx || R.estacao < 0) return;
    const E = ESTACOES[R.estacao], dur = 60 / E.bpm / 4;
    if (R.proximo < ctx.currentTime - 0.3) R.proximo = ctx.currentTime + 0.05; // aba voltou do segundo plano
    while (R.proximo < ctx.currentTime + 0.12) {
      if (!A.mudo) {
        for (const [inst, pad] of E.trilhas) { const v = pad[R.passo]; if (v) INST[inst](R.proximo, v); }
        if (E.acordes && R.passo === 0) acorde(R.proximo, E.acordes[R.compasso % E.acordes.length], dur * 16, 0.035);
      }
      R.proximo += dur * (R.passo % 2 ? 0.94 : 1.06); // swing leve
      R.passo = (R.passo + 1) % 16;
      if (R.passo === 0) R.compasso++;
    }
  }
})();
