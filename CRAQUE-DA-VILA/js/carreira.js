/* =====================================================================
   CRAQUE DA VILA — carreira.js
   A carreira: relógio do dia, energia, dinheiro, fama (estrelas), clubes
   (Vila FC → Atlético Metropolitano → Capital FC → final pela Seleção),
   contratos por SMS do empresário, jogo diário das 12h às 20h, treinos,
   entregas de pizza de bike, comida, loja, bônus de manobra e o save.
   ===================================================================== */
(function () {
  'use strict';
  const CV = window.CV, U = CV.U;
  const C = CV.carreira = { ritmo: 2, pausado: false, frame: 0, alvo: null };
  const CHAVE = 'craque-vila-v1';

  /* ---------------- dados ---------------- */
  const CLUBES = {
    vila: { id: 'vila', nome: 'Vila FC', sigla: 'VIL', campo: 'campo', lugar: 'jogo-campo', forca: 46, salario: 40, porGol: 25, luvas: 0, nivel: 1,
      cores: { camisa: '#ffd23f', detalhe: '#1b7f3a', calcao: '#1b7f3a', meiao: '#ffd23f', numCor: '#1b3a2a', goleiro: '#2b2d42' } },
    atm: { id: 'atm', nome: 'Atlético Metropolitano', sigla: 'ATM', campo: 'estadio', lugar: 'jogo-estadio', forca: 60, salario: 120, porGol: 60, luvas: 250, nivel: 2,
      cores: { camisa: '#c8102e', detalhe: '#111111', calcao: '#111111', meiao: '#c8102e', numCor: '#ffffff', goleiro: '#2a9d8f' } },
    cap: { id: 'cap', nome: 'Capital FC', sigla: 'CAP', campo: 'arena', lugar: 'jogo-arena', forca: 76, salario: 300, porGol: 150, luvas: 900, nivel: 3,
      cores: { camisa: '#ffffff', detalhe: '#1d4ed8', calcao: '#1d4ed8', meiao: '#ffffff', numCor: '#1d4ed8', goleiro: '#f59e0b' } },
  };
  const SELECAO = { id: 'sel', nome: 'Seleção', sigla: 'SEL', campo: 'arena', forca: 86, nivel: 4,
    cores: { camisa: '#ffcc00', detalhe: '#0b8a3e', calcao: '#1d4ed8', meiao: '#ffffff', numCor: '#0b8a3e', goleiro: '#111111' } };
  const cor = (camisa, detalhe, calcao, meiao, goleiro) => ({ camisa, detalhe, calcao, meiao, numCor: detalhe, goleiro });
  const ADV = {
    1: [{ nome: 'União do Morro', sigla: 'UNI', forca: 42, cores: cor('#1d3557', '#f1faee', '#f1faee', '#1d3557', '#e76f51') },
      { nome: 'Praiano FC', sigla: 'PRA', forca: 45, cores: cor('#2ec4b6', '#ffffff', '#ffffff', '#2ec4b6', '#f4a261') },
      { nome: 'EC Ladeira', sigla: 'LAD', forca: 48, cores: cor('#6d597a', '#ffd23f', '#222222', '#6d597a', '#90be6d') },
      { nome: 'Mocidade do Porto', sigla: 'MOC', forca: 50, cores: cor('#ff7a1a', '#111111', '#111111', '#ff7a1a', '#3a86ff') }],
    2: [{ nome: 'Real Serrano', sigla: 'RSE', forca: 58, cores: cor('#264653', '#e9c46a', '#264653', '#e9c46a', '#e76f51') },
      { nome: 'Metalúrgico do Vale', sigla: 'MET', forca: 61, cores: cor('#adb5bd', '#c1121f', '#212529', '#adb5bd', '#ffd23f') },
      { nome: 'Tubarões do Litoral', sigla: 'TUB', forca: 63, cores: cor('#0077b6', '#ffffff', '#03045e', '#0077b6', '#f72585') }],
    3: [{ nome: 'Imperial do Norte', sigla: 'IMP', forca: 74, cores: cor('#5a189a', '#ffd60a', '#5a189a', '#ffd60a', '#2ec4b6') },
      { nome: 'Atlântico Sul', sigla: 'ATS', forca: 77, cores: cor('#023e8a', '#90e0ef', '#ffffff', '#023e8a', '#ff7a1a') },
      { nome: 'Dragões da Serra', sigla: 'DRG', forca: 79, cores: cor('#9d0208', '#ffba08', '#370617', '#9d0208', '#80ed99') }],
    4: [{ nome: 'Seleção Celeste', sigla: 'CEL', forca: 85, cores: cor('#8ecae6', '#ffffff', '#111111', '#8ecae6', '#ffb703') }],
  };
  const CHUTEIRAS = [
    { id: 'rapida', nome: 'Trava Rápida', preco: 120, cor: '#ff7a1a', bonus: { velocidade: 5 }, desc: '+5 velocidade' },
    { id: 'calibrada', nome: 'Pé Calibrado', preco: 260, cor: '#3a86ff', bonus: { chute: 7 }, precisao: 0.88, desc: '+7 chute e mais precisão' },
    { id: 'seda', nome: 'Toque de Seda', preco: 480, cor: '#f1faee', bonus: { drible: 9, chute: 3 }, desc: '+9 drible, +3 chute' },
    { id: 'ouro', nome: 'Ouro 10', preco: 1200, cor: '#ffd700', bonus: { chute: 10, drible: 8, velocidade: 6 }, precisao: 0.78, desc: 'A chuteira dos craques' },
  ];
  const COMIDAS = [
    { id: 'acai', nome: 'Açaí 500 ml', preco: 12, energia: 35 },
    { id: 'pastel', nome: 'Pastel de carne', preco: 7, energia: 20 },
    { id: 'caldo', nome: 'Caldo de cana', preco: 4, energia: 8 },
  ];
  C.CLUBES = CLUBES; C.CHUTEIRAS = CHUTEIRAS;

  const novo = () => ({
    v: 1, nome: 'DG', numero: 10, visual: { pele: '#8d5a3b', cabelo: '#17110d', tipoCabelo: 0 },
    dia: 1, min: 15 * 60, dinheiro: 50, fama: 0, energia: 100,
    atr: { chute: 42, drible: 45, velocidade: 48, folego: 40 },
    bikeSkill: 10, clube: 'vila', bikes: ['bmx'], bike: 'bmx', chuteiras: [], chuteira: null,
    stats: { jogos: 0, gols: 0, vitorias: 0, empates: 0, derrotas: 0, notas: [] },
    jogouHoje: false, treinosHoje: 0, oferta: null, convocado: false, campeao: false,
    recordeEmbaix: 0, recordeCones: null, recordeFinal: 0, manobras: 0, entregas: 0, km: 0, kmUlt: 0, msgs: [],
  });
  C.S = novo();

  /* ---------------- leitura ---------------- */
  const chuteiraAtual = () => CHUTEIRAS.find(c => c.id === C.S.chuteira) || null;
  C.clube = () => CLUBES[C.S.clube];
  C.hora = () => C.S.min / 60;
  C.estrelas = () => { const f = C.S.fama; return f >= 75 ? 5 : f >= 55 ? 4 : f >= 35 ? 3 : f >= 18 ? 2 : f >= 5 ? 1 : 0; };
  C.atr = () => {
    const a = Object.assign({}, C.S.atr), c = chuteiraAtual();
    if (c) for (const k in c.bonus) a[k] = Math.min(99, a[k] + c.bonus[k]);
    return a;
  };
  C.geral = () => { const a = C.atr(); return Math.round((a.chute + a.drible + a.velocidade + a.folego) / 4); };
  C.fatorChuteira = () => { const c = chuteiraAtual(); return c && c.precisao ? c.precisao : 1; };
  C.fatorEnergia = () => (C.S.energia >= 40 ? 1 : 0.8 + C.S.energia / 200);
  C.xp = (k, v) => { C.S.atr[k] = Math.min(99, Math.round((C.S.atr[k] + v) * 100) / 100); };
  C.ganha = (v, quieto) => { C.S.dinheiro = Math.max(0, C.S.dinheiro + v); if (!quieto && v > 0) CV.audio.tocar('moeda', 0.7); };
  C.visual = id => {
    const S = C.S, k = (id === 'sel' ? SELECAO : CLUBES[S.clube]).cores, ch = chuteiraAtual();
    return Object.assign({}, S.visual, { camisa: k.camisa, detalhe: k.detalhe, calcao: k.calcao, meiao: k.meiao, numCor: k.numCor, chuteira: ch ? ch.cor : '#151515', numero: S.numero, nome: S.nome });
  };

  /* ---------------- nota da partida ----------------
     Nota de 3 a 10, como nos jornais. st = { gols, chutes, noAlvo, dribles, passes, perdas };
     resultado = 1 vitória, 0 empate, -1 derrota. */
  C.calcularNota = (st, resultado) => {
    let n = 6.0;
    n += st.gols * 1.2 + st.noAlvo * 0.25 + st.dribles * 0.3 + st.passes * 0.2;
    n -= st.perdas * 0.35 + Math.max(0, st.chutes - st.noAlvo) * 0.1;
    n += resultado > 0 ? 0.5 : resultado < 0 ? -0.4 : 0;
    return U.clamp(Math.round(n * 10) / 10, 3, 10);
  };

  /* ---------------- lugares e marcadores ---------------- */
  const lugares = {};
  function addLugar(l) { removeLugar(l.id); lugares[l.id] = l; l.ativo = true; CV.mundo.criaMarcador(l); return l; }
  function removeLugar(id) { const l = lugares[id]; if (!l) return; if (l.mk) CV.mundo.removeMarcador(l.mk); delete lugares[id]; }
  const janela = () => { const h = C.hora(); return h >= 12 && h < 20; };
  const lugarJogo = () => (C.S.convocado && !C.S.campeao ? null : C.clube().lugar);
  function atualizaMarcadores() {
    const S = C.S, h = C.hora();
    // contrato e final (dinâmicos)
    if (S.oferta && !lugares.contrato) { const c = CLUBES[S.oferta], b = lugares[c.lugar]; addLugar({ id: 'contrato', nome: 'Assinar com o ' + c.nome, icone: 'contrato', cor: '#ffffff', x: b.x + 3.4, z: b.z, dinamico: true }); }
    if (!S.oferta && lugares.contrato) removeLugar('contrato');
    if (S.convocado && !S.campeao && !lugares.final) { const b = lugares['jogo-arena']; addLugar({ id: 'final', nome: 'Final da Copa Continental', icone: 'bola', cor: '#ffd700', x: b.x - 3.4, z: b.z, dinamico: true }); }
    if ((!S.convocado || S.campeao) && lugares.final) removeLugar('final');
    for (const l of Object.values(lugares)) {
      let ativo = true;
      if (l.id.startsWith('jogo-')) ativo = l.id === lugarJogo() && janela() && !S.jogouHoje;
      else if (l.id === 'final') ativo = janela() && !S.jogouHoje;
      else if (l.id === 'treino') ativo = h >= 7 && h < 21;
      else if (l.id === 'embaix') ativo = h >= 8 && h < 22;
      else if (l.id === 'pizzaria' || l.id === 'acai' || l.id === 'loja') ativo = h >= 8 && h < 23;
      else if (l.id === 'contrato') ativo = h >= 8 && h < 22;
      l.ativo = ativo; if (l.mk) l.mk.g.visible = ativo;
    }
  }
  C.lugarPerto = (x, z, r) => {
    let melhor = null, dm = r;
    for (const l of Object.values(lugares)) if (l.ativo) { const d = Math.hypot(l.x - x, l.z - z); if (d < dm) { dm = d; melhor = l; } }
    return melhor;
  };
  C.lugares = () => Object.values(lugares).filter(l => l.ativo);

  /* ---------------- início ---------------- */
  C.init = salvo => {
    const base = novo();
    C.S = salvo ? Object.assign(base, salvo, { atr: Object.assign(base.atr, salvo.atr), stats: Object.assign(base.stats, salvo.stats), visual: Object.assign(base.visual, salvo.visual) }) : base;
    for (const id of Object.keys(lugares)) removeLugar(id);
    for (const l of CV.mundo.lugares) addLugar(l);
    entrega = null; fila.length = 0; C._emp = null;
    atualizaMarcadores();
  };
  C.comecar = novoJogo => {
    atualizaMarcadores();
    if (novoJogo) {
      agenda(1.2, () => sms('Seu Bené (empresário)', 'Fala, craque! Sou o Bené, seu empresário. O Vila FC joga HOJE no Campo da Vila, até as 20h. Pega a bike do lado de casa (F) e chega lá!'));
      agenda(7, () => CV.ui.aviso('Na bike: <b>W</b> pedala · <b>toque Shift</b> várias vezes para acelerar · <b>Espaço</b> pula · <b>Q</b> empina · <b>F</b> desce', 7000));
      agenda(15, () => CV.ui.aviso('<b>M</b> abre o mapa · <b>R</b> troca a rádio · <b>Esc</b> pausa', 5000));
    } else {
      agenda(0.8, () => CV.ui.aviso(`Dia ${C.S.dia} · ${U.hora(C.S.min)} · carreira carregada`, 2600));
    }
  };

  /* ---------------- mensagens e agenda ---------------- */
  const fila = [];
  function agenda(seg, fn) { fila.push({ t: seg, fn }); }
  function sms(de, txt) {
    C.S.msgs.unshift({ de, txt, dia: C.S.dia, hora: U.hora(C.S.min) }); C.S.msgs = C.S.msgs.slice(0, 12);
    CV.ui.sms(de, txt); CV.audio.tocar('notif', 0.8);
  }
  C.sms = sms;

  /* ---------------- relógio ---------------- */
  let tObj = 0, tSalva = 0;
  C.atualiza = dt => {
    C.frame++;
    if (CV.partida.ativo) return;   // dentro de campo a agenda espera (dica de bike no meio do lance confunde)
    for (let i = fila.length - 1; i >= 0; i--) { fila[i].t -= dt; if (fila[i].t <= 0) { const f = fila[i].fn; fila.splice(i, 1); f(); } }
    if (C.pausado) return;
    const S = C.S;
    S.min += dt * C.ritmo;
    S.energia = Math.max(0, S.energia - dt * C.ritmo * 0.022);
    if (S.min >= 1440) { S.min -= 1440; S.dia++; novoDia(); }
    const h = C.hora();
    // faltou ao jogo
    if (h >= 20 && !S.jogouHoje && lugarJogo()) {
      S.jogouHoje = true; S.fama = Math.max(0, S.fama - 2);
      sms('Professor Tião (técnico)', 'Você faltou ao jogo hoje! A torcida pegou no pé. Amanhã quero você lá, das 12h às 20h.');
    }
    if (h >= 20 && !S.jogouHoje && S.convocado && !S.campeao) S.jogouHoje = true;
    // apagou de sono na rua
    if (h >= 2 && h < 8 && !C.desmaiando) {
      C.desmaiando = true;
      CV.ui.fade(() => {
        S.min = 8 * 60; S.energia = 55; casa(); C.desmaiando = false;
        sms('Dona Cida (vizinha)', 'Te achei dormindo no banco da praça e te trouxe pra casa! Craque dorme cedo, hein?');
      });
    }
    // entrega de pizza
    if (entrega && entrega.alvo) entrega.t -= dt;
    // empinada terminou?
    if (C._emp && C.frame - C._emp.frame > 2) {
      const e = C._emp; C._emp = null;
      if (e.t >= 2) {
        const v = Math.round(e.t * 2.5 * e.mult); C.ganha(v, true); S.bikeSkill = Math.min(100, S.bikeSkill + 0.3); S.manobras++;
        CV.ui.bonus(`EMPINADA ${e.t.toFixed(1)} s  +${U.dinheiro(v)}`); CV.audio.tocar('moeda', 0.6);
      }
    }
    tObj -= dt;
    if (tObj <= 0) { tObj = 0.4; atualizaMarcadores(); const o = objetivo(); C.alvo = o.alvo; CV.ui.objetivo(o.txt); }
    tSalva += dt; if (tSalva > 90) { tSalva = 0; C.salvar(); }
  };
  function novoDia() { const S = C.S; S.jogouHoje = false; S.treinosHoje = 0; }
  function objetivo() {
    const S = C.S, h = C.hora();
    if (entrega) return { txt: entrega.t > 0 ? `Entregue a pizza · ${Math.ceil(entrega.t)} s` : 'Pizza fria! Entregue assim mesmo', alvo: entrega.alvo };
    if (S.oferta) return { txt: `Assine com o ${CLUBES[S.oferta].nome}`, alvo: lugares.contrato };
    if (S.convocado && !S.campeao && !S.jogouHoje) {
      if (h < 12) return { txt: 'FINAL da Copa Continental hoje, das 12h às 20h', alvo: null };
      if (h < 20) return { txt: 'FINAL da Copa Continental na Arena Capital!', alvo: lugares.final };
    }
    if (!S.jogouHoje && lugarJogo()) {
      if (h < 12) return { txt: `Jogo do ${C.clube().nome} hoje, das 12h às 20h`, alvo: null };
      if (h < 20) return { txt: `Jogo do ${C.clube().nome} até as 20h!`, alvo: lugares[lugarJogo()] };
    }
    if (S.energia < 25) return { txt: 'Energia baixa: coma no Açaí & Pastel ou durma', alvo: lugares.acai && lugares.acai.ativo ? lugares.acai : lugares.casa };
    if (h >= 21 || h < 6) return { txt: 'Hora de dormir: volte para casa', alvo: lugares.casa };
    return { txt: 'Dia livre: treine, faça entregas, ganhe gorjetas ou vá à loja', alvo: null };
  }

  /* ---------------- bike: manobras, quedas, distância ---------------- */
  C.manobra = (pouso, mult) => {
    const S = C.S, voltas = Math.floor((Math.abs(pouso.giro) + 0.6) / (Math.PI * 2));
    if (pouso.tAr < 0.55 || (pouso.hop && voltas < 1)) return;   // hop no plano não paga (senão vira fonte infinita)
    let nome = pouso.tAr > 1.3 ? 'PULÃO INSANO' : pouso.tAr > 0.9 ? 'PULÃO' : 'PULO';
    if (voltas >= 1) nome = voltas * 360 + '° ' + nome;
    const v = Math.round((pouso.tAr * 6 + voltas * 12) * mult);
    C.ganha(v, true); S.bikeSkill = Math.min(100, S.bikeSkill + 0.4 + voltas); S.manobras++;
    CV.ui.bonus(`${nome} ${pouso.tAr.toFixed(1)} s  +${U.dinheiro(v)}`); CV.audio.tocar('moeda', 0.6);
  };
  C.empinada = (t, mult) => { C._emp = { t, mult, frame: C.frame }; };
  C.tombo = () => { C._emp = null; if (entrega && entrega.alvo && !entrega.estragou) { entrega.estragou = true; CV.ui.bonus('A pizza virou! Sem gorjeta', true); } };
  C.pedalou = d => {
    const S = C.S; S.energia = Math.max(0, S.energia - d * 0.0025); S.km += d / 1000;
    if (S.km - S.kmUlt >= 1) { S.kmUlt = Math.floor(S.km); C.xp('folego', 0.3); }
  };

  /* ---------------- lugares: o que acontece ao apertar E ---------------- */
  C.abrirLugar = l => {
    const S = C.S;
    switch (l.id) {
      case 'casa': return painelCasa();
      case 'pizzaria': return painelPizzaria();
      case 'acai': return painelComida();
      case 'loja': return painelLoja();
      case 'treino': return painelTreino();
      case 'embaix':
        if (S.energia < 10) return CV.ui.aviso('Sem energia para as embaixadinhas. Coma alguma coisa!', 2500);
        return CV.ui.fade(() => CV.partida.iniciarEmbaix());
      case 'entrega': return concluiEntrega();
      case 'contrato': return painelContrato();
      case 'final': return comecarJogo(true);
      default: if (l.id.startsWith('jogo-')) return comecarJogo(false);
    }
  };

  function comecarJogo(final) {
    const S = C.S;
    if (S.energia < 15) return CV.ui.aviso('Você está sem energia para jogar. Coma algo antes!', 2800);
    if (entrega) cancelaEntregas(true);
    const clube = final ? SELECAO : C.clube();
    const adv = U.pick(ADV[clube.nivel]);
    const bonus = (C.geral() - 45) * 0.25;
    if (final) CV.jogador.vestir(C.visual('sel'));
    CV.ui.fade(() => CV.partida.iniciarJogo({
      campo: clube.campo, nivel: clube.nivel, final, lances: final ? 5 : 4,
      titulo: final ? 'FINAL DA COPA CONTINENTAL' : 'DIA DE JOGO',
      nos: { nome: clube.nome, sigla: clube.sigla, cores: clube.cores, forca: clube.forca + bonus },
      eles: adv,
    }));
  }

  C.fimDeJogo = res => {
    const S = C.S, st = res.stats, cfg = res.cfg;
    const resultado = Math.sign(res.golsNos - res.golsEles);
    const nota = C.calcularNota(st, resultado, res.golsNos, res.golsEles);
    const clube = cfg.final ? SELECAO : C.clube();
    let ganho, fama;
    if (cfg.final) { ganho = resultado > 0 ? 5000 : 800; fama = resultado > 0 ? 25 : 3; }
    else {
      ganho = clube.salario + st.gols * clube.porGol + (resultado > 0 ? Math.round(clube.salario * 0.5) : 0);
      fama = (resultado > 0 ? 4 : resultado === 0 ? 1 : -1) + st.gols * 2 + (nota >= 8 ? 2 : nota >= 7 ? 1 : 0);
    }
    const estrelasAntes = C.estrelas();
    S.dinheiro += ganho; S.fama = U.clamp(S.fama + fama, 0, 100);
    S.stats.jogos++; S.stats.gols += st.gols;
    if (resultado > 0) S.stats.vitorias++; else if (resultado === 0) S.stats.empates++; else S.stats.derrotas++;
    S.stats.notas.push(nota); if (S.stats.notas.length > 40) S.stats.notas.shift();
    S.jogouHoje = true; S.min = Math.min(S.min + 120, 23 * 60); S.energia = Math.max(0, S.energia - 25);
    C.xp('folego', 0.6); C.xp('chute', st.gols * 0.3 + st.chutes * 0.05); C.xp('drible', st.dribles * 0.12);
    if (cfg.final) { if (resultado > 0) { S.campeao = true; S.convocado = false; } }
    C.salvar();
    const titulo = resultado > 0 ? (cfg.final ? 'CAMPEÃO!' : 'VITÓRIA!') : resultado === 0 ? 'EMPATE' : 'DERROTA';
    CV.ui.resultado({
      titulo, tipo: resultado > 0 ? 'bom' : resultado < 0 ? 'ruim' : '',
      placar: `${cfg.nos.sigla} ${res.golsNos} x ${res.golsEles} ${cfg.eles.sigla}`, sub: `${cfg.nos.nome} x ${cfg.eles.nome}`,
      nota,
      linhas: [
        ['Seus gols', st.gols], ['Chutes (no gol)', `${st.chutes} (${st.noAlvo})`], ['Dribles certos', st.dribles], ['Passes certos', st.passes], ['Bolas perdidas', st.perdas],
        ['Dinheiro', '+' + U.dinheiro(ganho)], ['Fama', (fama >= 0 ? '+' : '') + fama + (C.estrelas() > estrelasAntes ? ' ★ nova estrela!' : '')],
      ],
      botao: 'Continuar',
      acao: () => CV.ui.fade(() => { CV.partida.sair(); depoisDoJogo(cfg, resultado); }),
    });
  };
  function depoisDoJogo(cfg, resultado) {
    const S = C.S;
    if (cfg.final) CV.jogador.vestir(C.visual());
    atualizaMarcadores();
    if (cfg.final && resultado > 0) {
      agenda(1, () => CV.ui.painel({
        titulo: 'CAMPEÃO DA COPA CONTINENTAL!', classe: 'ouro',
        html: `<p>Da várzea do Campo da Vila para o título com a Seleção. <b>${U.esc(S.nome)}</b>, camisa ${S.numero}, é o novo ídolo do país.</p>
               <p>${S.stats.jogos} jogos · ${S.stats.gols} gols · ${S.stats.vitorias} vitórias</p>
               <p class="peq">A carreira continua: jogue pelo Capital FC, bata recordes e explore a cidade.</p>`,
        botoes: [{ txt: 'Continuar jogando' }],
      }));
      return;
    }
    if (cfg.final) { agenda(1.5, () => sms('Seleção', 'Não deu dessa vez. A final será remarcada: amanhã, das 12h às 20h, na Arena Capital.')); return; }
    agenda(1.5, checaOfertas);
  }
  function checaOfertas() {
    const S = C.S;
    if (S.oferta || S.convocado) return;
    if (S.clube === 'vila' && S.fama >= 18) oferta('atm');
    else if (S.clube === 'atm' && S.fama >= 45) oferta('cap');
    else if (S.clube === 'cap' && S.fama >= 75 && !S.campeao) {
      S.convocado = true; atualizaMarcadores();
      sms('Comissão da Seleção', 'Você foi CONVOCADO para a final da Copa Continental! Arena Capital, amanhã das 12h às 20h. O país inteiro vai estar olhando.');
    }
  }
  function oferta(id) {
    const c = CLUBES[id]; C.S.oferta = id; atualizaMarcadores();
    sms('Seu Bené (empresário)', `Craque! O ${c.nome} quer você! Salário de ${U.dinheiro(c.salario)} por jogo e ${U.dinheiro(c.luvas)} de luvas. Passa no ${CV.mundo.campos[c.campo].nome} pra assinar.`);
  }
  function painelContrato() {
    const c = CLUBES[C.S.oferta]; if (!c) return;
    CV.ui.painel({
      titulo: 'Contrato · ' + c.nome,
      html: `<p>Salário por jogo: <b>${U.dinheiro(c.salario)}</b> · por gol: <b>${U.dinheiro(c.porGol)}</b></p><p>Luvas na assinatura: <b>${U.dinheiro(c.luvas)}</b></p><p>Os jogos passam a ser no <b>${CV.mundo.campos[c.campo].nome}</b>, com adversários mais fortes.</p>`,
      botoes: [{ txt: 'Assinar', acao: assinar, tipo: 'ok' }, { txt: 'Agora não' }],
    });
  }
  function assinar() {
    const S = C.S, c = CLUBES[S.oferta];
    S.clube = c.id; S.oferta = null; C.ganha(c.luvas);
    CV.jogador.vestir(C.visual());
    removeLugar('contrato'); atualizaMarcadores(); C.salvar();
    CV.ui.banner('CONTRATADO!', c.nome, 2600, 'gol'); CV.audio.tocar('ok', 1);
  }

  /* ---------------- treinos e embaixadinhas ---------------- */
  function painelTreino() {
    const S = C.S;
    if (S.treinosHoje >= 2) return CV.ui.aviso('O professor Tião mandou descansar: no máximo 2 treinos por dia.', 2800);
    if (S.energia < 15) return CV.ui.aviso('Sem energia para treinar. Coma ou durma.', 2500);
    CV.ui.painel({
      titulo: 'Treinos no Campo da Vila',
      html: `<p>Cada treino gasta <b>15 de energia</b> e <b>1 hora</b>. Hoje: ${S.treinosHoje}/2.</p>
             <p class="peq">Chute ${Math.round(S.atr.chute)} · Drible ${Math.round(S.atr.drible)} · Velocidade ${Math.round(S.atr.velocidade)}${S.recordeCones ? ' · recorde nos cones ' + S.recordeCones.toFixed(1) + ' s' : ''}</p>`,
      botoes: [
        { txt: 'Finalização (chute)', tipo: 'ok', acao: () => CV.ui.fade(() => CV.partida.iniciarTreino('finalizacao')) },
        { txt: 'Circuito de cones (drible)', tipo: 'ok', acao: () => CV.ui.fade(() => CV.partida.iniciarTreino('cones')) },
        { txt: 'Fechar' },
      ],
    });
  }
  C.fimTreino = r => {
    const S = C.S; let linhas;
    S.treinosHoje++; S.energia = Math.max(0, S.energia - 15); S.min += 60;
    if (r.tipo === 'finalizacao') {
      const g = r.pts * 0.3; C.xp('chute', g);
      linhas = [['Pontos', `${r.pts} de ${r.total * 3}`], ['Chute', `+${g.toFixed(1)}`]];
    } else {
      const g = r.completo ? U.clamp((34 - r.tempo) / 4, 0.4, 5) : 0.3;
      C.xp('drible', g); C.xp('velocidade', g * 0.5);
      const rec = r.completo && (!S.recordeCones || r.tempo < S.recordeCones);
      if (rec) S.recordeCones = r.tempo;
      linhas = [['Tempo', r.completo ? r.tempo.toFixed(1) + ' s' + (rec ? ' (recorde!)' : '') : 'não terminou'], ['Portões errados', r.erros], ['Drible', `+${g.toFixed(1)}`], ['Velocidade', `+${(g * 0.5).toFixed(1)}`]];
    }
    C.salvar();
    CV.ui.resultado({ titulo: 'TREINO CONCLUÍDO', placar: r.tipo === 'finalizacao' ? 'Finalização' : 'Circuito de cones', nota: null, linhas, botao: 'Continuar', acao: () => CV.ui.fade(() => CV.partida.sair()) });
  };
  C.fimEmbaix = r => {
    const S = C.S;
    const rec = r.melhor > S.recordeEmbaix; if (rec) { S.recordeEmbaix = r.melhor; if (r.melhor >= 25) S.fama = Math.min(100, S.fama + 1); }
    C.ganha(r.gorjeta, true); S.energia = Math.max(0, S.energia - 8); S.min += 30;
    C.xp('drible', Math.min(1.5, r.toques * 0.02));
    C.salvar();
    CV.ui.resultado({
      titulo: 'EMBAIXADINHAS', placar: `${r.melhor} seguidas`, nota: null,
      linhas: [['Toques no total', r.toques], ['Recorde', S.recordeEmbaix + (rec ? ' (novo!)' : '')], ['Gorjetas', U.dinheiro(r.gorjeta)]],
      botao: 'Continuar', acao: () => CV.ui.fade(() => CV.partida.sair()),
    });
  };

  /* ---------------- casa: dormir e salvar ---------------- */
  function casa() { const s = CV.mundo.spawn; CV.jogador.coloca(s.x, s.z, s.yaw); }
  function painelCasa() {
    const S = C.S, h = C.hora(), botoes = [];
    if (h >= 19 || h < 8) botoes.push({ txt: 'Dormir até as 8h', tipo: 'ok', acao: dormir });
    else botoes.push({ txt: 'Descansar 3 horas (+40 energia)', tipo: 'ok', acao: descansar });
    botoes.push({ txt: 'Salvar o jogo', acao: () => { C.salvar(); CV.ui.aviso('Jogo salvo', 1500); } });
    botoes.push({ txt: 'Fechar' });
    CV.ui.painel({ titulo: 'Sua casa', html: `<p>Dia ${S.dia} · ${U.hora(S.min)} · energia ${Math.round(S.energia)}%</p><p class="peq">Dormir recupera toda a energia e salva a carreira.</p>`, botoes });
  }
  function dormir() {
    const S = C.S;
    CV.ui.fade(() => {
      if (S.min >= 19 * 60) { S.dia++; novoDia(); }
      S.min = 8 * 60; S.energia = 100; casa(); C.salvar(); atualizaMarcadores();
      CV.ui.aviso(`Dia ${S.dia} · 08:00 · jogo salvo`, 2400);
      if (S.convocado && !S.campeao) agenda(1.5, () => sms('Comissão da Seleção', 'Hoje é a FINAL! Arena Capital, das 12h às 20h.'));
      else agenda(1.5, () => sms('Professor Tião (técnico)', `Bom dia! Jogo do ${C.clube().nome} hoje, das 12h às 20h, no ${CV.mundo.campos[C.clube().campo].nome}.`));
    }, 1.2);
  }
  function descansar() {
    const S = C.S;
    CV.ui.fade(() => { S.min += 180; S.energia = Math.min(100, S.energia + 40); casa(); CV.ui.aviso(`${U.hora(S.min)} · energia ${Math.round(S.energia)}%`, 2000); }, 0.8);
  }

  /* ---------------- comida ---------------- */
  function painelComida() {
    const S = C.S;
    let html = `<p>Energia: <b>${Math.round(S.energia)}%</b> · dinheiro: <b>${U.dinheiro(S.dinheiro)}</b></p><div class="itens">`;
    for (const c of COMIDAS) html += `<div class="item"><div><b>${c.nome}</b><small>+${c.energia} energia</small></div><button data-acao="comer:${c.id}" ${S.dinheiro < c.preco || S.energia >= 100 ? 'disabled' : ''}>${U.dinheiro(c.preco)}</button></div>`;
    html += '</div>';
    CV.ui.painel({
      titulo: 'Açaí & Pastel', html, botoes: [{ txt: 'Sair' }],
      onAcao: a => {
        const c = COMIDAS.find(x => 'comer:' + x.id === a); if (!c || S.dinheiro < c.preco) return;
        S.dinheiro -= c.preco; S.energia = Math.min(100, S.energia + c.energia); CV.audio.tocar('ok', 0.6);
        painelComida();
      },
    });
  }

  /* ---------------- loja ---------------- */
  function painelLoja() {
    const S = C.S;
    let html = `<p>Dinheiro: <b>${U.dinheiro(S.dinheiro)}</b></p><h4>Chuteiras</h4><div class="itens">`;
    for (const c of CHUTEIRAS) {
      const tem = S.chuteiras.includes(c.id), usando = S.chuteira === c.id;
      html += `<div class="item"><i class="amostra" style="background:${c.cor}"></i><div><b>${c.nome}</b><small>${c.desc}</small></div><button data-acao="chuteira:${c.id}" ${usando || (!tem && S.dinheiro < c.preco) ? 'disabled' : ''}>${usando ? 'Usando' : tem ? 'Usar' : U.dinheiro(c.preco)}</button></div>`;
    }
    html += '</div><h4>Bikes</h4><div class="itens">';
    for (const [id, b] of Object.entries(CV.BIKES)) {
      const tem = S.bikes.includes(id), usando = S.bike === id;
      html += `<div class="item"><i class="amostra" style="background:${b.cor}"></i><div><b>${b.nome}</b><small>${b.desc}</small></div><button data-acao="bike:${id}" ${usando || (!tem && S.dinheiro < b.preco) ? 'disabled' : ''}>${usando ? 'Usando' : tem ? 'Usar' : U.dinheiro(b.preco)}</button></div>`;
    }
    html += '</div>';
    CV.ui.painel({
      titulo: 'Esporte Total', html, botoes: [{ txt: 'Sair' }],
      onAcao: a => {
        const [tipo, id] = a.split(':');
        if (tipo === 'chuteira') {
          const c = CHUTEIRAS.find(x => x.id === id); if (!c) return;
          if (!S.chuteiras.includes(id)) { if (S.dinheiro < c.preco) return; S.dinheiro -= c.preco; S.chuteiras.push(id); CV.audio.tocar('moeda', 0.8); }
          S.chuteira = id; CV.jogador.vestir(C.visual());
        } else if (tipo === 'bike') {
          const b = CV.BIKES[id]; if (!b) return;
          if (!S.bikes.includes(id)) { if (S.dinheiro < b.preco) return; S.dinheiro -= b.preco; S.bikes.push(id); CV.audio.tocar('moeda', 0.8); }
          // montado, o boneco é filho do corpo da bike: setTipo apagaria ele junto com as peças
          const J = CV.jogador; if (J.estado === 'bike' || J.estado === 'montando') J.desmontaAgora();
          S.bike = id; J.bike.setTipo(id); J.bike.pizza.visible = !!entrega;
          const L = lugares.loja; J.bike.coloca(L.x - 2.2, L.z + 1.5, J.bike.yaw);
          CV.ui.aviso(`${b.nome} esperando do lado da loja`, 2200);
        }
        C.salvar(); painelLoja();
      },
    });
  }

  /* ---------------- entregas de pizza ---------------- */
  let entrega = null;
  function painelPizzaria() {
    const botoes = entrega
      ? [{ txt: 'Cancelar as entregas', acao: () => cancelaEntregas(false) }, { txt: 'Fechar' }]
      : [{ txt: 'Fazer 3 entregas', tipo: 'ok', acao: iniciarEntregas }, { txt: 'Fechar' }];
    CV.ui.painel({
      titulo: 'Pizzaria da Vila',
      html: entrega ? `<p>Entrega ${entrega.n + 1} de ${entrega.total} em andamento.</p>` : '<p>Leve 3 pizzas de bike pela cidade. Quanto mais rápido, maior a gorjeta. Se a bike cair, a pizza vira.</p>',
      botoes,
    });
  }
  function iniciarEntregas() {
    entrega = { n: 0, total: 3, ganhos: 0 };
    proximaEntrega();
    if (CV.jogador.bike) CV.jogador.bike.pizza.visible = true;
    CV.ui.aviso('Siga o marcador vermelho no radar', 2400);
  }
  function proximaEntrega() {
    const J = CV.jogador;
    const cand = CV.mundo.portas.filter(p => { const d = Math.hypot(p.x - J.x, p.z - J.z); return d > 70 && d < 230; });
    const p = U.pick(cand.length ? cand : CV.mundo.portas);
    entrega.dist = Math.hypot(p.x - J.x, p.z - J.z);
    entrega.tMax = 14 + entrega.dist / 6; entrega.t = entrega.tMax; entrega.estragou = false;
    entrega.alvo = addLugar({ id: 'entrega', nome: 'Entregar a pizza', icone: 'entrega', cor: '#ff4d6d', x: p.x, z: p.z, dinamico: true });
  }
  function concluiEntrega() {
    const e = entrega; if (!e) return;
    const base = Math.round(8 + e.dist * 0.05), gorjeta = e.estragou || e.t <= 0 ? 0 : Math.round(e.t / e.tMax * 10);
    const total = e.t > 0 ? base + gorjeta : Math.round(base * 0.4);
    C.ganha(total); e.ganhos += total; C.S.entregas++;
    CV.ui.bonus(e.t > 0 ? `ENTREGUE! +${U.dinheiro(total)}${gorjeta ? ' (gorjeta ' + U.dinheiro(gorjeta) + ')' : ''}` : `Pizza fria… +${U.dinheiro(total)}`);
    removeLugar('entrega'); e.alvo = null; e.n++;
    if (e.n < e.total) proximaEntrega();
    else { CV.ui.aviso(`Entregas concluídas: ${U.dinheiro(e.ganhos)}`, 2600); fimEntregas(); }
  }
  function cancelaEntregas(quieto) { if (!quieto) CV.ui.aviso('Entregas canceladas', 1800); fimEntregas(); }
  function fimEntregas() { removeLugar('entrega'); entrega = null; if (CV.jogador.bike) CV.jogador.bike.pizza.visible = false; }

  /* ---------------- save ---------------- */
  C.salvar = () => { if (C.antesDeSalvar) C.antesDeSalvar(); U.store.set(CHAVE, C.S); };
  C.carregar = () => U.store.get(CHAVE, null);
  C.apagar = () => { try { localStorage.removeItem(CHAVE); } catch (e) { /* ok */ } };
  C.entrega = () => entrega;
})();
