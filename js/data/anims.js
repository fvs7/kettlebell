// Poses das animações (ver js/anim.js para as convenções de ângulo).
const goblet = { uarm: 15, farm: 168, kb: 'chest', maos: 'centro' };

export const ANIMS = {
  agachamento: {
    label: 'Agachamento goblet até o banco',
    props: [{ t: 'rect', x: 60, y: 146, w: 32, h: 34 }],
    frames: [
      { p: { ax: 112, ...goblet }, ms: 900, hold: 500 },
      { p: { ax: 112, thigh: 86, shin: -22, torso: 34, uarm: 28, farm: 172, kb: 'chest', maos: 'centro' }, ms: 1800, hold: 500 },
      { p: { ax: 112, ...goblet }, ms: 1100 },
    ],
  },
  remada: {
    label: 'Remada apoiada no banco',
    props: [{ t: 'rect', x: 150, y: 118, w: 40, h: 62 }],
    frames: [
      { p: { ax: 112, thigh: 18, shin: 0, leg2: true, thigh2: -22, shin2: -6, torso: 72,
        uarm: 0, farm: 0, kb: 'hand', arm2: true, hand2: [166, 118], bend2: -1 }, ms: 1300, hold: 400 },
      { p: { ax: 112, thigh: 18, shin: 0, leg2: true, thigh2: -22, shin2: -6, torso: 72,
        uarm: -120, farm: 0, kb: 'hand', arm2: true, hand2: [166, 118], bend2: -1 }, ms: 1000, hold: 700 },
    ],
  },
  prancha: {
    label: 'Prancha inclinada na bancada',
    props: [{ t: 'rect', x: 132, y: 142, w: 58, h: 38 }],
    frames: [
      { p: { ax: 42, thigh: -58, shin: -58, torso: 58, uarm: 0, farm: 90, headTilt: 15 }, ms: 1600 },
      { p: { ax: 42, thigh: -57, shin: -57, torso: 57, uarm: 0, farm: 90, headTilt: 15 }, ms: 1600 },
    ],
  },
  terra: {
    label: 'Terra com kettlebell elevado',
    props: [{ t: 'rect', x: 118, y: 160, w: 36, h: 20 }],
    frames: [
      { p: { ax: 104, kb: 'hand', maos: 'centro' }, ms: 1200, hold: 500 },
      { p: { ax: 104, thigh: 34, shin: -12, torso: 62, uarm: 0, farm: 0, headTilt: -20, kb: 'hand', maos: 'centro' }, ms: 1600, hold: 300 },
      { p: { ax: 104, kb: 'hand', maos: 'centro' }, ms: 1100 },
    ],
  },
  flexao: {
    label: 'Flexão na parede',
    props: [{ t: 'rect', x: 176, y: 20, w: 10, h: 160 }],
    frames: [
      { p: { ax: 86, thigh: -18, shin: -18, torso: 18, hand: [176, 70], bend: 1 }, ms: 1300, hold: 400 },
      { p: { ax: 86, thigh: -30, shin: -30, torso: 30, hand: [176, 70], bend: 1 }, ms: 1500, hold: 300 },
    ],
  },
  caminhada: {
    label: 'Caminhada com peso numa mão',
    props: [],
    frames: [
      { p: { ax: 100, leg2: true, thigh2: 0, shin2: 0, uarm: 2, farm: 0, kb: 'hand', arm2: true, uarm2: -14, farm2: 8 }, ms: 500 },
      { p: { ax: 100, leg2: true, thigh2: 38, shin2: -8, uarm: 2, farm: 0, kb: 'hand', arm2: true, uarm2: 14, farm2: 22 }, ms: 500 },
    ],
  },
  // aquecimento
  marcha: {
    label: 'Marcha no lugar',
    props: [],
    frames: [
      { p: { ax: 100, leg2: true, thigh2: 0, shin2: 0, uarm: 20, farm: 40, arm2: true, uarm2: -20, farm2: 0 }, ms: 450 },
      { p: { ax: 100, leg2: true, thigh2: 50, shin2: -10, uarm: -20, farm: 0, arm2: true, uarm2: 20, farm2: 40 }, ms: 450 },
    ],
  },
  ombros: {
    label: 'Círculos de ombro',
    props: [],
    frames: [
      { p: { ax: 100, uarm: 0, farm: 0 }, ms: 0 },
      { p: { ax: 100, uarm: 90, farm: 90 }, ms: 500 },
      { p: { ax: 100, uarm: 180, farm: 180 }, ms: 500 },
      { p: { ax: 100, uarm: 270, farm: 270 }, ms: 500 },
      { p: { ax: 100, uarm: 360, farm: 360 }, ms: 500 },
    ],
  },
  gatocamelo: {
    label: 'Gato-camelo em pé',
    props: [],
    frames: [
      { p: { ax: 112, thigh: 18, shin: -8, torso: 48, spine: 9, headTilt: 30, hand: [128, 128] }, ms: 1400, hold: 300 },
      { p: { ax: 112, thigh: 18, shin: -8, torso: 48, spine: -6, headTilt: -10, hand: [128, 128] }, ms: 1400, hold: 300 },
    ],
  },
  dobradica: {
    label: 'Dobradiça do quadril com cabo de vassoura',
    props: [],
    frames: [
      { p: { ax: 104, stick: true, arms: false }, ms: 1100, hold: 400 },
      { p: { ax: 104, thigh: 30, shin: -12, torso: 58, stick: true, arms: false }, ms: 1500, hold: 300 },
    ],
  },
  agachamentoLivre: {
    label: 'Agachamento até o banco sem peso',
    props: [{ t: 'rect', x: 60, y: 146, w: 32, h: 34 }],
    frames: [
      { p: { ax: 112, uarm: 80, farm: 80 }, ms: 900, hold: 400 },
      { p: { ax: 112, thigh: 86, shin: -22, torso: 34, uarm: 100, farm: 100 }, ms: 1500, hold: 400 },
      { p: { ax: 112, uarm: 80, farm: 80 }, ms: 1000 },
    ],
  },
};
