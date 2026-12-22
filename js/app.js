// App de treino com kettlebell — Fase 1. Sem dependências. Dados só no aparelho.
import * as db from './db.js';
import * as R from './rules.js';
import * as dev from './device.js';
import { CONFIG } from './config.js';
import { EXERCICIOS, SWING, NOMES_MUSCULOS } from './data/exercises.js';
import { TREINOS, AQUECIMENTO, VOLTA_CALMA } from './data/plan.js';
import { ANIMS } from './data/anims.js';
import { staticSvg, play } from './anim.js';

const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let ativa = null;      // treino em andamento
let contagem = null;   // cronômetro em uso
let cfg = { descanso: CONFIG.DESCANSO_PADRAO, som: true, vibrar: true };
let aquecTimer = null;

const AVISO_SEGURANCA = 'Pare e procure atendimento se sentir dor no peito, tontura ou falta de ar fora do normal.';

// ---------- utilidades ----------
function animSvg(key, size = 200) {
  return staticSvg(ANIMS[key], size).replace('<svg', `<svg data-anim="${key}"`);
}
// Bloco do boneco 3D (com o SVG 2D por baixo, caso o 3D não carregue)
function vista3d(id, size = 220) {
  const ex = EXERCICIOS[id];
  const nomes = (l) => l.map((m) => NOMES_MUSCULOS[m]).join(', ');
  return `<div class="v3d" data-ex="${id}">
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
}
const ir = (rota) => { location.hash = '#' + rota; };
async function estadosEx() {
  const lista = await db.all('exerciseState');
  return Object.fromEntries(lista.map((e) => [e.exerciseId, e]));
}
const nivelDe = (estados, id) => estados[id]?.nivel ?? 0;

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

function nav(atual) {
  const it = [['/', 'Início'], ['/fichas', 'Fichas'], ['/historico', 'Histórico'], ['/ajustes', 'Ajustes']];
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
    const t = TREINOS[prox];
    const exs = t.blocos.flatMap((b) => b.alternados || [b.exercicio]);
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
        <h2>Próximo: ${t.nome}</h2>
        <ul class="lista-ex">${exs.map((id) => `<li><strong>${esc(EXERCICIOS[id].nome)}</strong><span>${esc(EXERCICIOS[id].niveis[nivelDe(estados, id)])} · 3 × ${R.textoAlvo(EXERCICIOS[id])}</span></li>`).join('')}</ul>
        <p class="nota">Aquecimento de 5 min obrigatório antes do primeiro exercício.</p>
        <button class="btn prim grande" data-act="aquecer" ${semAviso || ativa ? 'disabled' : ''}>Começar pelo aquecimento</button>
      </section>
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

  async '/aquecimento'() {
    if (await carregarAtiva()) { ir('/treino'); return ''; }
    const prox = R.proximoTreino(await db.all('sessions'));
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
      <button class="btn perigo peq" data-act="parar">Parar treino</button></header>`;

    if (ativa.fase === 'descanso') {
      const prox = EXERCICIOS[passo.exId];
      return `${topo}
        ${ativa.msg ? `<div class="card alerta-leve">${esc(ativa.msg)}</div>` : ''}
        <section class="descanso"><p class="rot">Descanso</p><p class="relogio" id="relogio">--</p>
        <div class="linha"><button class="btn" data-act="mais30">+30 s</button><button class="btn prim" data-act="pular">Pular</button></div></section>
        <section class="card"><p class="rot">Próximo</p><h2>${esc(prox.nome)}</h2><p>Série ${passo.serie} de ${passo.total} · ${R.textoAlvo(prox)}</p></section>
        ${faixaSeguranca()}`;
    }

    if (ativa.fase === 'tempo') {
      const lados = ex.unilateral ? ['esquerdo', 'direito'] : [null];
      const lado = lados[ativa.ladoIdx || 0];
      const rodando = !!ativa.tempoFim;
      return `${topo}
        <section class="card centro"><h2>${esc(ex.nome)}</h2>
        <p>Série ${passo.serie} de ${passo.total}${lado ? ` · lado ${lado}` : ''} · alvo ${R.textoAlvo(ex)}</p>
        ${animSvg(ex.anim, 180)}
        <p class="relogio" id="relogio">${R.fmtTempo(ex.alvo[1])}</p>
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
        <p class="nivel">${esc(ex.niveis[nivel])}</p>
        ${vista3d(passo.exId)}
        <p class="alvo">${R.textoAlvo(ex)}</p>
        <p class="nota">Pare com 2 a 3 repetições de sobra.</p>
        <div class="linha"><a class="btn" href="#/ficha/${passo.exId}">Ficha</a>
        ${ex.tipo === 'tempo' ? '<button class="btn prim" data-act="irTempo">Ir para o cronômetro</button>'
          : '<button class="btn prim" data-act="registrar">Terminei a série</button>'}</div>
      </section>${faixaSeguranca()}`;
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
    return `
      <header class="topo"><button class="voltar" data-act="voltar" aria-label="Voltar">‹</button><h1>${esc(ex.nome)}</h1></header>
      <section class="card centro">${vista3d(id, 240)}
        <p class="nota">Arraste o boneco para girar. Ele mostra a trajetória e os músculos principais; o passo a passo abaixo é a referência.</p></section>
      <section class="card form">
        <label>Versão em uso<select data-nivel="${id}">${ex.niveis.map((n, i) => `<option value="${i}" ${i === nivel ? 'selected' : ''}>${i + 1}. ${esc(n)}</option>`).join('')}</select></label>
        ${travado ? '<p class="aviso">Progressão travada: houve dor nas últimas sessões. Só suba de versão depois de 2 sessões sem dor.</p>' : ''}
        ${est.sugerirFacil ? '<p class="aviso">Dor registrada recentemente: considere a versão mais fácil.</p>' : ''}
        <p class="alvo">Alvo: 3 × ${R.textoAlvo(ex)}</p>
      </section>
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

  async '/ajustes'() {
    const ult = await db.getMeta('ultimoBackupEm');
    const persist = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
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
      <section class="card"><h2>Perfil</h2><a class="btn" href="#/perfil">Editar perfil</a></section>
      <section class="card"><h2>Sobre</h2><p class="nota">Versão ${CONFIG.VERSAO}. Armazenamento persistente: ${persist ? 'sim' : 'não confirmado'}.
        Tela sempre ligada: ${dev.suportaWakeLock() ? 'suportada' : 'não suportada neste navegador'}.</p></section>
      <section class="card"><h2>Apagar dados</h2><button class="btn perigo" data-act="apagar">Apagar todos os dados deste celular</button></section>
      ${nav('/ajustes')}`;
  },
};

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
    if (tempo) return ativa.tempoFeito?.[lado || 'unico'] ?? ex.alvo[1];
    const u = anteriores.find((s) => (s.lado || null) === lado);
    return u?.reps ?? ex.alvo[0];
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
  aquecer() { ir('/aquecimento'); },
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
  async registrar() { ativa.fase = 'registro'; await salvarAtiva(); render(); },
  async irTempo() { ativa.fase = 'tempo'; ativa.ladoIdx = 0; ativa.tempoFeito = {}; ativa.tempoFim = null; await salvarAtiva(); render(); },
  async iniciarTempo() {
    dev.liberarAudio();
    const ex = EXERCICIOS[ativa.passos[ativa.idx].exId];
    ativa.tempoFim = Date.now() + ex.alvo[1] * 1000;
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
  const feito = ativa.tempoFim ? Math.round(ex.alvo[1] - Math.max(0, (ativa.tempoFim - Date.now()) / 1000)) : 0;
  ativa.tempoFeito[lado || 'unico'] = Math.max(0, Math.min(ex.alvo[1], feito));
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
    id: R.uuid(), sessionId: ativa.sessionId, exerciseId: passo.exId, nivel: estado.nivel ?? 0, serie: passo.serie, lado: l,
    cargaKg: Number(f.get('carga')) || 0,
    reps: ex.tipo === 'reps' ? Number(f.get(`v_${l || 'unico'}`)) || 0 : null,
    segundos: ex.tipo === 'tempo' ? Number(f.get(`v_${l || 'unico'}`)) || 0 : null,
    esforco: Number(f.get('esforco')) || 0, dor, localDor: dor > 0 ? f.get('localDor') : null,
    obs: String(f.get('obs') || '').trim() || null, ts: ts + i,
  }));
  await db.putMuitos('sets', registros);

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
function ligar(rota) {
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
  ligar(rota);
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
