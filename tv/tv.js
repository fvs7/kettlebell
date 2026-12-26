/* Modo TV: ES5 puro, sem módulos, para o navegador da TV (Samsung/Tizen) e para espelhar o celular.
   Não lê nem grava os dados do app: só mostra a sequência. Controle: setas, OK e Voltar. */
(function () {
  'use strict';
  var raiz = document.getElementById('tv');
  var est = { tela: 'menu', prog: 'original', dia: null, passos: [], i: 0, descanso: 90, foco: 0, timer: null, fimEm: 0, anim: null };
  try { var salvo = JSON.parse(localStorage.getItem('kb-tv') || '{}'); if (salvo.prog) est.prog = salvo.prog; if (salvo.descanso) est.descanso = salvo.descanso; } catch (e) {}
  function guardar() { try { localStorage.setItem('kb-tv', JSON.stringify({ prog: est.prog, descanso: est.descanso })); } catch (e) {} }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(s) { s = Math.max(0, Math.ceil(s)); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function segundosDe(alvo) { var m = /(\d+)\s*s\b/.exec(alvo) || /(\d+)\s*min/.exec(alvo); if (!m) return 0; var nums = alvo.match(/\d+/g); var v = Number(nums[nums.length - 1]); return /min/.test(alvo) ? v * 60 : v; }

  var ctx = null;
  function bip(n) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = ctx || new AC(); if (ctx.resume) ctx.resume();
      for (var k = 0; k < (n || 1); k++) {
        var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + k * 0.3;
        o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.22);
      }
    } catch (e) {}
  }

  function figura(chave) {
    var f = TV_FIGS[chave] || TV_FIGS.descanso;
    return '<svg class="anim" viewBox="' + f.vb + '" data-fig="' + chave + '"><line class="ground" x1="0" y1="180" x2="200" y2="180"/>' + f.props + '<g class="fig">' + f.q[0] + '</g></svg>';
  }
  function animar() {
    if (est.anim) clearInterval(est.anim);
    var svgs = raiz.querySelectorAll('svg[data-fig]');
    if (!svgs.length) return;
    var n = 0;
    est.anim = setInterval(function () {
      n++;
      for (var k = 0; k < svgs.length; k++) {
        var f = TV_FIGS[svgs[k].getAttribute('data-fig')];
        if (f) svgs[k].querySelector('.fig').innerHTML = f.q[n % f.q.length];
      }
    }, 110);
  }

  function prog() { return TV_PROGRAMAS[est.prog]; }

  function montarPassos(dia) {
    var p = prog(), out = [];
    var aq = p.aquecimento;
    for (var a = 0; a < aq.length; a++) out.push({ ex: aq[a][0], alvo: aq[a][1], rot: 'Aquecimento geral', k: a + 1, de: aq.length });
    var itens = dia.itens || [];
    var rounds = dia.rounds || 1;
    for (var r = 1; r <= rounds; r++) {
      for (var j = 0; j < itens.length; j++) {
        if (itens[j][0] === 'aqDia' && r > 1) continue;
        out.push({ ex: itens[j][0], alvo: itens[j][1], rot: dia.descanso ? 'Recuperação' : (rounds > 1 ? 'Round ' + r + ' de ' + rounds : (dia.desafio ? 'Desafio' : 'Treino')), k: j + 1, de: itens.length });
      }
      if (r < rounds) out.push({ ex: 'descanso', alvo: est.descanso + ' s', rot: 'Descanso entre rounds', descansoRound: true });
    }
    return out;
  }

  // ---------- telas ----------
  function telaMenu() {
    var p = prog(), h = '';
    h += '<header class="tv-topo"><h1>Kettlebell na TV</h1><p>' + esc(p.descricao) + '</p></header>';
    h += '<div class="tv-abas">';
    for (var k in TV_PROGRAMAS) h += '<button class="tv-btn' + (k === est.prog ? ' on' : '') + '" data-f data-acao="prog" data-v="' + k + '">' + esc(TV_PROGRAMAS[k].nome) + '</button>';
    h += '<button class="tv-btn" data-f data-acao="mudou">O que mudou e por quê</button>';
    h += '<button class="tv-btn" data-f data-acao="desc">Descanso entre rounds: ' + est.descanso + ' s</button></div>';
    h += '<div class="tv-dias">';
    for (var i = 0; i < p.dias.length; i++) {
      var d = p.dias[i];
      var sub = d.bloqueado ? 'Fica para depois' : d.descanso ? (d.ativo ? 'Descanso ativo' : 'Descanso') : (d.desafio ? 'Desafio' : d.rounds + ' rounds · ' + d.itens.filter(function (x) { return x[0] !== 'aqDia'; }).length + ' exercícios');
      h += '<button class="tv-dia' + (d.descanso || d.bloqueado ? ' calmo' : '') + '" data-f data-acao="dia" data-v="' + i + '"><b>Dia ' + d.n + '</b><span>' + esc(sub) + '</span></button>';
    }
    h += '</div><p class="tv-dica">Setas para escolher · OK para abrir</p>';
    return h;
  }

  function telaDia() {
    var p = prog(), d = p.dias[est.dia], h = '';
    h += '<header class="tv-topo"><h1>Dia ' + d.n + ' · ' + esc(p.nome) + '</h1>';
    if (d.nota) h += '<p>' + esc(d.nota) + '</p>';
    h += '</header>';
    if (d.bloqueado) {
      h += '<div class="tv-linha"><button class="tv-btn prim" data-f data-acao="voltar">Voltar</button></div>';
      return h;
    }
    if (d.descanso && !d.itens) {
      h += '<p class="tv-grande">Dia de descanso. Recupere-se para o próximo treino.</p><div class="tv-linha"><button class="tv-btn prim" data-f data-acao="voltar">Voltar</button></div>';
      return h;
    }
    h += '<div class="tv-cols"><div><h2>Aquecimento</h2><ol>';
    for (var a = 0; a < p.aquecimento.length; a++) h += '<li>' + esc(TV_EX[p.aquecimento[a][0]].nome) + ' <b>' + esc(p.aquecimento[a][1]) + '</b></li>';
    h += '</ol></div><div><h2>' + (d.descanso ? 'Recuperação' : (d.rounds > 1 ? d.rounds + ' rounds de' : 'Sequência')) + '</h2><ol>';
    for (var j = 0; j < d.itens.length; j++) {
      var ex = TV_EX[d.itens[j][0]];
      h += '<li>' + esc(ex.nome) + ' <b>' + esc(d.itens[j][1]) + '</b>' + (ex.alerta && est.prog === 'original' ? ' <span class="tv-alerta">!</span>' : '') + '</li>';
    }
    h += '</ol></div></div>';
    if (est.prog === 'original' && /swing|highPull|thruster/.test(JSON.stringify(d.itens))) h += '<p class="tv-aviso">! Este dia tem movimentos que o seu plano ainda deixa de fora (swing, high pull). A versão adaptada troca por variações com apoio.</p>';
    h += '<div class="tv-linha"><button class="tv-btn prim" data-f data-acao="comecar">Começar</button>';
    var lista = tvListaYoutube(d, est.prog);
    if (lista) h += '<a class="tv-btn" data-f href="' + lista + '" target="_blank" rel="noopener">Abrir os vídeos no YouTube</a>';
    h += '<button class="tv-btn" data-f data-acao="voltar">Voltar</button></div>';
    return h;
  }

  function telaPasso() {
    var p = est.passos[est.i], ex = TV_EX[p.ex], d = prog().dias[est.dia];
    var prox = est.passos[est.i + 1];
    var seg = segundosDe(p.alvo);
    var h = '<div class="tv-passo">';
    h += '<div class="tv-fig">' + figura(ex.fig) + '</div><div class="tv-info">';
    h += '<p class="tv-rot">Dia ' + d.n + ' · ' + esc(p.rot) + (p.de ? ' · ' + p.k + '/' + p.de : '') + '</p>';
    h += '<h1>' + esc(ex.nome) + '</h1>';
    h += '<p class="tv-alvo">' + esc(p.alvo) + (/^\d+$/.test(p.alvo) ? ' <small>repetições</small>' : '') + '</p>';
    if (seg) h += '<p class="tv-relogio" id="tv-rel">' + fmt(est.timer ? (est.fimEm - Date.now()) / 1000 : seg) + '</p>';
    if (ex.alerta && est.prog === 'original') h += '<p class="tv-aviso">! ' + esc(TV_ALERTAS[ex.alerta]) + '</p>';
    h += '<p class="tv-prox">' + (prox ? 'Próximo: ' + esc(TV_EX[prox.ex].nome) + ' · ' + esc(prox.alvo) : 'Último do dia') + '</p>';
    h += '<div class="tv-linha">';
    h += '<button class="tv-btn prim" data-f data-acao="ok">' + (seg && !est.timer && !p.descansoRound && est.feito !== est.i ? 'Iniciar ' + fmt(seg) : (prox ? 'Próximo' : 'Terminar')) + '</button>';
    if (ex.video) h += '<a class="tv-btn" data-f href="https://www.youtube.com/watch?v=' + ex.video + '" target="_blank" rel="noopener">Vídeo</a>';
    h += '<button class="tv-btn" data-f data-acao="sair">Sair</button></div>';
    h += '<p class="tv-dica">◀ ▶ anterior/próximo · OK ' + (seg ? 'inicia o tempo ou avança' : 'avança') + ' · Voltar sai</p>';
    h += '</div></div>';
    return h;
  }

  function telaMudou() {
    var h = '<header class="tv-topo"><h1>O que mudou na versão adaptada</h1><p>A escolha de qual seguir é sua. Com lesão ou tratamento, confirme com o médico antes de começar.</p></header><table class="tv-tab"><tr><th>No PDF</th><th>Na adaptada</th><th>Por quê</th></tr>';
    for (var i = 0; i < TV_MUDANCAS.length; i++) h += '<tr><td>' + esc(TV_MUDANCAS[i][0]) + '</td><td>' + esc(TV_MUDANCAS[i][1]) + '</td><td>' + esc(TV_MUDANCAS[i][2]) + '</td></tr>';
    h += '</table><div class="tv-linha"><button class="tv-btn prim" data-f data-acao="voltar">Voltar</button></div>';
    return h;
  }

  function render() {
    var h = est.tela === 'menu' ? telaMenu() : est.tela === 'dia' ? telaDia() : est.tela === 'mudou' ? telaMudou() : telaPasso();
    raiz.innerHTML = h;
    focar(est.tela === 'menu' ? Math.min(est.foco, focaveis().length - 1) : 0);
    animar();
  }

  function focaveis() { return raiz.querySelectorAll('[data-f]'); }
  function focar(n) {
    var f = focaveis(); if (!f.length) return;
    est.foco = (n + f.length) % f.length;
    f[est.foco].focus();
  }

  function pararTimer() { if (est.timer) clearInterval(est.timer); est.timer = null; }
  function iniciarTimer(seg) {
    pararTimer();
    est.fimEm = Date.now() + seg * 1000;
    var avisou = false;
    est.timer = setInterval(function () {
      var r = (est.fimEm - Date.now()) / 1000, el = document.getElementById('tv-rel');
      if (el) el.innerHTML = fmt(r);
      if (!avisou && r <= 5 && r > 0) { avisou = true; bip(1); }
      if (r <= 0) { pararTimer(); bip(3); est.feito = est.i; if (est.passos[est.i] && est.passos[est.i].descansoRound) irPasso(est.i + 1); else render(); }
    }, 250);
    render();
  }
  function irPasso(n) {
    pararTimer();
    if (n < 0) return;
    if (n >= est.passos.length) { est.tela = 'dia'; render(); return; }
    est.i = n;
    est.feito = -1;
    var p = est.passos[n];
    if (p.descansoRound) { est.tela = 'passo'; iniciarTimer(est.descanso); return; }
    est.tela = 'passo';
    render();
  }

  function agir(el) {
    var a = el.getAttribute('data-acao'), v = el.getAttribute('data-v');
    if (!a) return;
    if (a === 'prog') { est.prog = v; guardar(); est.foco = 0; render(); }
    else if (a === 'desc') { est.descanso = est.descanso === 60 ? 90 : est.descanso === 90 ? 120 : 60; guardar(); render(); }
    else if (a === 'mudou') { est.tela = 'mudou'; render(); }
    else if (a === 'dia') { est.dia = Number(v); est.tela = 'dia'; render(); }
    else if (a === 'voltar') { est.tela = est.tela === 'dia' || est.tela === 'mudou' ? 'menu' : 'dia'; pararTimer(); render(); }
    else if (a === 'comecar') { est.passos = montarPassos(prog().dias[est.dia]); irPasso(0); }
    else if (a === 'sair') { pararTimer(); est.tela = 'dia'; render(); }
    else if (a === 'ok') {
      var p = est.passos[est.i], seg = segundosDe(p.alvo);
      if (seg && !est.timer && !p.descansoRound && est.feito !== est.i) { bip(1); iniciarTimer(seg); }
      else irPasso(est.i + 1);
    }
  }

  raiz.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== raiz && !el.getAttribute('data-acao')) el = el.parentNode;
    if (el && el !== raiz) { e.preventDefault(); agir(el); }
  });

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    var voltar = k === 10009 || k === 461 || k === 8 || k === 27;
    if (voltar) {
      if (est.tela !== 'menu') { e.preventDefault(); pararTimer(); est.tela = est.tela === 'passo' ? 'dia' : 'menu'; render(); }
      return;
    }
    if (est.tela === 'passo' && (k === 37 || k === 39)) { e.preventDefault(); irPasso(est.i + (k === 39 ? 1 : -1)); return; }
    if (k >= 37 && k <= 40) { e.preventDefault(); focar(est.foco + (k === 39 || k === 40 ? 1 : -1)); return; }
    if (k === 13) {
      var at = document.activeElement;
      if (at && at.getAttribute && at.getAttribute('data-acao')) { e.preventDefault(); agir(at); }
    }
  });

  // Tizen: pede as teclas de mídia se a API existir (não obrigatório)
  try { if (window.tizen && tizen.tvinputdevice) tizen.tvinputdevice.registerKey('MediaPlayPause'); } catch (e) {}

  window.TV_TESTE = { est: est, render: render, agir: agir, montarPassos: montarPassos, segundosDe: segundosDe };
  render();
})();
