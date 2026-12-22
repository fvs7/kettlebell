// Boneco 3D articulado (manequim) com juntas à mostra e músculos-alvo em vermelho.
// Usa Three.js (vendor/three.module.min.js, licença MIT), carregado só quando a tela precisa.
import * as T from '../vendor/three.module.min.js';
import { poseAt, solve3D } from './anim.js';

const COR = {
  corpo: 0xe9e9ec, junta: 0xb7bcc4, foco: 0x2a9d8f, prim: 0xd6402a, sec: 0xf2a48f,
  kb: 0x2e3238, prop: 0xbfc4cc, parede: 0xd3d7dd, chao: 0xe4e7eb, grade: 0xcfd4db, rosto: 0xc9cdd3,
};
const ELEV = 0.06; // altura do tornozelo acima do chão

// Juntas que podem entrar nos pontos-chave
export const GRUPOS = {
  joelhos: ['joelhoD', 'joelhoE'], quadril: ['quadrilD', 'quadrilE'], lombar: ['lombar'],
  ombros: ['ombroD', 'ombroE'], cotovelos: ['cotoveloD', 'cotoveloE'], punhos: ['punhoD', 'punhoE'],
  tornozelos: ['tornozeloD', 'tornozeloE'], pescoco: ['pescoco'],
};

const RAIO_JUNTA = {
  ombroD: 0.052, ombroE: 0.052, cotoveloD: 0.042, cotoveloE: 0.042, punhoD: 0.036, punhoE: 0.036,
  quadrilD: 0.058, quadrilE: 0.058, joelhoD: 0.052, joelhoE: 0.052, tornozeloD: 0.042, tornozeloE: 0.042,
  lombar: 0.058, pescoco: 0.04,
};
// [de, para, raio, nome]
const SEGMENTOS = [
  ['quadrilD', 'joelhoD', 0.062, 'coxaD'], ['joelhoD', 'tornozeloD', 0.048, 'pernaD'],
  ['quadrilE', 'joelhoE', 0.062, 'coxaE'], ['joelhoE', 'tornozeloE', 0.048, 'pernaE'],
  ['ombroD', 'cotoveloD', 0.044, 'bracoD'], ['cotoveloD', 'punhoD', 0.036, 'antebracoD'],
  ['ombroE', 'cotoveloE', 0.044, 'bracoE'], ['cotoveloE', 'punhoE', 0.036, 'antebracoE'],
  ['quadrilE', 'quadrilD', 0.052, 'bacia'], ['ombroE', 'ombroD', 0.046, 'clavicula'],
  ['pelve', 'lombar', 0.08, 'abdome'], ['peito', 'pescoco', 0.038, 'pescoco'],
];
const BRACO = new Set(['ombroD', 'cotoveloD', 'punhoD', 'ombroE', 'cotoveloE', 'punhoE']);

// Músculos: camada vermelha sobre um segmento, de um lado (frente +1 / trás -1 no plano do movimento).
// lado: sinal em relação à "frente" do segmento; esp: espessura; comp: fração do comprimento.
export const MUSCULOS = {
  quadriceps: { segs: ['coxaD', 'coxaE'], lado: 1, esp: 0.045, comp: 0.78 },
  isquiotibiais: { segs: ['coxaD', 'coxaE'], lado: -1, esp: 0.042, comp: 0.75 },
  panturrilhas: { segs: ['pernaD', 'pernaE'], lado: -1, esp: 0.036, comp: 0.55, desloc: -0.15 },
  abdome: { segs: ['abdome'], lado: 1, esp: 0.055, comp: 0.9 },
  lombares: { segs: ['abdome'], lado: -1, esp: 0.05, comp: 0.9 },
  biceps: { segs: ['bracoD', 'bracoE'], lado: 1, esp: 0.032, comp: 0.7 },
  triceps: { segs: ['bracoD', 'bracoE'], lado: -1, esp: 0.034, comp: 0.75 },
  antebracos: { segs: ['antebracoD', 'antebracoE'], lado: 1, esp: 0.03, comp: 0.7 },
  trapezio: { segs: ['clavicula'], lado: -1, esp: 0.035, comp: 0.7 },
  peitoral: { peito: 1 }, dorsais: { peito: -1 }, gluteos: { pelve: -1 }, deltoides: { juntas: ['ombroD', 'ombroE'] },
};


const Y = new T.Vector3(0, 1, 0);

