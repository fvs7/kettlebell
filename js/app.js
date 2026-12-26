// App de treino com kettlebell — Fase 1. Sem dependências. Dados só no aparelho.
import * as db from './db.js';
import * as R from './rules.js';
import * as dev from './device.js';
import { CONFIG } from './config.js';
import { EXERCICIOS, SWING, NOMES_MUSCULOS } from './data/exercises.js';
import { TREINOS, AQUECIMENTO, VOLTA_CALMA } from './data/plan.js';
import { ANIMS } from './data/anims.js';
import { staticSvg, play } from './anim.js';
import * as V from './video.js';

const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let ativa = null;      // treino em andamento
let contagem = null;   // cronômetro em uso
let cfg = { descanso: CONFIG.DESCANSO_PADRAO, som: true, vibrar: true };
let aquecTimer = null;
let cam = null;          // { stream, rec }
let urls = [];           // object URLs da tela atual
let painel = { ano: null, mes: null, ex: 'agachamento' };
let escolhido = null;    // treino escolhido na tela inicial (null = o sugerido)
const exsDoTreino = (tid) => TREINOS[tid].blocos.flatMap((b) => b.alternados || [b.exercicio]);

const AVISO_SEGURANCA = 'Pare e procure atendimento se sentir dor no peito, tontura ou falta de ar fora do normal.';

// ---------- utilidades ----------
function animSvg(key, size = 200) {
  return staticSvg(ANIMS[key], size).replace('<svg', `<svg data-anim="${key}"`);
}
// Bloco do boneco 3D (com o SVG 2D por baixo, caso o 3D não carregue)
function vista3d(id, size = 220, vistaIni = 'tres') {
  const ex = EXERCICIOS[id];
  const nomes = (l) => l.map((m) => NOMES_MUSCULOS[m]).join(', ');
  return `<div class="v3d" data-ex="${id}" data-vista="${vistaIni}">
    <div class="v3d-palco">${animSvg(ex.anim, size)}</div>
    <div class="v3d-ctrl" hidden>
      <button type="button" data-v="tres" class="on">3/4</button><button type="button" data-v="lado">Lado</button>
      <button type="button" data-v="frente">Frente</button><button type="button" data-v="pares">Início e fim</button>
      <button type="button" data-v="lento">Lento</button></div>
    <p class="legenda"><span class="dot prim"></span>${esc(nomes(ex.musculos.prim))}${ex.musculos.sec.length ? ` <span class="dot sec"></span>${esc(nomes(ex.musculos.sec))}` : ''} <span class="dot foco"></span>articulações em foco</p>
    <ul class="pontos">${ex.pontos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
  </div>`;
}

let modulo3d = null;
function temWebGL() {
  try { const cv = document.createElement('canvas'); return !!(cv.getContext('webgl2') || cv.getContext('webgl')); } catch { return false; }
}
function ligar3d() {
  const blocos = $app.querySelectorAll('.v3d');
  if (!blocos.length || !temWebGL()) return;
  modulo3d = modulo3d || import('./mannequin3d.js');
  modulo3d.then((m) => {
    blocos.forEach((b) => {
      if (!b.isConnected) return;
      const ex = EXERCICIOS[b.dataset.ex];
      const palco = b.querySelector('.v3d-palco');
      const v = m.iniciar3D(palco, ANIMS[ex.anim], { foco: ex.foco, musculos: ex.musculos });
      if (!v) return;
      palco.querySelector('svg')?.remove();
      const ctrl = b.querySelector('.v3d-ctrl');
      ctrl.hidden = false;
      if (b.dataset.vista && b.dataset.vista !== 'tres') {
        v.vista(b.dataset.vista);
        ctrl.querySelectorAll('[data-v=tres],[data-v=lado],[data-v=frente]').forEach((x) => x.classList.toggle('on', x.dataset.v === b.dataset.vista));
      }
      let lento = false, pares = false;
      ctrl.addEventListener('click', (e) => {
        const bt = e.target.closest('[data-v]');
        if (!bt) return;
        const k = bt.dataset.v;
        if (k === 'lento') { lento = !lento; v.lento(lento); bt.classList.toggle('on', lento); return; }
        if (k === 'pares') { pares = !pares; v.pares(pares); bt.classList.toggle('on', pares); if (pares) ctrl.querySelectorAll('[data-v=tres],[data-v=frente]').forEach((x) => x.classList.remove('on')); return; }
        v.vista(k);
        ctrl.querySelectorAll('[data-v=tres],[data-v=lado],[data-v=frente]').forEach((x) => x.classList.toggle('on', x === bt));
      });
    });
  }).catch(() => { /* fica o 2D */ });
}

function ligarAnimacoes() {
  $app.querySelectorAll('svg[data-anim]').forEach((svg) => play(svg, ANIMS[svg.dataset.anim]));
}
function pararCronometros() {
  if (contagem) contagem.parar();
  contagem = null;
  if (aquecTimer) clearInterval(aquecTimer);
  aquecTimer = null;
  if (cam) { cam.rec?.parar(); V.fecharCamera(cam.stream); cam = null; if (!ativa) dev.telaLigada(false); }
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
}
const urlDe = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
const nomeVideo = (v) => `kettlebell-${v.exerciseId}-${new Date(v.criadoEm).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${V.extensao(v.mime)}`;
const ir = (rota) => { location.hash = '#' + rota; };
async function estadosEx() {
  const lista = await db.all('exerciseState');
  return Object.fromEntries(lista.map((e) => [e.exerciseId, e]));
}
const nivelDe = (estados, id) => estados[id]?.nivel ?? 0;
const etapaTxt = (estados, id) => (estados[id]?.etapa && estados[id].etapa !== 'reps' ? `, ${R.NOME_ETAPA[estados[id].etapa]}` : '');

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

function nav(atual) {
  const it = [['/', 'Início'], ['/painel', 'Painel'], ['/fichas', 'Fichas'], ['/historico', 'Histórico'], ['/ajustes', 'Ajustes']];
  return `<nav class="nav">${it.map(([r, n]) => `<a href="#${r}" class="${r === atual ? 'on' : ''}">${n}</a>`).join('')}</nav>`;
}
const faixaSeguranca = () => `<div class="faixa-seg" role="note">${AVISO_SEGURANCA}</div>`;

async function salvarAtiva() {
  if (ativa) await db.setMeta('sessaoAtiva', ativa);
  else await db.delMeta('sessaoAtiva');
}
async function carregarAtiva() {
  if (ativa) return ativa;
  const a = await db.getMeta('sessaoAtiva');
  if (a && Date.now() - a.inicio < CONFIG.SESSAO_ATIVA_HORAS * 3600e3) ativa = a;
  return ativa;
}

