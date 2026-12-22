// Funções puras (sem DOM, sem banco): fáceis de testar em tests/.
import { CONFIG } from './config.js';
import { TREINOS } from './data/plan.js';

export function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

// Sequência de passos de um treino: bloco alternado (ex1 s1, ex2 s1, ex1 s2...) e depois o bloco simples.
export function montarPassos(treinoId) {
  const t = TREINOS[treinoId];
  if (!t) throw new Error('Treino desconhecido: ' + treinoId);
  const passos = [];
  for (const b of t.blocos) {
    if (b.alternados) {
      for (let s = 1; s <= b.series; s++) for (const ex of b.alternados) passos.push({ exId: ex, serie: s, total: b.series });
    } else {
      for (let s = 1; s <= b.series; s++) passos.push({ exId: b.exercicio, serie: s, total: b.series });
    }
  }
  return passos;
}

// Avalia a dor registrada numa série. dorAnterior = maior dor anterior no mesmo exercício nesta sessão.
export function avaliarDor(dor, dorAnterior = 0) {
  dor = Number(dor) || 0;
  if (dor <= 0) return { acao: 'ok' };
  if (dor >= CONFIG.DOR_PULAR || (dorAnterior > 0 && dor > dorAnterior)) {
    return { acao: 'pular', msg: 'Dor alta ou aumentando: este exercício sai do treino de hoje. Na próxima vez, use a versão mais fácil.' };
  }
  return { acao: 'adaptar', msg: 'Dor registrada: na próxima série reduza a amplitude ou use a versão mais fácil.' };
}

// Remove os passos restantes (depois de idx) de um exercício.
export function removerRestantes(passos, idx, exId) {
  return passos.filter((p, i) => i <= idx || p.exId !== exId);
}

export function proximoTreino(sessoes) {
  const feitas = sessoes.filter((s) => s.fim).sort((a, b) => b.inicio - a.inicio);
  if (!feitas.length) return 'A';
  return feitas[0].treino === 'A' ? 'B' : 'A';
}

// Últimas N sessões concluídas que tiveram aquele exercício
function ultimasComExercicio(exId, sessoes, series, n) {
  const ids = new Set(series.filter((s) => s.exerciseId === exId).map((s) => s.sessionId));
  return sessoes.filter((s) => s.fim && ids.has(s.id)).sort((a, b) => b.inicio - a.inicio).slice(0, n);
}

export function progressaoTravada(exId, sessoes, series) {
  const ult = ultimasComExercicio(exId, sessoes, series, CONFIG.SESSOES_SEM_DOR);
  const ids = new Set(ult.map((s) => s.id));
  return series.some((s) => s.exerciseId === exId && ids.has(s.sessionId) && s.dor > 0);
}

export function statusSwing(sessoes, series, estadoTerra, agora = Date.now()) {
  const feitas = sessoes.filter((s) => s.fim).sort((a, b) => a.inicio - b.inicio);
  const semanas = feitas.length ? (agora - feitas[0].inicio) / (7 * 864e5) : 0;
  const c1 = semanas >= CONFIG.SWING_SEMANAS;
  // terra do chão (nível >= 1) com 3 séries de 10 numa mesma sessão
  const porSessao = {};
  for (const s of series) {
    if (s.exerciseId === 'terra' && (s.nivel ?? 0) >= 1 && (s.reps ?? 0) >= 10) porSessao[s.sessionId] = (porSessao[s.sessionId] || 0) + 1;
  }
  const c2 = Object.values(porSessao).some((n) => n >= 3);
  const ult = ultimasComExercicio('terra', sessoes, series, 2).map((s) => s.id);
  const dorLombar = series.some((s) => ult.includes(s.sessionId) && s.dor > 0 && (s.localDor === 'lombar' || s.exerciseId === 'terra'));
  const c3 = ult.length >= 2 && !dorLombar;
  return {
    liberado: c1 && c2 && c3 && !!estadoTerra,
    criterios: [
      { txt: `Pelo menos ${CONFIG.SWING_SEMANAS} semanas de treino`, ok: c1 },
      { txt: 'Terra com o kettlebell no chão: 3 séries de 10 na mesma sessão', ok: c2 },
      { txt: 'Sem dor lombar nas 2 últimas sessões com terra', ok: c3 },
    ],
  };
}

export function precisaBackup(ultimoBackupEm, qtdSessoes, agora = Date.now()) {
  if (!qtdSessoes) return false;
  if (!ultimoBackupEm) return true;
  return agora - ultimoBackupEm > CONFIG.BACKUP_DIAS * 864e5;
}

export const STORES = ['profile', 'exerciseState', 'sessions', 'sets', 'meta'];

