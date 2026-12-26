// Poses extras para o programa de 7 dias (mesmas convenções de js/anim.js).
const rack = { uarm: 15, farm: 168, kb: 'chest', maos: 'centro' };
const deitado = { root: 'hip', hx: 108, hy: 171, torso: -90, headTilt: 0, uarm: 90, farm: 90 };

export const ANIMS_PROGRAMA = {
  gobletLivre: {
    label: 'Agachamento goblet', props: [],
    frames: [
      { p: { ax: 112, ...rack }, ms: 900, hold: 400 },
      { p: { ax: 112, thigh: 96, shin: -30, torso: 38, uarm: 28, farm: 172, kb: 'chest', maos: 'centro' }, ms: 1500, hold: 300 },
      { p: { ax: 112, ...rack }, ms: 1000 },
    ],
  },
  gobletLivreSemPeso: {
    label: 'Agachamento com o peso do corpo', props: [],
    frames: [
      { p: { ax: 112, uarm: 80, farm: 80 }, ms: 800, hold: 200 },
      { p: { ax: 112, thigh: 96, shin: -30, torso: 38, uarm: 100, farm: 100 }, ms: 1100, hold: 200 },
      { p: { ax: 112, uarm: 80, farm: 80 }, ms: 900 },
    ],
  },
  swing: {
    label: 'Swing com as duas mãos', props: [],
    frames: [
      { p: { ax: 104, thigh: 32, shin: -12, torso: 62, uarm: -28, farm: -30, kb: 'hand', maos: 'centro', headTilt: -25 }, ms: 650, hold: 80 },
      { p: { ax: 104, thigh: 0, shin: 0, torso: -4, uarm: 88, farm: 92, kb: 'hand', maos: 'centro' }, ms: 650, hold: 120 },
    ],
  },
  rdl: {
    label: 'Levantamento terra romeno (RDL)', props: [],
    frames: [
      { p: { ax: 104, kb: 'hand', maos: 'centro' }, ms: 1100, hold: 400 },
      { p: { ax: 104, thigh: 22, shin: -6, torso: 74, uarm: 0, farm: 0, headTilt: -25, kb: 'hand', maos: 'centro' }, ms: 1700, hold: 300 },
      { p: { ax: 104, kb: 'hand', maos: 'centro' }, ms: 1100 },
    ],
  },
  terraChao: {
    label: 'Levantamento terra com as duas mãos', props: [],
    frames: [
      { p: { ax: 104, kb: 'hand', maos: 'centro' }, ms: 1100, hold: 400 },
      { p: { ax: 104, thigh: 58, shin: -22, torso: 58, uarm: 0, farm: 0, headTilt: -22, kb: 'hand', maos: 'centro' }, ms: 1600, hold: 300 },
      { p: { ax: 104, kb: 'hand', maos: 'centro' }, ms: 1100 },
    ],
  },
  press: {
    label: 'Desenvolvimento acima da cabeça (duas mãos)', props: [], vb: '0 -26 200 226',
    frames: [
      { p: { ax: 100, ...rack }, ms: 900, hold: 400 },
      { p: { ax: 100, uarm: 176, farm: 180, kb: 'acima', maos: 'centro' }, ms: 1000, hold: 400 },
      { p: { ax: 100, ...rack }, ms: 1200 },
    ],
  },
  remada2: {
    label: 'Remada com as duas mãos', props: [],
    frames: [
      { p: { ax: 104, thigh: 28, shin: -10, torso: 58, uarm: 0, farm: 0, headTilt: -20, kb: 'hand', maos: 'centro' }, ms: 1200, hold: 300 },
      { p: { ax: 104, thigh: 28, shin: -10, torso: 58, uarm: -62, farm: 2, headTilt: -20, kb: 'hand', maos: 'centro' }, ms: 900, hold: 500 },
    ],
  },
  pranchaChao: {
    label: 'Prancha no chão', props: [],
    frames: [
      { p: { ax: 30, thigh: -75, shin: -75, torso: 75, uarm: 0, farm: 90, headTilt: 15 }, ms: 1600 },
      { p: { ax: 30, thigh: -74, shin: -74, torso: 74, uarm: 0, farm: 90, headTilt: 15 }, ms: 1600 },
    ],
  },
  abdInfra: {
    label: 'Abdominal infra (elevação de pernas deitado)', props: [],
    frames: [
      { p: { ...deitado, thigh: 82, shin: 84 }, ms: 1300, hold: 300 },
      { p: { ...deitado, thigh: 172, shin: 176 }, ms: 1200, hold: 300 },
    ],
  },
  highPull: {
    label: 'High pull com parada no chão', props: [],
    frames: [
      { p: { ax: 104, thigh: 60, shin: -22, torso: 55, uarm: 0, farm: 0, headTilt: -22, kb: 'hand', maos: 'centro' }, ms: 900, hold: 400 },
      { p: { ax: 104, thigh: 0, shin: 0, torso: -3, uarm: -100, farm: 80, kb: 'hand', maos: 'centro' }, ms: 700, hold: 300 },
    ],
  },
  thruster: {
    label: 'Thruster', props: [], vb: '0 -26 200 226',
    frames: [
      { p: { ax: 112, ...rack }, ms: 700, hold: 200 },
      { p: { ax: 112, thigh: 96, shin: -30, torso: 38, uarm: 28, farm: 172, kb: 'chest', maos: 'centro' }, ms: 1300, hold: 200 },
      { p: { ax: 112, ...rack }, ms: 900 },
      { p: { ax: 112, uarm: 176, farm: 180, kb: 'acima', maos: 'centro' }, ms: 800, hold: 300 },
    ],
  },
  bomDia: {
    label: 'Bom dia', props: [],
    frames: [
      { p: { ax: 104, arms: false }, ms: 1100, hold: 300 },
      { p: { ax: 104, thigh: 16, shin: -6, torso: 72, headTilt: -20, arms: false }, ms: 1500, hold: 300 },
    ],
  },
  torcao: {
    label: 'Torção de tronco ajoelhado', props: [],
    frames: [
      { p: { root: 'hip', hx: 100, hy: 140, thigh: 0, shin: -90, uarm: 90, farm: 90, arm2: true, uarm2: -90, farm2: -90 }, ms: 900, hold: 200 },
      { p: { root: 'hip', hx: 100, hy: 140, thigh: 0, shin: -90, uarm: -90, farm: -90, arm2: true, uarm2: 90, farm2: 90 }, ms: 900, hold: 200 },
    ],
  },
  pelvica: {
    label: 'Elevação pélvica unilateral', props: [],
    frames: [
      { p: { root: 'hip', hx: 100, hy: 172, torso: -90, thigh: 135, shin: 20, leg2: true, thigh2: 128, shin2: 128, uarm: 90, farm: 90 }, ms: 1100, hold: 300 },
      { p: { root: 'hip', hx: 100, hy: 150, torso: -112, thigh: 100, shin: 0, leg2: true, thigh2: 100, shin2: 100, uarm: 90, farm: 90 }, ms: 1000, hold: 500 },
    ],
  },
  polichinelo: {
    label: 'Polichinelos', props: [], vb: '0 -26 200 226',
    frames: [
      { p: { ax: 100, ay: 180, uarm: 0, farm: 0 }, ms: 350 },
      { p: { ax: 100, ay: 172, uarm: 175, farm: 178 }, ms: 350 },
    ],
  },
  descanso: {
    label: 'Recuperação', props: [],
    frames: [
      { p: { ax: 100, uarm: 4, farm: 4 }, ms: 1800 },
      { p: { ax: 100, uarm: 6, farm: 6, headTilt: 4 }, ms: 1800 },
    ],
  },
};