// ---------- telas ----------
const TELAS = {
  async '/'() {
    const perfil = await db.get('profile', 'me');
    const [sessoes, series, estados, ultBackup] = await Promise.all([db.all('sessions'), db.all('sets'), estadosEx(), db.getMeta('ultimoBackupEm')]);
    await carregarAtiva();
    const prox = R.proximoTreino(sessoes);
    const tid = escolhido && TREINOS[escolhido] ? escolhido : prox;
    const t = TREINOS[tid];
    const exs = exsDoTreino(tid);
    const sugest = exs.map((id) => ({ id, s: R.sugerirProgressao(EXERCICIOS[id], id, sessoes, series, estados[id] || {}) })).filter((x) => x.s.tipo !== 'sem-dados');
    const feitas = sessoes.filter((s) => s.fim).sort((a, b) => b.inicio - a.inicio);
    const ult = feitas[0];
    const avisos = [];
    for (const id of Object.keys(EXERCICIOS)) {
      if (R.progressaoTravada(id, sessoes, series)) avisos.push(`${EXERCICIOS[id].nome}: progressão travada por dor recente.`);
      if (estados[id]?.sugerirFacil) avisos.push(`${EXERCICIOS[id].nome}: dor registrada, use a versão mais fácil.`);
    }
    const semAviso = !perfil.avisoMedicoAceitoEm;
    return `
      <header class="topo"><h1>Kettlebell</h1><span class="sub">${esc(perfil.kettlebellKg)} kg · ${esc(perfil.diasSemana)}x por semana</span></header>
      ${semAviso ? blocoAvisoMedico(perfil) : ''}
      ${ativa ? `<section class="card destaque"><h2>Treino em andamento</h2><p>${TREINOS[ativa.treino].nome}, passo ${ativa.idx + 1} de ${ativa.passos.length}.</p>
        <div class="linha"><a class="btn prim" href="#/treino">Continuar</a><button class="btn" data-act="descartar">Encerrar</button></div></section>` : ''}
      <section class="card">
        <div class="abas" role="tablist">${Object.keys(TREINOS).map((k) => `<button type="button" role="tab" class="${k === tid ? 'on' : ''}" aria-selected="${k === tid}" data-act="escolher" data-t="${k}">${TREINOS[k].nome}${k === prox ? ' <small>sugerido</small>' : ''}</button>`).join('')}</div>
        <ul class="lista-ex">${exs.map((id, i) => `<li><a href="#/ver/${tid}/${i}"><strong>${esc(EXERCICIOS[id].nome)}</strong><span>${esc(EXERCICIOS[id].niveis[nivelDe(estados, id)])}${etapaTxt(estados, id)} · 3 × ${R.textoAlvo(EXERCICIOS[id], nivelDe(estados, id))}</span></a></li>`).join('')}</ul>
        <a class="btn grande" href="#/ver/${tid}/0">Ver os exercícios do ${t.nome}</a>
        <p class="nota">Aquecimento de 5 min obrigatório antes do primeiro exercício.</p>
        <button class="btn prim grande" data-act="aquecer" data-treino="${tid}" ${semAviso || ativa ? 'disabled' : ''}>Começar o ${t.nome} pelo aquecimento</button>
      </section>
      <section class="card"><h2>Programa de 7 dias na TV</h2><p class="nota">Sequência do PDF e versão adaptada ao seu plano, com letras grandes e controle remoto. Abra no navegador da TV ou espelhe a tela do celular.</p><a class="btn" href="./tv.html">Abrir o modo TV</a></section>
      ${sugest.length ? `<section class="card"><h2>Progressão</h2><ul class="prog">${sugest.map(({ id, s }) => `<li><strong>${esc(EXERCICIOS[id].nome)}</strong><span>${esc(s.msg)}</span>
        ${s.novo ? `<button class="btn peq" data-act="aplicarProg" data-ex="${id}" data-novo='${esc(JSON.stringify(s.novo))}'>Aplicar</button>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${avisos.length ? `<section class="card alerta-leve"><h2>Atenção</h2><ul>${avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></section>` : ''}
      ${R.precisaBackup(ultBackup, feitas.length) ? `<section class="card"><p>Seu último backup tem mais de ${CONFIG.BACKUP_DIAS} dias (ou nunca foi feito). Os dados só existem neste celular.</p><a class="btn" href="#/ajustes">Fazer backup</a></section>` : ''}
      ${ult ? `<section class="card"><h2>Último treino</h2><p>${R.fmtData(ult.inicio)} · ${TREINOS[ult.treino].nome} · ${Math.round((ult.fim - ult.inicio) / 60000)} min${ult.esforcoSessao ? ` · esforço ${ult.esforcoSessao}/10` : ''}</p></section>` : ''}
      ${faixaSeguranca()}${nav('/')}`;
  },

  async '/perfil'() {
    const p = (await db.get('profile', 'me')) || { kettlebellKg: 16, diasSemana: 3, minutosSessao: 25, objetivo: 'emagrecimento' };
    const novo = !p.id;
    const campo = (n, rot, tipo = 'number', extra = '') => `<label>${rot}<input name="${n}" type="${tipo}" value="${esc(p[n] ?? '')}" ${extra}></label>`;
    return `
      <header class="topo"><h1>${novo ? 'Bem-vindo' : 'Perfil'}</h1></header>
      ${novo ? '<p class="nota">Os dados ficam só neste celular. Nada é enviado.</p>' : ''}
      <form class="card form" id="f-perfil">
        ${campo('idade', 'Idade', 'number', 'min="10" max="100" inputmode="numeric"')}
        ${campo('alturaCm', 'Altura (cm)', 'number', 'min="100" max="230" inputmode="numeric"')}
        ${campo('pesoKg', 'Peso (kg)', 'number', 'min="30" max="300" step="0.1" inputmode="decimal"')}
        ${campo('kettlebellKg', 'Kettlebell (kg)', 'number', 'min="1" max="60" required inputmode="numeric"')}
        ${campo('diasSemana', 'Treinos por semana', 'number', 'min="1" max="7" required')}
        ${campo('minutosSessao', 'Minutos por sessão', 'number', 'min="10" max="90" required')}
        <label>Objetivo<select name="objetivo">${['emagrecimento', 'força', 'condicionamento'].map((o) => `<option ${p.objetivo === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
        <label>Lesões ou condições de saúde<textarea name="lesoes" rows="2" placeholder="ex.: dor lombar às vezes">${esc(p.lesoes)}</textarea></label>
        <label>Tratamentos em andamento<textarea name="tratamento" rows="2" placeholder="ex.: medicamento em uso">${esc(p.tratamento)}</textarea></label>
        <button class="btn prim grande">Salvar</button>
      </form>
      ${novo ? '' : nav('')}`;
  },

  async '/aquecimento'(tArg) {
    if (await carregarAtiva()) { ir('/treino'); return ''; }
    const prox = TREINOS[tArg] ? tArg : R.proximoTreino(await db.all('sessions'));
    return `
      <header class="topo"><a href="#/" class="voltar">‹</a><h1>Aquecimento</h1><span class="sub" id="aq-tempo">0:00</span></header>
      <p class="nota">Marque cada item ao terminar. O ${TREINOS[prox].nome} só libera com tudo marcado.</p>
      <ul class="aquec">${AQUECIMENTO.map((a) => `
        <li><label class="aq-item">${animSvg(a.anim, 84)}<span><strong>${esc(a.nome)}</strong><small>${esc(a.dose)}</small></span>
        <input type="checkbox" data-aq="${a.id}"></label></li>`).join('')}</ul>
      <button class="btn prim grande" data-act="iniciar" data-treino="${prox}" disabled id="btn-iniciar">Começar ${TREINOS[prox].nome}</button>
      ${faixaSeguranca()}`;
  },

  async '/treino'() {
    if (!(await carregarAtiva())) { ir('/'); return ''; }
    const passo = ativa.passos[ativa.idx];
    const ex = EXERCICIOS[passo.exId];
    const estados = await estadosEx();
    const nivel = nivelDe(estados, passo.exId);
    const topo = `<header class="topo treino"><span>${TREINOS[ativa.treino].nome} · ${ativa.idx + 1}/${ativa.passos.length}</span>
      <button class="btn perigo peq" data-act="parar">Parar treino</button></header>
      <div class="linha passos-nav"><button class="btn peq" data-act="passoAnterior" ${ativa.idx === 0 ? 'disabled' : ''}>‹ Voltar</button>
      <button class="btn peq" data-act="pularPasso">${ativa.idx + 1 < ativa.passos.length ? 'Pular ›' : 'Pular e encerrar'}</button></div>`;

    if (ativa.fase === 'descanso') {
      const prox = EXERCICIOS[passo.exId];
      return `${topo}
        ${ativa.msg ? `<div class="card alerta-leve">${esc(ativa.msg)}</div>` : ''}
        <section class="descanso"><p class="rot">Descanso</p><p class="relogio" id="relogio">--</p>
        <div class="linha"><button class="btn" data-act="mais30">+30 s</button><button class="btn prim" data-act="pular">Pular</button></div></section>
        <section class="card"><p class="rot">Próximo</p><h2>${esc(prox.nome)}</h2><p>Série ${passo.serie} de ${passo.total} · ${R.textoAlvo(prox, nivelDe(estados, passo.exId))}</p></section>
        ${faixaSeguranca()}`;
    }

    if (ativa.fase === 'tempo') {
      const lados = ex.unilateral ? ['esquerdo', 'direito'] : [null];
      const lado = lados[ativa.ladoIdx || 0];
      const rodando = !!ativa.tempoFim;
      return `${topo}
        <section class="card centro"><h2>${esc(ex.nome)}</h2>
        <p>Série ${passo.serie} de ${passo.total}${lado ? ` · lado ${lado}` : ''} · alvo ${R.textoAlvo(ex, nivel)}</p>
        ${animSvg(ex.anim, 180)}
        <p class="relogio" id="relogio">${R.fmtTempo(R.alvoDe(ex, nivel)[1])}</p>
        ${rodando ? '<button class="btn grande" data-act="pararTempo">Parei antes</button>'
          : `<button class="btn prim grande" data-act="iniciarTempo">${lado ? `Começar lado ${lado}` : 'Começar'}</button>`}
        </section>${faixaSeguranca()}`;
    }

    if (ativa.fase === 'registro') return topo + (await formRegistro(passo, ex, nivel));

    // fase 'exercicio'
    return `${topo}
      <section class="card centro">
        <p class="rot">Série ${passo.serie} de ${passo.total}</p>
        <h2>${esc(ex.nome)}</h2>
        <p class="nivel">${esc(ex.niveis[nivel])}${etapaTxt(estados, passo.exId)}</p>
        ${vista3d(passo.exId)}
        <p class="alvo">${R.textoAlvo(ex, nivel)}</p>
        <p class="nota">Pare com 2 a 3 repetições de sobra.</p>
        <div class="linha"><a class="btn" href="#/ficha/${passo.exId}">Ficha</a>
        ${ex.tipo === 'tempo' ? '<button class="btn prim" data-act="irTempo">Ir para o cronômetro</button>'
          : `<a class="btn" href="#/gravar/${passo.exId}">Filmar a série</a><button class="btn prim" data-act="registrar">Terminei a série</button>`}</div>
      </section>${faixaSeguranca()}`;
  },

  async '/ver'(arg) {
    const [tid, iStr] = String(arg || '').split('/');
    if (!TREINOS[tid]) { ir('/'); return ''; }
    const exs = exsDoTreino(tid);
    const i = Math.max(0, Math.min(exs.length - 1, Number(iStr) || 0));
    const id = exs[i];
    const ex = EXERCICIOS[id];
    const estados = await estadosEx();
    const nivel = nivelDe(estados, id);
    const ant = i > 0 ? `#/ver/${tid}/${i - 1}` : null;
    const prox = i < exs.length - 1 ? `#/ver/${tid}/${i + 1}` : null;
    return `
      <header class="topo"><a href="#/" class="voltar" aria-label="Voltar">‹</a><h1>${TREINOS[tid].nome}</h1><span class="sub">${i + 1} de ${exs.length}</span></header>
      <div class="abas">${exs.map((e, k) => `<a class="${k === i ? 'on' : ''}" href="#/ver/${tid}/${k}">${k + 1}. ${esc(EXERCICIOS[e].nome.split(' ')[0])}</a>`).join('')}</div>
      <section class="card centro">
        <h2>${esc(ex.nome)}</h2>
        <p class="nivel">${esc(ex.niveis[nivel])}${etapaTxt(estados, id)}</p>
        ${vista3d(id)}
        <p class="alvo">3 × ${R.textoAlvo(ex, nivel)}</p>
        <p class="nota">Só visualização: nada é registrado nesta tela.</p>
      </section>
      <section class="card"><h2>Passo a passo</h2><ol>${ex.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
        <a class="btn" href="#/ficha/${id}">Ficha completa</a></section>
      <div class="linha">${ant ? `<a class="btn" href="${ant}">‹ Anterior</a>` : '<span></span>'}${prox ? `<a class="btn prim" href="${prox}">Próximo ›</a>` : `<a class="btn prim" href="#/">Voltar ao início</a>`}</div>
      ${faixaSeguranca()}${nav('')}`;
  },

  async '/fim'() {
    const id = await db.getMeta('ultimaSessao');
    const s = id && (await db.get('sessions', id));
    if (!s) { ir('/'); return ''; }
    const series = await db.porIndice('sets', 'sessionId', s.id);
    const r = R.resumoSessao(series);
    return `
      <header class="topo"><h1>Fim do treino</h1></header>
      ${s.encerradaPorAlerta ? `<section class="card perigo-card"><p>Treino encerrado por sinal de alerta. ${AVISO_SEGURANCA}</p></section>` : ''}
      <section class="card"><div class="numeros">
        <div><b>${Math.max(1, Math.round((s.fim - s.inicio) / 60000))}</b><span>min</span></div>
        <div><b>${r.series}</b><span>séries</span></div>
        <div><b>${r.reps}</b><span>reps</span></div>
        <div><b>${r.segundos}</b><span>s em isometria/caminhada</span></div></div>
        ${r.comDor ? `<p class="aviso">${r.comDor} série(s) com dor registrada. A progressão desses exercícios fica travada.</p>` : ''}
      </section>
      <section class="card"><h2>Volta à calma</h2><p>${VOLTA_CALMA}</p></section>
      <form class="card form" id="f-fim">
        <label>Esforço geral da sessão: <output id="o-esf">${s.esforcoSessao || 6}</output>/10
          <input type="range" name="esforcoSessao" min="1" max="10" value="${s.esforcoSessao || 6}" data-out="o-esf"></label>
        <label>Observação<textarea name="observacao" rows="2">${esc(s.observacao)}</textarea></label>
        <button class="btn prim grande">Salvar e voltar ao início</button>
      </form>`;
  },

  async '/alerta'(tipo) {
    const lombar = tipo === 'lombar';
    return `
      <section class="alerta-tela">
        <h1>Pare o treino agora</h1>
        ${lombar
          ? '<p>Dor que desce para a perna, formigamento ou perda de força precisam de avaliação médica antes do próximo treino.</p>'
          : '<p>Sente-se ou deite-se em lugar seguro. Se a dor no peito, a tontura ou a falta de ar não passarem em poucos minutos, piorarem ou forem fortes, ligue para o SAMU.</p><a class="btn perigo grande" href="tel:192">Ligar 192 (SAMU)</a>'}
        <p class="nota">O app não dá diagnóstico.</p>
        <a class="btn grande" href="#/fim">Ver resumo do treino</a>
      </section>`;
  },

  async '/fichas'() {
    const [estados, sessoes, series] = await Promise.all([estadosEx(), db.all('sessions'), db.all('sets')]);
    const sw = R.statusSwing(sessoes, series, estados.terra);
    return `
      <header class="topo"><h1>Fichas</h1></header>
      <ul class="fichas">${Object.entries(EXERCICIOS).map(([id, ex]) => `
        <li><a href="#/ficha/${id}">${animSvg(ex.anim, 72)}<span><strong>${esc(ex.nome)}</strong>
        <small>${esc(ex.niveis[nivelDe(estados, id)])}${R.progressaoTravada(id, sessoes, series) ? ' · travado por dor' : ''}</small></span></a></li>`).join('')}
        <li class="bloqueado"><div><span class="cadeado" aria-hidden="true">🔒</span><span><strong>${SWING.nome}</strong><small>${esc(SWING.descricao)}</small>
        <ul class="crit">${sw.criterios.map((c) => `<li class="${c.ok ? 'ok' : ''}">${c.ok ? '✓' : '○'} ${esc(c.txt)}</li>`).join('')}</ul>
        <small>${sw.liberado ? 'Critérios cumpridos. A ficha do swing chega na Fase 2.' : 'Bloqueado.'}</small></span></div></li>
      </ul>${nav('/fichas')}`;
  },

  async '/ficha'(id) {
    const ex = EXERCICIOS[id];
    if (!ex) { ir('/fichas'); return ''; }
    const est = (await db.get('exerciseState', id)) || { exerciseId: id };
    const [sessoes, series] = await Promise.all([db.all('sessions'), db.all('sets')]);
    const travado = R.progressaoTravada(id, sessoes, series);
    const nivel = est.nivel ?? 0;
    const nVid = (await db.videosSemBlob()).filter((v) => v.exerciseId === id).length;
    return `
      <header class="topo"><button class="voltar" data-act="voltar" aria-label="Voltar">‹</button><h1>${esc(ex.nome)}</h1></header>
      <section class="card centro">${vista3d(id, 240)}
        <p class="nota">Arraste o boneco para girar. Ele mostra a trajetória e os músculos principais; o passo a passo abaixo é a referência.</p></section>
      <section class="card form">
        <label>Versão em uso<select data-nivel="${id}">${ex.niveis.map((n, i) => `<option value="${i}" ${i === nivel ? 'selected' : ''}>${i + 1}. ${esc(n)}</option>`).join('')}</select></label>
        ${travado ? '<p class="aviso">Progressão travada: houve dor nas últimas sessões. Só suba de versão depois de 2 sessões sem dor.</p>' : ''}
        ${est.sugerirFacil ? '<p class="aviso">Dor registrada recentemente: considere a versão mais fácil.</p>' : ''}
        <p class="alvo">Alvo: 3 × ${R.textoAlvo(ex, nivel)}</p>
        ${est.etapa && est.etapa !== 'reps' ? `<p>Etapa atual: ${R.NOME_ETAPA[est.etapa]}.</p>` : ''}
        <p class="nota">${esc(R.sugerirProgressao(ex, id, sessoes, series, est).msg)}</p>
      </section>
      <section class="card"><h2>Seus vídeos</h2>
        <p>${nVid} vídeo(s) deste exercício${est.refVideoId ? ', um marcado como referência' : ''}.</p>
        <div class="linha"><a class="btn prim" href="#/gravar/${id}">Filmar</a><a class="btn" href="#/videos/${id}">Ver vídeos</a></div></section>
      <section class="card"><h2>Passo a passo</h2><ol>${ex.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></section>
      <section class="card"><h2>Erros comuns</h2><ul>${ex.erros.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></section>
      <section class="card"><h2>Respiração</h2><p>${esc(ex.respiracao)}</p></section>
      <section class="card"><h2>Mais fácil</h2><p>${esc(ex.maisFacil)}</p><h2>Mais difícil</h2><p>${esc(ex.maisDificil)}</p></section>
      <form class="card form" id="f-video" data-ex="${id}">
        <h2>Vídeo de referência</h2>
        <label>Link (cole um vídeo que você confia)<input name="url" type="url" placeholder="https://..." value="${esc(est.refVideoUrl)}"></label>
        <div class="linha"><button class="btn">Salvar link</button>
        ${est.refVideoUrl ? `<a class="btn prim" href="${esc(est.refVideoUrl)}" target="_blank" rel="noopener noreferrer">Abrir vídeo</a>` : ''}</div>
      </form>`;
  },

  async '/historico'() {
    const sessoes = (await db.all('sessions')).filter((s) => s.fim).sort((a, b) => b.inicio - a.inicio);
    const series = await db.all('sets');
    if (!sessoes.length) return `<header class="topo"><h1>Histórico</h1></header><p class="card">Nenhum treino ainda.</p>${nav('/historico')}`;
    const porSessao = {};
    for (const s of series) (porSessao[s.sessionId] ||= []).push(s);
    return `
      <header class="topo"><h1>Histórico</h1><span class="sub">${sessoes.length} treino(s)</span></header>
      ${sessoes.map((s) => {
        const ss = (porSessao[s.id] || []).sort((a, b) => a.ts - b.ts);
        return `<details class="card hist"><summary>${R.fmtData(s.inicio)} · ${TREINOS[s.treino].nome} · ${Math.max(1, Math.round((s.fim - s.inicio) / 60000))} min${s.esforcoSessao ? ` · esforço ${s.esforcoSessao}` : ''}${s.encerradaPorAlerta ? ' · ⚠ alerta' : ''}</summary>
          <table><thead><tr><th>Exercício</th><th>Série</th><th>Feito</th><th>kg</th><th>Esf.</th><th>Dor</th></tr></thead><tbody>
          ${ss.map((x) => `<tr><td>${esc(EXERCICIOS[x.exerciseId]?.nome || x.exerciseId)}${x.lado ? ` (${x.lado[0].toUpperCase()})` : ''}</td><td>${x.serie}</td>
            <td>${x.reps != null ? x.reps + ' reps' : (x.segundos ?? 0) + ' s'}</td><td>${x.cargaKg}</td><td>${x.esforco}</td><td class="${x.dor > 0 ? 'dor' : ''}">${x.dor}${x.localDor ? ' ' + esc(x.localDor) : ''}</td></tr>`).join('')}
          </tbody></table>${s.observacao ? `<p class="nota">${esc(s.observacao)}</p>` : ''}</details>`;
      }).join('')}${nav('/historico')}`;
  },

  async '/gravar'(exId) {
    const ex = EXERCICIOS[exId];
    if (!ex) { ir('/fichas'); return ''; }
    const topo = `<header class="topo"><button class="voltar" data-act="voltar" aria-label="Voltar">‹</button><h1>Filmar: ${esc(ex.nome)}</h1></header>`;
    if (!V.podeGravar()) return `${topo}<p class="card">Este navegador não permite gravar vídeo aqui. No Android, use o Chrome.</p>`;
    return `${topo}
      <section class="cam"><video id="cam-v" playsinline muted autoplay></video><div class="cam-guia" aria-hidden="true"></div>
        <p class="cam-cont" id="cam-cont" hidden></p><p class="cam-rec" id="cam-rec" hidden>● REC <span id="cam-t">0:00</span></p></section>
      <p class="nota">Apoie o celular na altura do quadril, a 2 ou 3 metros, de lado para você. O corpo inteiro precisa caber no quadro. Grava no máximo 90 s.</p>
      <div class="card form"><label>Contagem antes de gravar<select id="cam-espera"><option value="0">Sem contagem</option><option value="5">5 s</option><option value="10" selected>10 s</option></select></label>
        <label class="check"><input type="checkbox" id="cam-frente"> Usar a câmera da frente</label></div>
      <button class="btn prim grande" id="cam-btn" disabled>Abrindo a câmera…</button>
      <p class="nota" id="cam-msg"></p>`;
  },

  async '/videos'(exId) {
    const todos = (await db.videosSemBlob()).filter((v) => !exId || v.exerciseId === exId).sort((a, b) => b.criadoEm - a.criadoEm);
    const estados = await estadosEx();
    const titulo = exId ? `Vídeos: ${esc(EXERCICIOS[exId]?.nome || exId)}` : 'Vídeos';
    const lista = todos.length ? `<ul class="vids">${todos.map((v) => `<li><a href="#/video/${v.id}"><strong>${esc(EXERCICIOS[v.exerciseId]?.nome || v.exerciseId)}</strong>
      <small>${R.fmtData(v.criadoEm)} · ${Math.round(v.duracao || 0)} s · ${R.fmtBytes(v.tamanho)}${v.serie ? ` · série ${v.serie}` : ''}${estados[v.exerciseId]?.refVideoId === v.id ? ' · ★ referência' : ''}</small></a></li>`).join('')}</ul>`
      : '<p class="card">Nenhum vídeo ainda. Na tela do exercício, toque em "Filmar a série".</p>';
    return `<header class="topo"><button class="voltar" data-act="voltar" aria-label="Voltar">‹</button><h1>${titulo}</h1></header>${lista}${nav('')}`;
  },

  async '/video'(id) {
    const v = await db.get('videos', id);
    if (!v) { ir('/videos'); return ''; }
    const ex = EXERCICIOS[v.exerciseId];
    const est = (await db.get('exerciseState', v.exerciseId)) || {};
    const ref = est.refVideoId === v.id;
    return `<header class="topo"><button class="voltar" data-act="voltar" aria-label="Voltar">‹</button><h1>${esc(ex?.nome || v.exerciseId)}</h1></header>
      <section class="card centro"><video id="vid" class="vid" src="${urlDe(v.blob)}" controls playsinline preload="metadata"></video>
        <div class="v3d-ctrl"><button type="button" data-vel="1" class="on">1x</button><button type="button" data-vel="0.5">0,5x</button><button type="button" data-vel="0.25">0,25x</button>
        <button type="button" data-quadro="-1" aria-label="Quadro anterior">‹ quadro</button><button type="button" data-quadro="1" aria-label="Próximo quadro">quadro ›</button></div>
        <p class="nota">${R.fmtData(v.criadoEm)} · ${Math.round(v.duracao || 0)} s · ${R.fmtBytes(v.tamanho)}${ref ? ' · ★ referência deste exercício' : ''}</p></section>
      <div class="linha"><a class="btn prim" href="#/comparar/${v.id}">Comparar</a><button class="btn" data-act="compartilharVideo" data-id="${v.id}">Compartilhar</button></div>
      <div class="linha"><button class="btn" data-act="marcarRef" data-id="${v.id}">${ref ? 'Tirar da referência' : 'Usar como referência'}</button><button class="btn" data-act="baixarVideo" data-id="${v.id}">Baixar</button></div>
      <form class="card form" id="f-vobs" data-id="${v.id}"><label>Observação (ex.: o que o profissional comentou)<textarea name="obs" rows="3">${esc(v.obs)}</textarea></label><button class="btn">Salvar observação</button></form>
      <button class="btn perigo" data-act="apagarVideo" data-id="${v.id}">Apagar vídeo</button>`;
  },

  async '/comparar'(id) {
    const v = await db.get('videos', id);
    if (!v) { ir('/videos'); return ''; }
    const est = (await db.get('exerciseState', v.exerciseId)) || {};
    const ref = est.refVideoId && est.refVideoId !== id ? await db.get('videos', est.refVideoId) : null;
    const direita = ref
      ? `<div><p class="rot">Referência (${R.fmtData(ref.criadoEm)})</p><video class="vid cmp" src="${urlDe(ref.blob)}" controls playsinline preload="metadata"></video></div>`
      : `<div><p class="rot">Boneco</p>${vista3d(v.exerciseId, 200, 'lado')}</div>`;
    return `<header class="topo"><button class="voltar" data-act="voltar" aria-label="Voltar">‹</button><h1>Comparar</h1></header>
      <section class="comparar"><div><p class="rot">Sua série (${R.fmtData(v.criadoEm)})</p><video class="vid cmp" src="${urlDe(v.blob)}" controls playsinline preload="metadata"></video></div>${direita}</section>
      <div class="v3d-ctrl"><button type="button" data-vel="1" class="on">1x</button><button type="button" data-vel="0.5">0,5x</button><button type="button" data-vel="0.25">0,25x</button></div>
      <div class="linha"><button class="btn prim" data-act="tocarJuntos">Tocar juntos</button><button class="btn" data-act="pausarJuntos">Pausar</button></div>
      <p class="nota">Ajuste o ponto de início de cada vídeo no controle dele e toque em "Tocar juntos". ${ref ? '' : 'Marque um vídeo bom (por exemplo, um que um profissional aprovou) como referência para comparar vídeo com vídeo.'}</p>`;
  },

  async '/painel'() {
    const [perfil, sessoes, series] = await Promise.all([db.get('profile', 'me'), db.all('sessions'), db.all('sets')]);
    const agora = new Date();
    if (painel.ano === null) { painel.ano = agora.getFullYear(); painel.mes = agora.getMonth(); }
    const meta = perfil.diasSemana || 3;
    const semana = R.treinosPorSemana(sessoes).get(R.inicioSemana(Date.now())) || 0;
    const seq = R.sequenciaSemanas(sessoes, meta);
    const total = sessoes.filter((s) => s.fim).length;
    const vol = R.volumeSemanal(sessoes, series, 8);
    const ex = EXERCICIOS[painel.ex];
    const evo = R.evolucao(painel.ex, ex, sessoes, series);
    return `<header class="topo"><h1>Painel</h1></header>
      <section class="card"><div class="numeros">
        <div><b>${semana}/${meta}</b><span>treinos nesta semana</span></div>
        <div><b>${seq}</b><span>semana(s) seguidas na meta</span></div>
        <div><b>${total}</b><span>treinos no total</span></div>
        <div><b>${vol.at(-1).series}</b><span>séries nesta semana</span></div></div></section>
      <section class="card">${calendario(sessoes)}</section>
      <section class="card"><h2>Volume semanal</h2>${graficoVolume(vol)}</section>
      <section class="card"><h2>Evolução por exercício</h2>
        <select id="evo-ex">${Object.entries(EXERCICIOS).map(([k, e]) => `<option value="${k}" ${k === painel.ex ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select>
        ${graficoEvolucao(evo, ex)}</section>
      ${nav('/painel')}`;
  },

  async '/ajustes'() {
    const ult = await db.getMeta('ultimoBackupEm');
    const persist = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
    const lembrete = (await db.getMeta('lembrete')) || { dias: [1, 3, 5], hora: '18:30' };
    const vids = await db.videosSemBlob();
    const est = navigator.storage?.estimate ? await navigator.storage.estimate().catch(() => null) : null;
    const uso = est?.quota ? ` O app usa ${R.fmtBytes(est.usage)} de ${R.fmtBytes(est.quota)} disponíveis.` : '';
    return `
      <header class="topo"><h1>Ajustes</h1></header>
      <form class="card form" id="f-cfg">
        <label>Descanso entre exercícios (s)<input name="descanso" type="number" min="30" max="180" step="5" value="${cfg.descanso}"></label>
        <label class="check"><input type="checkbox" name="som" ${cfg.som ? 'checked' : ''}> Som</label>
        <label class="check"><input type="checkbox" name="vibrar" ${cfg.vibrar ? 'checked' : ''}> Vibração</label>
        <div class="linha"><button class="btn prim">Salvar</button><button type="button" class="btn" data-act="testarAviso">Testar aviso</button></div>
      </form>
      <section class="card"><h2>Backup</h2>
        <p>Último backup: ${ult ? new Date(ult).toLocaleString('pt-BR') : 'nunca'}.</p>
        <div class="linha"><button class="btn prim" data-act="exportar">Exportar</button>
        <label class="btn">Importar<input type="file" accept="application/json,.json" id="imp" hidden></label></div>
        <div id="imp-res"></div>
      </section>
      <p class="nota card">O backup JSON não leva os vídeos. Baixe ou compartilhe os vídeos que quiser guardar.</p>
      <form class="card form" id="f-lembrete"><h2>Lembretes na agenda</h2>
        <p class="nota">Gera um arquivo .ics com treinos semanais e aviso 15 min antes. Abra o arquivo baixado e escolha o Google Agenda.</p>
        <div class="dias">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d, i) => `<label class="check"><input type="checkbox" name="d${i}" ${lembrete.dias.includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</div>
        <label>Horário<input type="time" name="hora" value="${esc(lembrete.hora)}" required></label>
        <button class="btn prim">Baixar lembretes</button></form>
      <section class="card"><h2>Vídeos</h2><p>${vids.length} vídeo(s), ${R.fmtBytes(vids.reduce((t, v) => t + (v.tamanho || 0), 0))}.${uso}</p><a class="btn" href="#/videos">Ver vídeos</a></section>
      <section class="card"><h2>Perfil</h2><a class="btn" href="#/perfil">Editar perfil</a></section>
      <section class="card"><h2>Sobre</h2><p class="nota">Versão ${CONFIG.VERSAO}. Armazenamento persistente: ${persist ? 'sim' : 'não confirmado'}.
        Tela sempre ligada: ${dev.suportaWakeLock() ? 'suportada' : 'não suportada neste navegador'}.</p></section>
      <section class="card"><h2>Apagar dados</h2><button class="btn perigo" data-act="apagar">Apagar todos os dados deste celular</button></section>
      ${nav('/ajustes')}`;
  },
};

function calendario(sessoes) {
  const { ano, mes } = painel;
  const dias = R.diasTreinados(sessoes, ano, mes);
  const prim = new Date(ano, mes, 1);
  const vazio = (prim.getDay() + 6) % 7;
  const nDias = new Date(ano, mes + 1, 0).getDate();
  const hoje = new Date();
  const ehHoje = (d) => hoje.getFullYear() === ano && hoje.getMonth() === mes && hoje.getDate() === d;
  const titulo = prim.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  let cel = '';
  for (let i = 0; i < vazio; i++) cel += '<span></span>';
  for (let d = 1; d <= nDias; d++) cel += `<span class="${dias.has(d) ? 'on' : ''} ${ehHoje(d) ? 'hoje' : ''}">${d}</span>`;
  return `<div class="cal-topo"><button class="btn peq" data-act="mes" data-d="-1" aria-label="Mês anterior">‹</button><h2>${titulo}</h2><button class="btn peq" data-act="mes" data-d="1" aria-label="Próximo mês">›</button></div>
    <div class="cal">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x) => `<b>${x}</b>`).join('')}${cel}</div>
    <p class="nota">${dias.size} treino(s) neste mês.</p>`;
}

function graficoVolume(vol) {
  const W = 320, H = 150, base = 120, max = Math.max(4, ...vol.map((v) => v.series));
  const bw = W / vol.length;
  const barras = vol.map((v, i) => {
    const h = (v.series / max) * 95;
    const x = i * bw + 6, d = new Date(v.semana);
    return `<rect class="barra ${i === vol.length - 1 ? 'atual' : ''}" x="${x}" y="${base - h}" width="${bw - 12}" height="${h}" rx="3"/>
      ${v.series ? `<text class="val" x="${x + (bw - 12) / 2}" y="${base - h - 4}">${v.series}</text>` : ''}
      <text class="eixo" x="${x + (bw - 12) / 2}" y="${base + 16}">${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}</text>`;
  }).join('');
  const reps = vol.at(-1).reps, kg = vol.at(-1).kg;
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Séries por semana nas últimas 8 semanas"><line class="base" x1="0" x2="${W}" y1="${base}" y2="${base}"/>${barras}</svg>
    <p class="nota">Séries por semana (segunda a domingo). Nesta semana: ${reps} reps e ${Math.round(kg)} kg movimentados.</p>`;
}

function graficoEvolucao(evo, ex) {
  if (evo.length < 2) return '<p class="nota">Faça pelo menos 2 treinos com este exercício para ver a evolução.</p>';
  const W = 320, H = 170, x0 = 30, x1 = W - 10, y0 = 140, y1 = 16;
  const vals = evo.map((e) => e.valor);
  const lo = Math.min(0, ...vals), hi = Math.max(...vals, ...R.alvoDe(ex, 0)) * 1.1;
  const X = (i) => x0 + (i / (evo.length - 1)) * (x1 - x0);
  const Yv = (v) => y0 - ((v - lo) / (hi - lo)) * (y0 - y1);
  const linha = evo.map((e, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Yv(e.valor).toFixed(1)}`).join(' ');
  const trocas = evo.map((e, i) => (i && e.nivel !== evo[i - 1].nivel ? `<line class="troca" x1="${X(i)}" x2="${X(i)}" y1="${y1}" y2="${y0}"/><text class="eixo" x="${X(i)}" y="${y1 - 4}">v${e.nivel + 1}</text>` : '')).join('');
  const pontos = evo.map((e, i) => `<circle class="${e.dor ? 'ponto dor' : 'ponto'}" cx="${X(i)}" cy="${Yv(e.valor)}" r="4.5"/>`).join('');
  const un = ex.tipo === 'tempo' ? 's' : 'reps';
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução de ${esc(ex.nome)}">
    <line class="base" x1="${x0}" x2="${x1}" y1="${y0}" y2="${y0}"/><text class="eixo" x="${x0 - 6}" y="${Yv(hi / 1.1) + 4}" text-anchor="end">${Math.round(hi / 1.1)}</text>
    <text class="eixo" x="${x0 - 6}" y="${y0 + 4}" text-anchor="end">${lo}</text>${trocas}<path class="linha" d="${linha}"/>${pontos}
    <text class="eixo" x="${x0}" y="${H - 4}" text-anchor="start">${R.fmtData(evo[0].data)}</text><text class="eixo" x="${x1}" y="${H - 4}" text-anchor="end">${R.fmtData(evo.at(-1).data)}</text></svg>
    <p class="nota">Melhor série de cada treino, em ${un}${ex.unilateral ? ' (lado mais fraco)' : ''}. Pontos vermelhos: treino com dor. Linhas tracejadas: troca de versão.</p>`;
}

function blocoAvisoMedico(p) {
  const temCond = (p.lesoes || '').trim() || (p.tratamento || '').trim();
  return `<section class="card perigo-card">
    <h2>Antes de começar</h2>
    ${temCond ? '<p><strong>Você informou lesão, condição de saúde ou tratamento. Confirme com seu médico que pode começar este treino.</strong></p>' : ''}
    <p>O app não dá diagnóstico. Ele guia exercícios e registra o que você faz.</p>
    <p>${AVISO_SEGURANCA}</p>
    <button class="btn prim" data-act="aceitarAviso">Entendi</button></section>`;
}

async function formRegistro(passo, ex, nivel) {
  const anteriores = (await db.porIndice('sets', 'exerciseId', passo.exId)).sort((a, b) => b.ts - a.ts);
  const ult = anteriores[0];
  const perfil = await db.get('profile', 'me');
  const tempo = ex.tipo === 'tempo';
  const lados = ex.unilateral ? ['esquerdo', 'direito'] : [null];
  const padrao = (lado) => {
    if (tempo) return ativa.tempoFeito?.[lado || 'unico'] ?? R.alvoDe(ex, nivel)[1];
    const u = anteriores.find((s) => (s.lado || null) === lado && (s.nivel ?? 0) === nivel);
    return u?.reps ?? R.alvoDe(ex, nivel)[0];
  };
  const carga = ex.carga ? (ult?.cargaKg ?? perfil.kettlebellKg ?? ex.carga) : 0;
  return `
    <form class="card form" id="f-serie">
      <h2>${esc(ex.nome)}</h2><p class="nota">Série ${passo.serie} de ${passo.total} · ${esc(ex.niveis[nivel])}</p>
      ${lados.map((l) => `<label>${tempo ? 'Segundos' : 'Repetições'}${l ? ` (lado ${l})` : ''}
        <input name="v_${l || 'unico'}" type="number" min="0" max="${tempo ? 600 : 100}" inputmode="numeric" required value="${padrao(l)}"></label>`).join('')}
      <label>Carga (kg)${ex.carga ? '' : ' — peso corporal = 0'}<input name="carga" type="number" min="0" max="100" step="0.5" value="${carga}"></label>
      <label>Esforço percebido: <output id="o-esf">${ult?.esforco ?? 6}</output>/10
        <input type="range" name="esforco" min="1" max="10" value="${ult?.esforco ?? 6}" data-out="o-esf"></label>
      <label>Dor ou desconforto: <output id="o-dor">0</output>/10
        <input type="range" name="dor" min="0" max="10" value="0" data-out="o-dor"></label>
      <label id="l-local" hidden>Onde?<select name="localDor">${['lombar', 'joelho', 'ombro', 'punho', 'quadril', 'outro'].map((o) => `<option>${o}</option>`).join('')}</select></label>
      <label>Observação<input name="obs" type="text" maxlength="200"></label>
      <button class="btn prim grande">Salvar série</button>
    </form>`;
}

// ---------- ações ----------
const ACOES = {
  async aceitarAviso() {
    const p = await db.get('profile', 'me');
    p.avisoMedicoAceitoEm = Date.now();
    await db.put('profile', p);
    render();
  },
  aquecer(el) { ir('/aquecimento/' + (el.dataset.treino || '')); },
  escolher(el) { escolhido = el.dataset.t; render(); },
  async aplicarProg(el) {
    const id = el.dataset.ex;
    const est = (await db.get('exerciseState', id)) || { exerciseId: id };
    Object.assign(est, JSON.parse(el.dataset.novo));
    est.sugerirFacil = false;
    await db.put('exerciseState', est);
    toast('Progressão aplicada.');
    render();
  },
  mes(el) {
    painel.mes += Number(el.dataset.d);
    if (painel.mes < 0) { painel.mes = 11; painel.ano--; }
    if (painel.mes > 11) { painel.mes = 0; painel.ano++; }
    render();
  },
  async compartilharVideo(el) {
    const v = await db.get('videos', el.dataset.id);
    const r = await V.compartilhar(v.blob, nomeVideo(v), `Kettlebell: ${EXERCICIOS[v.exerciseId]?.nome || ''}`);
    if (r === 'baixado') toast('Compartilhar não está disponível aqui; o vídeo foi baixado.');
    if (r === 'erro') toast('Não deu para compartilhar. Tente "Baixar".');
  },
  async baixarVideo(el) {
    const v = await db.get('videos', el.dataset.id);
    V.baixar(v.blob, nomeVideo(v));
  },
  async marcarRef(el) {
    const v = await db.get('videos', el.dataset.id);
    const est = (await db.get('exerciseState', v.exerciseId)) || { exerciseId: v.exerciseId };
    est.refVideoId = est.refVideoId === v.id ? null : v.id;
    await db.put('exerciseState', est);
    toast(est.refVideoId ? 'Marcado como referência.' : 'Referência removida.');
    render();
  },
  async apagarVideo(el) {
    if (!confirm('Apagar este vídeo do celular?')) return;
    const v = await db.get('videos', el.dataset.id);
    const est = await db.get('exerciseState', v.exerciseId);
    if (est?.refVideoId === v.id) { est.refVideoId = null; await db.put('exerciseState', est); }
    await db.del('videos', v.id);
    toast('Vídeo apagado.');
    ir('/videos/' + v.exerciseId);
  },
  tocarJuntos() { $app.querySelectorAll('video.cmp').forEach((x) => x.play().catch(() => {})); },
  pausarJuntos() { $app.querySelectorAll('video.cmp').forEach((x) => x.pause()); },
  async iniciar(el) {
    dev.liberarAudio();
    dev.telaLigada(true);
    navigator.storage?.persist?.().catch(() => {});
    const sessao = { id: R.uuid(), treino: el.dataset.treino, inicio: Date.now(), fim: null, aquecimentoFeito: true };
    await db.put('sessions', sessao);
    ativa = { sessionId: sessao.id, treino: sessao.treino, inicio: sessao.inicio, passos: R.montarPassos(sessao.treino), idx: 0, fase: 'exercicio', dorMax: {}, msg: null };
    await salvarAtiva();
    ir('/treino');
  },
  async passoAnterior() {
    if (!ativa || ativa.idx === 0) return;
    pararCronometros();
    ativa.idx--;
    Object.assign(ativa, { fase: 'exercicio', msg: null, restFim: null, tempoFim: null });
    await salvarAtiva();
    render();
  },
  async pularPasso() {
    if (!ativa) return;
    pararCronometros();
    if (ativa.idx + 1 >= ativa.passos.length) { await encerrar(null); ir('/fim'); return; }
    ativa.idx++;
    Object.assign(ativa, { fase: 'exercicio', msg: null, restFim: null, tempoFim: null });
    await salvarAtiva();
    render();
  },
  async registrar() { ativa.fase = 'registro'; await salvarAtiva(); render(); },
  async irTempo() { ativa.fase = 'tempo'; ativa.ladoIdx = 0; ativa.tempoFeito = {}; ativa.tempoFim = null; await salvarAtiva(); render(); },
  async iniciarTempo() {
    dev.liberarAudio();
    const id = ativa.passos[ativa.idx].exId;
    const ex = EXERCICIOS[id];
    ativa.tempoFim = Date.now() + R.alvoDe(ex, nivelDe(await estadosEx(), id))[1] * 1000;
    await salvarAtiva();
    render();
  },
  async pararTempo() { await fecharLadoTempo(); },
  async mais30() { if (contagem) { contagem.somar(30); ativa.restFim = contagem.fimEm; await salvarAtiva(); } },
  async pular() { await fimDescanso(false); },
  parar() { abrirModalParar(); },
  async descartar() {
    if (!confirm('Encerrar o treino em andamento? O que já foi registrado fica salvo.')) return;
    await encerrar(null);
    ir('/fim');
  },
  voltar() { history.length > 1 ? history.back() : ir('/fichas'); },
  testarAviso() { dev.liberarAudio(); dev.avisoFim(); },
  async exportar() {
    const dados = await db.exportar();
    const blob = new Blob([JSON.stringify(dados, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kettlebell-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    await db.setMeta('ultimoBackupEm', Date.now());
    toast('Backup exportado.');
    render();
  },
  async apagar() {
    if (!confirm('Apagar perfil, treinos e ajustes deste celular? Não dá para desfazer.')) return;
    if (!confirm('Tem certeza? Exporte um backup antes se quiser guardar.')) return;
    await db.apagarTudo();
    ativa = null;
    toast('Dados apagados.');
    ir('/perfil');
  },
};

async function fecharLadoTempo() {
  const passo = ativa.passos[ativa.idx];
  const ex = EXERCICIOS[passo.exId];
  const lados = ex.unilateral ? ['esquerdo', 'direito'] : [null];
  const lado = lados[ativa.ladoIdx || 0];
  const alvoMax = R.alvoDe(ex, nivelDe(await estadosEx(), passo.exId))[1];
  const feito = ativa.tempoFim ? Math.round(alvoMax - Math.max(0, (ativa.tempoFim - Date.now()) / 1000)) : 0;
  ativa.tempoFeito[lado || 'unico'] = Math.max(0, Math.min(alvoMax, feito));
  ativa.tempoFim = null;
  pararCronometros();
  if ((ativa.ladoIdx || 0) + 1 < lados.length) ativa.ladoIdx = (ativa.ladoIdx || 0) + 1;
  else ativa.fase = 'registro';
  await salvarAtiva();
  render();
}

async function salvarSerie(form) {
  const f = new FormData(form);
  const passo = ativa.passos[ativa.idx];
  const ex = EXERCICIOS[passo.exId];
  const estado = (await db.get('exerciseState', passo.exId)) || { exerciseId: passo.exId };
  const dor = Number(f.get('dor')) || 0;
  const lados = ex.unilateral ? ['esquerdo', 'direito'] : [null];
  const ts = Date.now();
  const registros = lados.map((l, i) => ({
    id: R.uuid(), sessionId: ativa.sessionId, exerciseId: passo.exId, nivel: estado.nivel ?? 0, etapa: estado.etapa || 'reps', serie: passo.serie, lado: l,
    cargaKg: Number(f.get('carga')) || 0,
    reps: ex.tipo === 'reps' ? Number(f.get(`v_${l || 'unico'}`)) || 0 : null,
    segundos: ex.tipo === 'tempo' ? Number(f.get(`v_${l || 'unico'}`)) || 0 : null,
    esforco: Number(f.get('esforco')) || 0, dor, localDor: dor > 0 ? f.get('localDor') : null,
    obs: String(f.get('obs') || '').trim() || null, ts: ts + i,
  }));
  const antigos = (await db.porIndice('sets', 'sessionId', ativa.sessionId)).filter((x) => x.exerciseId === passo.exId && x.serie === passo.serie);
  for (const a of antigos) await db.del('sets', a.id);
  await db.putMuitos('sets', registros);
  if (ativa.videoId) {
    const v = await db.get('videos', ativa.videoId);
    if (v) { v.setId = registros[0].id; v.serie = passo.serie; await db.put('videos', v); }
    ativa.videoId = null;
  }

  const prev = ativa.dorMax[passo.exId] || 0;
  const av = R.avaliarDor(dor, prev);
  ativa.dorMax[passo.exId] = Math.max(prev, dor);
  ativa.msg = av.msg || null;
  if (dor > 0) { estado.sugerirFacil = true; estado.ultimaDorEm = ts; await db.put('exerciseState', estado); }
  if (av.acao === 'pular') ativa.passos = R.removerRestantes(ativa.passos, ativa.idx, passo.exId);

  if (ativa.idx + 1 < ativa.passos.length) {
    ativa.idx++;
    ativa.fase = 'descanso';
    ativa.restFim = Date.now() + cfg.descanso * 1000;
    await salvarAtiva();
    render();
  } else {
    await encerrar(null);
    ir('/fim');
  }
}

async function fimDescanso(comAviso) {
  pararCronometros();
  if (comAviso) dev.avisoFim();
  ativa.fase = 'exercicio';
  ativa.msg = null;
  ativa.restFim = null;
  await salvarAtiva();
  render();
}

async function encerrar(alerta) {
  pararCronometros();
  if (!ativa) await carregarAtiva();
  if (ativa) {
    const s = await db.get('sessions', ativa.sessionId);
    if (s) { s.fim = Date.now(); s.encerradaPorAlerta = alerta; await db.put('sessions', s); }
    await db.setMeta('ultimaSessao', ativa.sessionId);
  }
  ativa = null;
  await salvarAtiva();
  dev.telaLigada(false);
}

function abrirModalParar() {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="Parar treino">
    <h2>Por que parar?</h2>
    <button class="btn perigo grande" data-m="cardio">Dor no peito, tontura ou falta de ar</button>
    <button class="btn perigo grande" data-m="lombar">Dor lombar descendo para a perna, formigamento ou perda de força</button>
    <button class="btn grande" data-m="normal">Só quero encerrar agora</button>
    <button class="btn" data-m="cancelar">Continuar treinando</button></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    m.remove();
    const op = b.dataset.m;
    if (op === 'cancelar') return;
    await encerrar(op === 'normal' ? null : op);
    ir(op === 'normal' ? '/fim' : '/alerta/' + op);
  });
}

// ---------- ligações pós-render ----------
function ligar(rota, arg) {
  $app.querySelectorAll('input[type=range][data-out]').forEach((r) => {
    r.addEventListener('input', () => {
      document.getElementById(r.dataset.out).textContent = r.value;
      if (r.name === 'dor') document.getElementById('l-local').hidden = Number(r.value) === 0;
    });
  });

  const fp = document.getElementById('f-perfil');
  if (fp) fp.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(fp);
    const ant = (await db.get('profile', 'me')) || { id: 'me', criadoEm: Date.now() };
    const num = (k) => (f.get(k) === '' ? null : Number(f.get(k)));
    const p = { ...ant, id: 'me', idade: num('idade'), alturaCm: num('alturaCm'), pesoKg: num('pesoKg'), kettlebellKg: num('kettlebellKg'),
      diasSemana: num('diasSemana'), minutosSessao: num('minutosSessao'), objetivo: f.get('objetivo'),
      lesoes: String(f.get('lesoes') || '').trim(), tratamento: String(f.get('tratamento') || '').trim() };
    const mudouCond = (p.lesoes !== (ant.lesoes || '')) || (p.tratamento !== (ant.tratamento || ''));
    if (mudouCond && (p.lesoes || p.tratamento)) p.avisoMedicoAceitoEm = null;
    await db.put('profile', p);
    toast('Perfil salvo.');
    ir('/');
  });

  if (rota === '/aquecimento') {
    const t0 = Date.now();
    const el = document.getElementById('aq-tempo');
    aquecTimer = setInterval(() => { el.textContent = R.fmtTempo((Date.now() - t0) / 1000); }, 1000);
    const btn = document.getElementById('btn-iniciar');
    $app.querySelectorAll('[data-aq]').forEach((c) => c.addEventListener('change', () => {
      btn.disabled = ![...$app.querySelectorAll('[data-aq]')].every((x) => x.checked);
    }));
  }

  const fs = document.getElementById('f-serie');
  if (fs) fs.addEventListener('submit', (e) => { e.preventDefault(); salvarSerie(fs); });

  const ff = document.getElementById('f-fim');
  if (ff) ff.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(ff);
    const s = await db.get('sessions', await db.getMeta('ultimaSessao'));
    s.esforcoSessao = Number(f.get('esforcoSessao'));
    s.observacao = String(f.get('observacao') || '').trim() || null;
    await db.put('sessions', s);
    toast('Treino salvo.');
    ir('/');
  });

  const fv = document.getElementById('f-video');
  if (fv) fv.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = String(new FormData(fv).get('url') || '').trim();
    if (url && !/^https:\/\//i.test(url)) { toast('Use um link que comece com https://'); return; }
    const id = fv.dataset.ex;
    const est = (await db.get('exerciseState', id)) || { exerciseId: id };
    est.refVideoUrl = url || null;
    await db.put('exerciseState', est);
    toast('Link salvo.');
    render();
  });

  $app.querySelectorAll('select[data-nivel]').forEach((s) => s.addEventListener('change', async () => {
    const id = s.dataset.nivel;
    const est = (await db.get('exerciseState', id)) || { exerciseId: id };
    const novo = Number(s.value);
    if (novo < (est.nivel ?? 0)) est.sugerirFacil = false;
    est.nivel = novo;
    await db.put('exerciseState', est);
    toast('Versão atualizada.');
    render();
  }));

  const fc = document.getElementById('f-cfg');
  if (fc) fc.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(fc);
    cfg = { descanso: Math.max(30, Math.min(180, Number(f.get('descanso')) || CONFIG.DESCANSO_PADRAO)), som: f.get('som') === 'on', vibrar: f.get('vibrar') === 'on' };
    Object.assign(dev.prefs, { som: cfg.som, vibrar: cfg.vibrar });
    await db.setMeta('config', cfg);
    toast('Ajustes salvos.');
  });

  const imp = document.getElementById('imp');
  if (imp) imp.addEventListener('change', async () => {
    const out = document.getElementById('imp-res');
    const arq = imp.files[0];
    if (!arq) return;
    let dados;
    try { dados = JSON.parse(await arq.text()); } catch { out.innerHTML = '<p class="aviso">Arquivo inválido.</p>'; return; }
    const v = R.validarBackup(dados);
    if (!v.ok) { out.innerHTML = `<p class="aviso">${esc(v.erro)}</p>`; return; }
    out.innerHTML = `<p>O backup tem ${v.contagem.sessoes} treino(s) e ${v.contagem.series} série(s).</p>
      <div class="linha"><button class="btn" data-modo="mesclar">Mesclar com os dados atuais</button><button class="btn perigo" data-modo="substituir">Substituir tudo</button></div>`;
    out.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', async () => {
      if (b.dataset.modo === 'substituir' && !confirm('Substituir todos os dados deste celular pelo backup?')) return;
      await db.importar(dados, b.dataset.modo);
      await carregarConfig();
      toast('Backup importado.');
      ir('/');
    }));
  });

  // velocidade e quadro a quadro dos vídeos
  const velBtns = $app.querySelectorAll('[data-vel]');
  velBtns.forEach((b) => b.addEventListener('click', () => {
    $app.querySelectorAll('video').forEach((x) => { x.playbackRate = Number(b.dataset.vel); });
    velBtns.forEach((o) => o.classList.toggle('on', o === b));
  }));
  $app.querySelectorAll('[data-quadro]').forEach((b) => b.addEventListener('click', () => {
    const x = document.getElementById('vid');
    x.pause();
    x.currentTime = Math.max(0, x.currentTime + Number(b.dataset.quadro) / 30);
  }));
  const fvo = document.getElementById('f-vobs');
  if (fvo) fvo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = await db.get('videos', fvo.dataset.id);
    v.obs = String(new FormData(fvo).get('obs') || '').trim() || null;
    await db.put('videos', v);
    toast('Observação salva.');
  });
  const evoSel = document.getElementById('evo-ex');
  if (evoSel) evoSel.addEventListener('change', () => { painel.ex = evoSel.value; render(); });
  const flem = document.getElementById('f-lembrete');
  if (flem) flem.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(flem);
    const dias = [0, 1, 2, 3, 4, 5, 6].filter((i) => f.get('d' + i) === 'on');
    if (!dias.length) { toast('Escolha pelo menos um dia.'); return; }
    const hora = String(f.get('hora') || '18:30');
    await db.setMeta('lembrete', { dias, hora });
    const perfil = await db.get('profile', 'me');
    const ics = R.gerarICS({ dias, hora, duracao: perfil?.minutosSessao || 25 });
    V.baixar(new Blob([ics], { type: 'text/calendar' }), 'kettlebell-lembretes.ics');
    toast('Arquivo baixado. Abra-o para adicionar à agenda.');
  });
  if (rota === '/gravar' && V.podeGravar()) ligarCamera(arg);

  // cronômetros
  if (rota === '/treino' && ativa?.fase === 'descanso') {
    const rel = document.getElementById('relogio');
    contagem = new dev.Contagem((ativa.restFim - Date.now()) / 1000, {
      aviso: CONFIG.AVISO_DESCANSO,
      aoMudar: (r) => { rel.textContent = R.fmtTempo(Math.ceil(r)); },
      aoAvisar: () => dev.avisoCurto(),
      aoFim: () => fimDescanso(true),
    }).iniciar();
  }
  if (rota === '/treino' && ativa?.fase === 'tempo' && ativa.tempoFim) {
    const rel = document.getElementById('relogio');
    contagem = new dev.Contagem((ativa.tempoFim - Date.now()) / 1000, {
      aviso: 5,
      aoMudar: (r) => { rel.textContent = R.fmtTempo(Math.ceil(r)); },
      aoAvisar: () => dev.avisoCurto(),
      aoFim: () => { dev.avisoFim(); fecharLadoTempo(); },
    }).iniciar();
  }
}

async function ligarCamera(exId) {
  const videoEl = document.getElementById('cam-v');
  const btn = document.getElementById('cam-btn');
  const msg = document.getElementById('cam-msg');
  const frente = document.getElementById('cam-frente');
  const abrir = async () => {
    if (cam) V.fecharCamera(cam.stream);
    btn.disabled = true;
    try {
      cam = { stream: await V.abrirCamera(videoEl, frente.checked), rec: null };
      videoEl.classList.toggle('espelho', frente.checked);
      btn.disabled = false;
      btn.textContent = 'Gravar';
      msg.textContent = '';
    } catch (e) {
      cam = null;
      btn.textContent = 'Câmera indisponível';
      msg.textContent = e?.name === 'NotAllowedError'
        ? 'O Chrome bloqueou a câmera. Toque no cadeado ao lado do endereço, permita a câmera e volte aqui.'
        : 'Não deu para abrir a câmera neste aparelho.';
    }
  };
  frente.addEventListener('change', abrir);
  await abrir();
  btn.addEventListener('click', async () => {
    if (!cam) return;
    if (cam.rec) { btn.disabled = true; await salvarGravacao(exId); return; }
    dev.liberarAudio();
    dev.telaLigada(true);
    const espera = Number(document.getElementById('cam-espera').value);
    const cont = document.getElementById('cam-cont');
    btn.disabled = true;
    for (let s = espera; s > 0; s--) {
      if (!cam || !videoEl.isConnected) return;
      cont.hidden = false; cont.textContent = s;
      dev.bip(1, 660, 0.08);
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (!cam || !videoEl.isConnected) return;
    cont.hidden = true;
    dev.avisoCurto();
    const rec = document.getElementById('cam-rec');
    rec.hidden = false;
    cam.rec = V.gravar(cam.stream, {
      max: 90,
      aoTick: (s) => { const t = document.getElementById('cam-t'); if (t) t.textContent = R.fmtTempo(s); },
      aoFimAuto: () => salvarGravacao(exId),
    });
    btn.disabled = false;
    btn.textContent = 'Parar e salvar';
    btn.classList.add('perigo');
  });
}

let salvando = false;
async function salvarGravacao(exId) {
  if (salvando || !cam?.rec) return;
  salvando = true;
  try {
    const { blob, mime, duracao } = await cam.rec.parar();
    cam.rec = null;
    V.fecharCamera(cam.stream);
    cam = null;
    dev.avisoFim();
    const estados = await estadosEx();
    await carregarAtiva();
    const noTreino = ativa && ativa.fase === 'exercicio' && ativa.passos[ativa.idx]?.exId === exId;
    const v = { id: R.uuid(), exerciseId: exId, criadoEm: Date.now(), mime, duracao, tamanho: blob.size, blob,
      sessionId: noTreino ? ativa.sessionId : null, serie: noTreino ? ativa.passos[ativa.idx].serie : null,
      nivel: nivelDe(estados, exId), etapa: estados[exId]?.etapa || 'reps', obs: null };
    await db.put('videos', v);
    toast('Vídeo salvo no celular.');
    if (noTreino) {
      ativa.fase = 'registro';
      ativa.videoId = v.id;
      await salvarAtiva();
      ir('/treino');
    } else {
      dev.telaLigada(false);
      ir('/video/' + v.id);
    }
  } finally {
    salvando = false;
  }
}

// ---------- roteador ----------
let renderizando = Promise.resolve();
export function render() {
  renderizando = renderizando.then(renderAgora, renderAgora);
  return renderizando;
}
async function renderAgora() {
  pararCronometros();
  const [, rota = '', arg] = (location.hash.slice(1) || '/').match(/^(\/[^/]*)\/?(.*)$/) || [];
  const perfil = await db.get('profile', 'me');
  if (!perfil && rota !== '/perfil') { ir('/perfil'); return; }
  const tela = TELAS[rota] || TELAS['/'];
  const html = await tela(arg);
  if (!html) return;
  $app.innerHTML = html;
  window.scrollTo?.(0, 0);
  ligarAnimacoes();
  ligar3d();
  ligar(rota, arg);
}

$app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  e.preventDefault();
  ACOES[el.dataset.act]?.(el, e);
});

async function carregarConfig() {
  cfg = { ...cfg, ...((await db.getMeta('config')) || {}) };
  Object.assign(dev.prefs, { som: cfg.som, vibrar: cfg.vibrar });
}

function registrarSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  let recarregando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recarregando) { recarregando = true; location.reload(); } });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const avisar = (w) => {
      if (ativa) return; // não interrompe treino
      const b = document.createElement('div');
      b.className = 'banner';
      b.innerHTML = 'Nova versão disponível. <button class="btn peq prim">Atualizar</button>';
      b.querySelector('button').onclick = () => w.postMessage('skipWaiting');
      document.body.appendChild(b);
    };
    if (reg.waiting && navigator.serviceWorker.controller) avisar(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w); });
    });
  }).catch(() => {});
}

export async function iniciarApp() {
  await db.abrir();
  await carregarConfig();
  window.addEventListener('hashchange', render);
  await render();
  registrarSW();
}

if (!globalThis.__KB_TEST__) iniciarApp();