export function validarBackup(obj) {
  if (!obj || typeof obj !== 'object') return { ok: false, erro: 'Arquivo não é um JSON de backup.' };
  if (obj.app !== 'kettlebell') return { ok: false, erro: 'Este arquivo não é um backup deste app.' };
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion > 1) return { ok: false, erro: 'Versão de backup não suportada.' };
  for (const s of STORES) if (!Array.isArray(obj[s])) return { ok: false, erro: `Backup incompleto: falta "${s}".` };
  const chaves = { profile: 'id', exerciseState: 'exerciseId', sessions: 'id', sets: 'id', meta: 'key' };
  for (const s of STORES) {
    if (obj[s].some((r) => !r || typeof r !== 'object' || r[chaves[s]] === undefined)) return { ok: false, erro: `Registro inválido em "${s}".` };
  }
  return { ok: true, contagem: { sessoes: obj.sessions.length, series: obj.sets.length } };
}

export function resumoSessao(series) {
  const reps = series.reduce((t, s) => t + (s.reps || 0), 0);
  const segundos = series.reduce((t, s) => t + (s.segundos || 0), 0);
  const nSeries = new Set(series.map((s) => `${s.exerciseId}#${s.serie}`)).size;
  const comDor = series.filter((s) => s.dor > 0).length;
  return { series: nSeries, reps, segundos, comDor };
}

export function textoAlvo(ex, nivel = 0) {
  const [a, b] = (ex.alvos && ex.alvos[nivel]) || ex.alvo;
  const u = ex.tipo === 'tempo' ? ' s' : ' reps';
  return `${a}–${b}${u}${ex.unilateral ? ' por lado' : ''}`;
}

