// Animações originais em SVG: boneco de traço com cinemática direta.
// Vista lateral, olhando para a direita. viewBox 0 0 200 200, chão em y = 180.
// Ângulos em graus. Membros: medidos a partir da vertical para BAIXO (positivo = para a frente).
// Tronco e cabeça: medidos a partir da vertical para CIMA (positivo = inclinado para a frente).

export const L = { thigh: 38, shin: 36, torso: 50, neck: 7, head: 10, uarm: 27, farm: 25 };
export const GROUND = 180;

const DEFAULT = {
  ax: 100, ay: GROUND, thigh: 0, shin: 0, torso: 0, headTilt: 0, spine: 0,
  uarm: 0, farm: 0, hand: null, bend: 1,
  leg2: false, thigh2: 0, shin2: 0,
  arm2: false, uarm2: 0, farm2: 0, hand2: null, bend2: 1,
  kb: null, stick: false, arms: true, maos: null, root: 'ankle', hx: 100, hy: 172,
};

const rad = (d) => (d * Math.PI) / 180;
const down = (len, a) => [len * Math.sin(rad(a)), len * Math.cos(rad(a))];
const up = (len, a) => [len * Math.sin(rad(a)), -len * Math.cos(rad(a))];
const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
const sub = (p, v) => [p[0] - v[0], p[1] - v[1]];

// Cinemática inversa de 2 segmentos (ombro → cotovelo → mão)
function ik(s, t, a, b, bend) {
  const dx = t[0] - s[0], dy = t[1] - s[1];
  const d = Math.min(Math.hypot(dx, dy), a + b - 0.01);
  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const ang = base + bend * Math.acos(cosA);
  const elbow = [s[0] + a * Math.cos(ang), s[1] + a * Math.sin(ang)];
  const dir = [Math.cos(base), Math.sin(base)];
  return { elbow, hand: [s[0] + dir[0] * d, s[1] + dir[1] * d] };
}

export function solve(pose) {
  const P = { ...DEFAULT, ...pose };
  let ankle, knee, hip;
  if (P.root === 'hip') {
    hip = [P.hx, P.hy];
    knee = add(hip, down(L.thigh, P.thigh));
    ankle = add(knee, down(L.shin, P.shin));
  } else {
    ankle = [P.ax, P.ay];
    knee = sub(ankle, down(L.shin, P.shin));
    hip = sub(knee, down(L.thigh, P.thigh));
  }
  const shoulder = add(hip, up(L.torso, P.torso));
  const headC = add(shoulder, up(L.neck + L.head, P.torso + P.headTilt));
  // ponto de controle da coluna (curvatura: + arredonda para trás/cima)
  const mid = [(hip[0] + shoulder[0]) / 2, (hip[1] + shoulder[1]) / 2];
  const perp = up(1, P.torso - 90); // perpendicular apontando para as costas
  const spineCtrl = add(mid, [perp[0] * P.spine * 2, perp[1] * P.spine * 2]);

  let stick = null;
  if (P.stick) {
    const off = [perp[0] * 7, perp[1] * 7];
    const a = add(hip, [off[0] - (shoulder[0] - hip[0]) * 0.15, off[1] - (shoulder[1] - hip[1]) * 0.15]);
    const b = add(headC, [off[0] + (headC[0] - hip[0]) * 0.12, off[1] + (headC[1] - hip[1]) * 0.12]);
    stick = [a, b];
  }

  const arm = (u, f, target, bend) => {
    if (target) return ik(shoulder, target, L.uarm, L.farm, bend);
    const elbow = add(shoulder, down(L.uarm, u));
    return { elbow, hand: add(elbow, down(L.farm, f)) };
  };
  const a1 = arm(P.uarm, P.farm, P.hand, P.bend);
  const a2 = P.arm2 ? arm(P.uarm2, P.farm2, P.hand2, P.bend2) : null;

  let knee2 = null, ankle2 = null;
  if (P.leg2) {
    knee2 = add(hip, down(L.thigh, P.thigh2));
    ankle2 = add(knee2, down(L.shin, P.shin2));
  }

  let kb = null;
  if (P.kb === 'hand') kb = add(a1.hand, [0, 12]);
  else if (P.kb === 'chest') kb = add(a1.hand, [4, 3]);
  else if (P.kb === 'acima') kb = add(a1.hand, [0, -9]);

  return { ankle, knee, hip, shoulder, headC, spineCtrl, elbow: a1.elbow, hand: a1.hand,
    arm2: a2, knee2, ankle2, kb, stick, arms: P.arms };
}

const f = (n) => n.toFixed(1);
const line = (a, b, cls) => `<line class="${cls}" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/>`;

export function kettlebellSvg(c) {
  const [x, y] = c;
  return `<g class="kb"><path class="kb-handle" d="M${f(x - 6)} ${f(y - 5)} V${f(y - 12)} Q${f(x)} ${f(y - 18)} ${f(x + 6)} ${f(y - 12)} V${f(y - 5)}"/>` +
    `<circle class="kb-body" cx="${f(x)}" cy="${f(y + 1)}" r="8.5"/></g>`;
}