function criarCorpo(scene, geo, mats, dx, foco, musc) {
  const g = new T.Group();
  g.position.x = dx;
  scene.add(g);
  const vec = (p) => new T.Vector3(p[0], p[1] + ELEV, p[2]);
  const mesh = (gm, mat) => { const m = new T.Mesh(gm, mat); m.castShadow = true; g.add(m); return m; };
  const destaque = new Set(foco.flatMap((n) => GRUPOS[n] || []));
  const corDe = (nome) => (musc.prim.includes(nome) ? mats.prim : musc.sec.includes(nome) ? mats.sec : null);
  const deltoide = corDe('deltoides');

  const segs = SEGMENTOS.map(([a, b, r, nome]) => ({ a, b, r, nome, m: mesh(geo.cil, mats.corpo) }));
  const juntas = Object.entries(RAIO_JUNTA).map(([n, r]) => {
    const ombro = n === 'ombroD' || n === 'ombroE';
    const mat = destaque.has(n) ? mats.foco : ombro && deltoide ? deltoide : mats.junta;
    const m = mesh(geo.esf, mat);
    m.scale.setScalar(ombro && deltoide ? r * 1.25 : r);
    return { n, m };
  });
  // camadas de músculo nos segmentos
  const camadas = [];
  for (const [nome, def] of Object.entries(MUSCULOS)) {
    const mat = corDe(nome);
    if (!mat || !def.segs) continue;
    for (const s of def.segs) camadas.push({ seg: s, def, m: mesh(geo.esf, mat) });
  }
  const pelve = mesh(geo.esf, mats.corpo); pelve.scale.set(0.12, 0.095, 0.16);
  const peito = mesh(geo.esf, mats.corpo); peito.scale.set(0.13, 0.19, 0.2);
  const gluteo = corDe('gluteos') ? mesh(geo.esf, corDe('gluteos')) : null;
  gluteo?.scale.set(0.07, 0.085, 0.14);
  const pFrente = corDe('peitoral') ? mesh(geo.esf, corDe('peitoral')) : null;
  pFrente?.scale.set(0.05, 0.1, 0.17);
  const pTras = corDe('dorsais') ? mesh(geo.esf, corDe('dorsais')) : null;
  pTras?.scale.set(0.055, 0.15, 0.19);
  const cabeca = mesh(geo.esf, mats.corpo); cabeca.scale.set(0.1, 0.12, 0.095);
  const rosto = mesh(geo.esf, mats.rosto); rosto.scale.set(0.02, 0.05, 0.07);
  const pes = [0, 1].map(() => mesh(geo.pe, mats.corpo));
  const maos = [0, 1].map(() => { const m = mesh(geo.esf, mats.corpo); m.scale.set(0.045, 0.055, 0.035); return m; });
  const kb = new T.Group();
  const bola = new T.Mesh(geo.esf, mats.kb); bola.scale.setScalar(0.085); bola.castShadow = true;
  const alca = new T.Mesh(geo.alca, mats.kb); alca.position.y = 0.075; alca.castShadow = true;
  kb.add(bola, alca);
  g.add(kb);

  const tmp = new T.Vector3(), frente = new T.Vector3();
  const porNome = {};
  function atualizar(pose) {
    const J = solve3D(pose);
    for (const s of segs) {
      const a = vec(J[s.a]), b = vec(J[s.b]);
      tmp.subVectors(b, a);
      const len = tmp.length();
      s.m.visible = J.braco || !(BRACO.has(s.a) || BRACO.has(s.b));
      s.m.position.copy(a).addScaledVector(tmp, 0.5);
      tmp.normalize();
      s.m.quaternion.setFromUnitVectors(Y, tmp);
      s.m.scale.set(s.r, len, s.r);
      // "frente" do segmento no plano sagital: perpendicular apontando para +x quando o segmento desce
      frente.set(-tmp.y, tmp.x, 0);
      if (tmp.y > 0) frente.negate();
      porNome[s.nome] = { a, len, dir: tmp.clone(), frente: frente.clone(), r: s.r, vis: s.m.visible };
    }
    for (const c of camadas) {
      const s = porNome[c.seg];
      const d = c.def;
      c.m.visible = s.vis;
      c.m.position.copy(s.a).addScaledVector(s.dir, s.len * (0.5 + (d.desloc || 0))).addScaledVector(s.frente, d.lado * s.r * 0.55);
      c.m.quaternion.setFromUnitVectors(Y, s.dir);
      c.m.scale.set(d.esp, (s.len * d.comp) / 2, Math.max(d.esp, s.r * 0.95));
    }
    for (const j of juntas) { j.m.position.copy(vec(J[j.n])); j.m.visible = J.braco || !BRACO.has(j.n); }
    const incl = -(J.torsoAng * Math.PI) / 180;
    const pv = vec(J.pelve);
    pelve.position.copy(pv); pelve.rotation.set(0, 0, incl);
    if (gluteo) { gluteo.position.copy(pv).add(new T.Vector3(-Math.cos(incl) * 0.075, -Math.sin(incl) * 0.075 - 0.02, 0)); gluteo.rotation.set(0, 0, incl); }
    const l = vec(J.lombar), o = vec(J.peito);
    const dirT = o.clone().sub(l).normalize();
    const centroP = l.clone().lerp(o, 0.55);
    peito.position.copy(centroP);
    peito.quaternion.setFromUnitVectors(Y, dirT);
    const frenteT = new T.Vector3(dirT.y, -dirT.x, 0); // perpendicular para a frente do tronco
    if (pFrente) { pFrente.position.copy(centroP).addScaledVector(frenteT, 0.1).addScaledVector(dirT, 0.05); pFrente.quaternion.copy(peito.quaternion); }
    if (pTras) { pTras.position.copy(centroP).addScaledVector(frenteT, -0.09); pTras.quaternion.copy(peito.quaternion); }
    const hRot = -(J.headAng * Math.PI) / 180;
    cabeca.position.copy(vec(J.cabeca)); cabeca.rotation.set(0, 0, hRot);
    rosto.position.copy(vec(J.cabeca)).add(new T.Vector3(Math.cos(hRot) * 0.09, Math.sin(hRot) * 0.09, 0));
    rosto.rotation.set(0, 0, hRot);
    [['tornozeloD', 0], ['tornozeloE', 1]].forEach(([n, i]) => { const p = vec(J[n]); pes[i].position.set(p.x + 0.06, Math.max(0.028, p.y - 0.035), p.z); });
    [['punhoD', 0], ['punhoE', 1]].forEach(([n, i]) => { maos[i].position.copy(vec(J[n])); maos[i].visible = J.braco; });
    kb.visible = !!J.kb;
    if (J.kb) kb.position.copy(vec(J.kb));
  }
  return { atualizar, grupo: g, juntas, segs, camadas };
}