export function fmtTempo(seg) {
  seg = Math.max(0, Math.round(seg));
  const m = Math.floor(seg / 60), s = seg % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtData(ts) {
  return new Date(ts).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

// ---------- Fase 2: progressão ----------
export const ETAPAS = ['reps', 'lento', 'pausa'];
export const NOME_ETAPA = { reps: 'ritmo normal', lento: 'descida em 3 s', pausa: 'pausa de 2 s no ponto difícil' };

export function alvoDe(ex, nivel = 0) {
  return (ex.alvos && ex.alvos[nivel]) || ex.alvo;
}

// Sugestão de progressão a partir da última sessão com o exercício.
// Retorna { tipo, msg, novo? } — "novo" é o que mudaria no estado do exercício se você aplicar.
export function sugerirProgressao(ex, exId, sessoes, series, estado = {}) {
  if (progressaoTravada(exId, sessoes, series)) return { tipo: 'travado', msg: 'Mantenha a versão atual: houve dor nas últimas sessões.' };
  const ult = ultimasComExercicio(exId, sessoes, series, 1)[0];
  if (!ult) return { tipo: 'sem-dados', msg: 'Ainda sem treino registrado.' };
  const nivel = estado.nivel ?? 0;
  const etapa = estado.etapa || 'reps';
  const doUlt = series.filter((s) => s.sessionId === ult.id && s.exerciseId === exId && (s.nivel ?? 0) === nivel && (s.etapa || 'reps') === etapa);
  if (!doUlt.length) return { tipo: 'manter', msg: 'Faça uma sessão na versão atual para ter base.' };
  const tempo = ex.tipo === 'tempo';
  const valor = (s) => (tempo ? s.segundos : s.reps) || 0;
  const [min, topo] = alvoDe(ex, nivel);
  const un = tempo ? ' s' : ' reps';
  const nSeries = new Set(doUlt.map((s) => s.serie)).size;
  const menor = Math.min(...doUlt.map(valor));
  if (nSeries < 3 || menor < topo) {
    return { tipo: 'subir', msg: `Busque ${tempo ? '+5 s' : '+1 rep'} por série até ${topo}${un}${ex.unilateral ? ' por lado' : ''}. Na última sessão o menor foi ${menor}${un}${nSeries < 3 ? ` em ${nSeries} série(s)` : ''}.` };
  }
  if (Math.max(...doUlt.map((s) => s.esforco || 0)) >= 9) {
    return { tipo: 'manter', msg: 'Você chegou ao topo da faixa, mas com esforço 9 ou mais. Repita antes de avançar.' };
  }
  const i = ETAPAS.indexOf(etapa);
  if (!tempo && i < ETAPAS.length - 1) {
    const prox = ETAPAS[i + 1];
    return { tipo: 'etapa', novo: { etapa: prox }, msg: `Próximo passo: ${NOME_ETAPA[prox]}, voltando para ${min} reps.` };
  }
  if (nivel < ex.niveis.length - 1) {
    const [m2] = alvoDe(ex, nivel + 1);
    return { tipo: 'nivel', novo: { nivel: nivel + 1, etapa: 'reps' }, msg: `Próximo passo: ${ex.niveis[nivel + 1]}, começando com ${m2}${un}.` };
  }
  return { tipo: 'topo', msg: 'Você está na versão mais difícil. Próximo passo: uma 4ª série ou um kettlebell mais pesado.' };
}

// ---------- Fase 2: painel ----------
export function inicioSemana(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const dia = (d.getDay() + 6) % 7; // segunda = 0
  d.setDate(d.getDate() - dia);
  return d.getTime();
}

const feitas = (sessoes) => sessoes.filter((s) => s.fim);

export function treinosPorSemana(sessoes) {
  const m = new Map();
  for (const s of feitas(sessoes)) { const k = inicioSemana(s.inicio); m.set(k, (m.get(k) || 0) + 1); }
  return m;
}

// Semanas seguidas (até a atual) com pelo menos "meta" treinos. A semana atual só conta se já bateu a meta.
export function sequenciaSemanas(sessoes, meta, agora = Date.now()) {
  const m = treinosPorSemana(sessoes);
  let k = inicioSemana(agora);
  if ((m.get(k) || 0) < meta) k = inicioSemana(k - 864e5);
  let n = 0;
  while ((m.get(k) || 0) >= meta) { n++; k = inicioSemana(k - 864e5); }
  return n;
}

export function volumeSemanal(sessoes, series, n = 8, agora = Date.now()) {
  const ok = new Set(feitas(sessoes).map((s) => s.id));
  const sem = [];
  let k = inicioSemana(agora);
  for (let i = 0; i < n; i++) { sem.unshift({ semana: k, series: 0, reps: 0, kg: 0, treinos: 0 }); k = inicioSemana(k - 864e5); }
  const idx = new Map(sem.map((s, i) => [s.semana, i]));
  const ses = new Map(feitas(sessoes).map((s) => [s.id, s]));
  for (const s of feitas(sessoes)) { const i = idx.get(inicioSemana(s.inicio)); if (i !== undefined) sem[i].treinos++; }
  const contadas = new Set();
  for (const s of series) {
    if (!ok.has(s.sessionId)) continue;
    const i = idx.get(inicioSemana(ses.get(s.sessionId).inicio));
    if (i === undefined) continue;
    const chave = `${s.sessionId}#${s.exerciseId}#${s.serie}`;
    if (!contadas.has(chave)) { contadas.add(chave); sem[i].series++; }
    sem[i].reps += s.reps || 0;
    sem[i].kg += (s.reps || 0) * (s.cargaKg || 0);
  }
  return sem;
}

// Evolução: por sessão, o pior lado da melhor série (reps ou segundos), com nível e dor.
export function evolucao(exId, ex, sessoes, series) {
  const porSessao = new Map();
  for (const s of series) {
    if (s.exerciseId !== exId) continue;
    (porSessao.get(s.sessionId) || porSessao.set(s.sessionId, []).get(s.sessionId)).push(s);
  }
  const out = [];
  for (const ses of feitas(sessoes).sort((a, b) => a.inicio - b.inicio)) {
    const l = porSessao.get(ses.id);
    if (!l) continue;
    const porSerie = new Map();
    for (const s of l) {
      const v = (ex.tipo === 'tempo' ? s.segundos : s.reps) || 0;
      porSerie.set(s.serie, Math.min(porSerie.has(s.serie) ? porSerie.get(s.serie) : Infinity, v));
    }
    out.push({ data: ses.inicio, valor: Math.max(...porSerie.values()), nivel: Math.max(...l.map((s) => s.nivel ?? 0)), dor: l.some((s) => s.dor > 0) });
  }
  return out;
}

export function diasTreinados(sessoes, ano, mes) {
  const d = new Set();
  for (const s of feitas(sessoes)) { const x = new Date(s.inicio); if (x.getFullYear() === ano && x.getMonth() === mes) d.add(x.getDate()); }
  return d;
}

// ---------- Fase 2: lembretes (.ics) ----------
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const p2 = (n) => String(n).padStart(2, '0');
const fmtLocal = (d) => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
const fmtUTC = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

// dias: 0=domingo..6=sábado; hora "HH:MM"
export function gerarICS({ dias, hora, duracao = 25, agora = new Date(), uid = 'kettlebell-lembrete' }) {
  if (!dias || !dias.length) throw new Error('Escolha pelo menos um dia.');
  const [h, m] = hora.split(':').map(Number);
  const ini = new Date(agora);
  ini.setHours(h, m, 0, 0);
  for (let i = 0; i < 8 && (!dias.includes(ini.getDay()) || ini <= agora); i++) ini.setDate(ini.getDate() + 1);
  const fim = new Date(ini.getTime() + duracao * 60000);
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//kettlebell//treino//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${uid}-${fmtUTC(agora)}@kettlebell`, `DTSTAMP:${fmtUTC(agora)}`,
    `DTSTART:${fmtLocal(ini)}`, `DTEND:${fmtLocal(fim)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${[...dias].sort().map((d) => BYDAY[d]).join(',')}`,
    'SUMMARY:Treino de kettlebell', 'DESCRIPTION:Abra o app e comece pelo aquecimento.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Treino de kettlebell em 15 minutos', 'TRIGGER:-PT15M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return linhas.join('\r\n') + '\r\n';
}

export function fmtBytes(b) {
  if (!b) return '0 MB';
  return b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(0.1, b / 1e6).toFixed(1)} MB`;
}
