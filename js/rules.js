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

export function textoAlvo(ex) {
  const [a, b] = ex.alvo;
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
