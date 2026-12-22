// Casos de teste das funções puras. Rodam no navegador (tests.html) e no Node (tests/run-node.mjs).
import * as R from '../js/rules.js';
import { solve, poseAt } from '../js/anim.js';
import { ANIMS } from '../js/data/anims.js';
import { EXERCICIOS } from '../js/data/exercises.js';
import { AQUECIMENTO } from '../js/data/plan.js';

const igual = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ''} esperado ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`); };
const ok = (v, m) => { if (!v) throw new Error(m || 'falhou'); };
const dia = 864e5;

export const CASOS = {
  'treino A alterna agachamento e remada, depois prancha'() {
    const p = R.montarPassos('A');
    igual(p.map((x) => x.exId), ['agachamento', 'remada', 'agachamento', 'remada', 'agachamento', 'remada', 'prancha', 'prancha', 'prancha']);
    igual(p.map((x) => x.serie), [1, 1, 2, 2, 3, 3, 1, 2, 3]);
  },
  'treino B tem 9 passos'() { igual(R.montarPassos('B').length, 9); },
  'dor 0 segue'() { igual(R.avaliarDor(0).acao, 'ok'); },
  'dor 1 a 3 adapta'() { igual(R.avaliarDor(2).acao, 'adaptar'); igual(R.avaliarDor(3).acao, 'adaptar'); },
  'dor 4 pula'() { igual(R.avaliarDor(4).acao, 'pular'); },
  'dor aumentando pula'() { igual(R.avaliarDor(3, 2).acao, 'pular'); igual(R.avaliarDor(2, 2).acao, 'adaptar'); },
  'remover restantes tira só o exercício com dor, depois do índice'() {
    const p = R.montarPassos('A');
    const n = R.removerRestantes(p, 2, 'agachamento');
    igual(n.map((x) => x.exId), ['agachamento', 'remada', 'agachamento', 'remada', 'remada', 'prancha', 'prancha', 'prancha']);
  },
  'próximo treino alterna e começa por A'() {
    igual(R.proximoTreino([]), 'A');
    igual(R.proximoTreino([{ treino: 'A', inicio: 1, fim: 2 }]), 'B');
    igual(R.proximoTreino([{ treino: 'A', inicio: 1, fim: 2 }, { treino: 'B', inicio: 5, fim: 6 }]), 'A');
    igual(R.proximoTreino([{ treino: 'A', inicio: 1, fim: 2 }, { treino: 'B', inicio: 5, fim: null }]), 'B');
  },
  'progressão travada com dor nas 2 últimas sessões'() {
    const s = [{ id: 's1', inicio: 1, fim: 2 }, { id: 's2', inicio: 3, fim: 4 }, { id: 's3', inicio: 5, fim: 6 }];
    const comDor = [{ sessionId: 's2', exerciseId: 'terra', dor: 2 }, { sessionId: 's3', exerciseId: 'terra', dor: 0 }];
    ok(R.progressaoTravada('terra', s, comDor));
    const antiga = [{ sessionId: 's1', exerciseId: 'terra', dor: 3 }, { sessionId: 's2', exerciseId: 'terra', dor: 0 }, { sessionId: 's3', exerciseId: 'terra', dor: 0 }];
    ok(!R.progressaoTravada('terra', s, antiga));
  },
  'swing bloqueado no começo e liberado com os critérios'() {
    igual(R.statusSwing([], [], null).liberado, false);
    const agora = 30 * dia;
    const s = [{ id: 'a', inicio: 0, fim: 1 }, { id: 'b', inicio: 20 * dia, fim: 20 * dia + 1 }, { id: 'c', inicio: 25 * dia, fim: 25 * dia + 1 }];
    const terra = (sid) => [1, 2, 3].map((n) => ({ sessionId: sid, exerciseId: 'terra', nivel: 1, reps: 10, serie: n, dor: 0 }));
    const st = R.statusSwing(s, [...terra('b'), ...terra('c')], { nivel: 1 }, agora);
    ok(st.liberado, JSON.stringify(st));
    const comDor = [...terra('b'), ...terra('c').map((x, i) => (i ? x : { ...x, dor: 2, localDor: 'lombar' }))];
    ok(!R.statusSwing(s, comDor, { nivel: 1 }, agora).liberado);
  },
  'backup: lembrete'() {
    ok(!R.precisaBackup(null, 0));
    ok(R.precisaBackup(null, 1));
    ok(!R.precisaBackup(Date.now(), 3));
    ok(R.precisaBackup(Date.now() - 20 * dia, 3));
  },
  'backup: validação'() {
    const bom = { app: 'kettlebell', schemaVersion: 1, profile: [{ id: 'me' }], exerciseState: [], sessions: [{ id: 'x' }], sets: [{ id: 'y' }, { id: 'z' }], meta: [] };
    igual(R.validarBackup(bom), { ok: true, contagem: { sessoes: 1, series: 2 } });
    ok(!R.validarBackup({ ...bom, app: 'outro' }).ok);
    ok(!R.validarBackup({ ...bom, sets: undefined }).ok);
    ok(!R.validarBackup({ ...bom, sets: [{}] }).ok);
    ok(!R.validarBackup(null).ok);
  },
  'resumo da sessão'() {
    const r = R.resumoSessao([{ exerciseId: 'remada', serie: 1, reps: 8, lado: 'esquerdo', dor: 0 }, { exerciseId: 'remada', serie: 1, reps: 8, lado: 'direito', dor: 1 }, { exerciseId: 'prancha', serie: 1, segundos: 25, dor: 0 }]);
    igual(r, { series: 2, reps: 16, segundos: 25, comDor: 1 });
  },
  'formatos'() { igual(R.fmtTempo(75), '1:15'); igual(R.fmtTempo(9.4), '0:09'); igual(R.textoAlvo(EXERCICIOS.remada), '8–10 reps por lado'); },
  'toda ficha tem animação, níveis, passos e erros'() {
    for (const [id, ex] of Object.entries(EXERCICIOS)) {
      ok(ANIMS[ex.anim], 'sem animação: ' + id);
      ok(ex.niveis.length >= 2 && ex.passos.length >= 3 && ex.erros.length >= 3 && ex.respiracao && ex.maisFacil && ex.maisDificil, 'ficha incompleta: ' + id);
    }
    for (const a of AQUECIMENTO) ok(ANIMS[a.anim], 'aquecimento sem animação: ' + a.id);
  },
  'animações: segmentos mantêm o comprimento e ficam no quadro'() {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (const [k, a] of Object.entries(ANIMS)) {
      for (let t = 0; t < 6000; t += 137) {
        const s = solve(poseAt(a, t));
        ok(Math.abs(d(s.hip, s.knee) - 38) < 0.01 && Math.abs(d(s.knee, s.ankle) - 36) < 0.01, 'perna ' + k);
        for (const p of [s.headC, s.hand, s.elbow, s.hip, s.knee]) ok(p[0] > -5 && p[0] < 205 && p[1] > -5 && p[1] <= 181, `fora do quadro em ${k}: ${p}`);
      }
    }
  },
  'cinemática inversa alcança a parede na flexão'() {
    for (const f of ANIMS.flexao.frames) {
      const s = solve(f.p);
      ok(Math.abs(s.hand[0] - 176) < 1.5, 'mão longe da parede: ' + s.hand);
    }
  },
  async 'boneco 3D: monta todos os exercícios, músculos válidos e sem NaN'() {
    const { construir, MUSCULOS } = await import('../js/mannequin3d.js');
    const { NOMES_MUSCULOS } = await import('../js/data/exercises.js');
    for (const [id, ex] of Object.entries(EXERCICIOS)) {
      for (const m of [...ex.musculos.prim, ...ex.musculos.sec]) ok(MUSCULOS[m] && NOMES_MUSCULOS[m], `músculo desconhecido em ${id}: ${m}`);
      ok(ex.pontos.length >= 2 && ex.foco.length >= 1, 'pontos-chave faltando em ' + id);
      for (const pares of [false, true]) {
        const c = construir(ANIMS[ex.anim], { foco: ex.foco, musculos: ex.musculos, pares });
        for (let t = 0; t < 4000; t += 333) c.atualizar(t, t);
        c.scene.traverse((o) => { if (o.isMesh) ok([o.position.x, o.position.y, o.position.z].every(Number.isFinite), 'NaN em ' + id); });
      }
    }
  },
  async 'boneco 3D: quadríceps na frente da coxa, posteriores atrás'() {
    const { construir } = await import('../js/mannequin3d.js');
    const c = construir(ANIMS.agachamento, { musculos: { prim: ['quadriceps', 'isquiotibiais'], sec: [] } });
    const corpo = c.corpos[0];
    const coxa = corpo.segs.find((x) => x.nome === 'coxaD').m.position.x;
    for (const cm of corpo.camadas.filter((x) => x.seg === 'coxaD')) ok(Math.sign(cm.m.position.x - coxa) === cm.def.lado, 'lado errado');
  },
};

export async function rodar(log = console.log) {
  let falhas = 0;
  for (const [nome, fn] of Object.entries(CASOS)) {
    try { await fn(); log(`ok   ${nome}`); } catch (e) { falhas++; log(`FALHA ${nome}: ${e.message}`); }
  }
  log(`${Object.keys(CASOS).length - falhas}/${Object.keys(CASOS).length} passaram`);
  return falhas;
}