// Monta a cena (sem renderer): testável no Node.
// opts: foco (grupos de juntas), musculos {prim, sec}, pares (início e fim lado a lado)
export function construir(anim, { foco = [], musculos = { prim: [], sec: [] }, pares = false } = {}) {
  const scene = new T.Scene();
  const geo = {
    cil: new T.CylinderGeometry(1, 1, 1, 20), esf: new T.SphereGeometry(1, 28, 18),
    pe: new T.BoxGeometry(0.22, 0.055, 0.09), alca: new T.TorusGeometry(0.055, 0.012, 10, 28, Math.PI),
  };
  const mats = {
    corpo: new T.MeshStandardMaterial({ color: COR.corpo, roughness: 0.62 }),
    junta: new T.MeshStandardMaterial({ color: COR.junta, roughness: 0.5 }),
    foco: new T.MeshStandardMaterial({ color: COR.foco, roughness: 0.4, emissive: COR.foco, emissiveIntensity: 0.2 }),
    prim: new T.MeshStandardMaterial({ color: COR.prim, roughness: 0.5 }),
    sec: new T.MeshStandardMaterial({ color: COR.sec, roughness: 0.55 }),
    rosto: new T.MeshStandardMaterial({ color: COR.rosto, roughness: 0.6 }),
    kb: new T.MeshStandardMaterial({ color: COR.kb, roughness: 0.35, metalness: 0.6 }),
  };

  scene.add(new T.HemisphereLight(0xffffff, 0x9aa1ab, 1.25));
  const sol = new T.DirectionalLight(0xffffff, 1.6);
  sol.position.set(1.5, 4, 2.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 });
  scene.add(sol);
  const chao = new T.Mesh(new T.PlaneGeometry(10, 10), new T.MeshStandardMaterial({ color: COR.chao, roughness: 0.95 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  scene.add(chao);
  const grade = new T.GridHelper(10, 40, COR.grade, COR.grade);
  grade.position.y = 0.002;
  scene.add(grade);

  const desloc = 0.85;
  const xs0 = pares ? [-desloc, desloc] : [0];
  for (const dx of xs0) {
    for (const p of anim.props || []) {
      if (p.t !== 'rect') continue;
      const parede = p.h > 120;
      const w = p.w / 100, h = p.h / 100, d = parede ? 1.6 : 0.5;
      const caixa = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: parede ? COR.parede : COR.prop, roughness: 0.8 }));
      caixa.position.set((p.x + p.w / 2 - 100) / 100 + dx, (180 - (p.y + p.h / 2)) / 100, 0);
      caixa.castShadow = caixa.receiveShadow = true;
      scene.add(caixa);
    }
  }
  const corpos = xs0.map((dx) => criarCorpo(scene, geo, mats, dx, foco, musculos));

  // quadro de maior diferença em relação à pose inicial = posição final do movimento
  const fimIdx = anim.frames.length > 1 ? 1 : 0;
  function atualizar(t, agora = 0) {
    mats.foco.emissiveIntensity = 0.2 + 0.25 * Math.sin(agora / 260);
    if (pares) { corpos[0].atualizar(anim.frames[0].p); corpos[1].atualizar(anim.frames[fimIdx].p); }
    else corpos[0].atualizar(poseAt(anim, t));
  }

  const xs = [];
  for (let t = 0; t < 4000; t += 400) xs.push(solve3D(poseAt(anim, t)).pelve[0]);
  const centroX = xs.reduce((a, b) => a + b, 0) / xs.length + 0.15;
  atualizar(0);
  return { scene, atualizar, centroX, corpos };
}