export function figureSvg(pose) {
  const s = solve(pose);
  let out = '';
  // membros de trás (mais claros)
  if (s.knee2) out += line(s.hip, s.knee2, 'limb back') + line(s.knee2, s.ankle2, 'limb back') + line(s.ankle2, [s.ankle2[0] + 8, s.ankle2[1]], 'limb back');
  if (s.arm2) out += line(s.shoulder, s.arm2.elbow, 'limb back') + line(s.arm2.elbow, s.arm2.hand, 'limb back');
  if (s.stick) out += line(s.stick[0], s.stick[1], 'stick');
  out += line(s.hip, s.knee, 'limb') + line(s.knee, s.ankle, 'limb') + line(s.ankle, [s.ankle[0] + 9, s.ankle[1]], 'limb');
  out += `<path class="limb" d="M${f(s.hip[0])} ${f(s.hip[1])} Q${f(s.spineCtrl[0])} ${f(s.spineCtrl[1])} ${f(s.shoulder[0])} ${f(s.shoulder[1])}"/>`;
  out += `<circle class="head" cx="${f(s.headC[0])}" cy="${f(s.headC[1])}" r="${L.head}"/>`;
  if (s.arms) out += line(s.shoulder, s.elbow, 'limb') + line(s.elbow, s.hand, 'limb');
  if (s.kb) out += kettlebellSvg(s.kb);
  return out;
}

export function propSvg(p) {
  if (p.t === 'rect') return `<rect class="prop" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="3"/>`;
  if (p.t === 'kb') return kettlebellSvg([p.x, p.y]);
  return '';
}

const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);

function lerpPose(a, b, t) {
  const o = { ...a };
  for (const k of Object.keys(b)) {
    const va = a[k], vb = b[k];
    if (typeof vb === 'number' && typeof va === 'number') o[k] = va + (vb - va) * t;
    else if (Array.isArray(vb) && Array.isArray(va)) o[k] = va.map((v, i) => v + (vb[i] - v) * t);
    else o[k] = t < 0.5 && va !== undefined ? va : vb;
  }
  return o;
}

// Pose num instante (ms) de uma animação { frames: [{p, ms, hold}] } em loop
export function poseAt(anim, ms) {
  const fr = anim.frames;
  const total = fr.reduce((s, k) => s + k.ms + (k.hold || 0), 0);
  let t = ms % total;
  for (let i = 0; i < fr.length; i++) {
    const prev = fr[(i - 1 + fr.length) % fr.length].p;
    const k = fr[i];
    if (t < k.ms) return lerpPose({ ...prev }, k.p, k.ms ? ease(t / k.ms) : 1);
    t -= k.ms;
    if (t < (k.hold || 0)) return { ...k.p };
    t -= k.hold || 0;
  }
  return { ...fr[0].p };
}

export function staticSvg(anim, size = 200) {
  const props = (anim.props || []).map(propSvg).join('');
  return `<svg class="anim" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="${anim.label || 'animação do exercício'}">` +
    `<line class="ground" x1="0" y1="${GROUND}" x2="200" y2="${GROUND}"/>${props}<g class="fig">${figureSvg(anim.frames[0].p)}</g></svg>`;
}

// Liga a animação num <svg> já no DOM. Para sozinha quando o elemento sai da página.
export function play(svg, anim) {
  const g = svg.querySelector('.fig');
  if (!g || typeof requestAnimationFrame === 'undefined') return;
  const t0 = performance.now();
  let last = 0;
  const tick = (now) => {
    if (!svg.isConnected) return;
    if (now - last > 33) {
      g.innerHTML = figureSvg(poseAt(anim, now - t0));
      last = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---------- 3D ----------
// Converte a pose 2D (plano sagital) em juntas 3D dos dois lados do corpo.
// Unidade: metro aproximado (1 unidade 2D = 1 cm). x = frente, y = cima, z = lado (+ perto da câmera lateral).
export const LARG = { quadril: 0.10, ombro: 0.18, maosCentro: 0.06 };

export function solve3D(pose) {
  const P = { ...DEFAULT, ...pose };
  const s = solve(P);
  const v = (p, z = 0) => [(p[0] - 100) / 100, (GROUND - p[1]) / 100, z];
  const qz = LARG.quadril, oz = LARG.ombro;
  const legFar = s.knee2 ? { knee: s.knee2, ankle: s.ankle2 } : { knee: s.knee, ankle: s.ankle };
  const armFar = s.arm2 ? s.arm2 : { elbow: s.elbow, hand: s.hand };
  // mãos ao centro (goblet, terra): as duas mãos convergem para perto do meio
  const centro = P.maos === 'centro';
  const hz = centro ? LARG.maosCentro : oz;
  const ez = centro ? oz * 0.85 : oz;
  const spineMid = [0.25 * s.hip[0] + 0.5 * s.spineCtrl[0] + 0.25 * s.shoulder[0], 0.25 * s.hip[1] + 0.5 * s.spineCtrl[1] + 0.25 * s.shoulder[1]];
  const J = {
    pelve: v(s.hip), lombar: v(spineMid), peito: v(s.shoulder), cabeca: v(s.headC),
    quadrilD: v(s.hip, qz), joelhoD: v(s.knee, qz), tornozeloD: v(s.ankle, qz),
    quadrilE: v(s.hip, -qz), joelhoE: v(legFar.knee, -qz), tornozeloE: v(legFar.ankle, -qz),
    ombroD: v(s.shoulder, oz), cotoveloD: v(s.elbow, ez), punhoD: v(s.hand, hz),
    ombroE: v(s.shoulder, -oz), cotoveloE: v(armFar.elbow, -ez), punhoE: v(armFar.hand, -hz),
  };
  J.pescoco = [J.peito[0] + (J.cabeca[0] - J.peito[0]) * 0.35, J.peito[1] + (J.cabeca[1] - J.peito[1]) * 0.35, 0];
  J.torsoAng = P.torso;
  J.headAng = P.torso + P.headTilt;
  J.braco = P.arms;
  if (s.kb) J.kb = v(s.kb, P.kb === 'chest' || P.kb === 'acima' || centro ? 0 : oz);
  return J;
}