const VISTAS = { lado: 0, frente: Math.PI / 2, tres: Math.PI / 4.5 };

// Liga o 3D dentro de um elemento. Devolve null se não houver WebGL.
export function iniciar3D(el, anim, opts = {}) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const cam = new T.PerspectiveCamera(34, 1, 0.05, 40);
  const st = { yaw: VISTAS.tres, pitch: 0.22, vel: 1, t: 0, ultimo: performance.now(), vivo: true, pares: false };
  let c = construir(anim, opts);
  const alvo = new T.Vector3(c.centroX, 0.72, 0);

  const canvas = renderer.domElement;
  canvas.className = 'v3d-canvas';
  el.prepend(canvas);
  const tamanho = () => {
    const w = el.clientWidth || 320, h = Math.round(w * 0.9);
    renderer.setSize(w, h, false);
    canvas.style.width = '100%'; canvas.style.height = 'auto';
    cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  tamanho();
  const ro = globalThis.ResizeObserver ? new ResizeObserver(tamanho) : null;
  ro?.observe(el);

  let arr = null;
  canvas.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!arr) return;
    st.yaw -= (e.clientX - arr.x) * 0.01;
    st.pitch = Math.max(0.02, Math.min(1.1, st.pitch + (e.clientY - arr.y) * 0.006));
    arr = { x: e.clientX, y: e.clientY };
  });
  const solta = () => { arr = null; };
  canvas.addEventListener('pointerup', solta);
  canvas.addEventListener('pointercancel', solta);

  function quadro(agora) {
    if (!st.vivo) return;
    if (!el.isConnected) { parar(); return; }
    const dt = Math.min(100, agora - st.ultimo);
    st.ultimo = agora;
    st.t += dt * st.vel;
    c.atualizar(st.t, agora);
    const dist = st.pares ? 4.6 : 3.3;
    cam.position.set(alvo.x + Math.sin(st.yaw) * Math.cos(st.pitch) * dist, alvo.y + Math.sin(st.pitch) * dist, Math.cos(st.yaw) * Math.cos(st.pitch) * dist);
    cam.lookAt(alvo);
    renderer.render(c.scene, cam);
    requestAnimationFrame(quadro);
  }
  function parar() {
    st.vivo = false;
    ro?.disconnect();
    renderer.dispose();
    renderer.forceContextLoss?.();
  }
  requestAnimationFrame(quadro);
  return {
    vista(n) { if (n in VISTAS) st.yaw = VISTAS[n]; },
    lento(on) { st.vel = on ? 0.5 : 1; },
    pares(on) {
      st.pares = on;
      c = construir(anim, { ...opts, pares: on });
      if (on) st.yaw = VISTAS.lado;
    },
    parar,
  };
}
