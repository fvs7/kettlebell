// Gera tv/figs.js: quadros SVG prontos das animações, para o Modo TV rodar sem módulos (navegador de TV).
// Uso: node tools/gerar-tv-figs.mjs
import { writeFileSync } from 'node:fs';
import { figureSvg, poseAt, propSvg } from '../js/anim.js';
import { ANIMS } from '../js/data/anims.js';
import { ANIMS_PROGRAMA } from '../js/data/anims-programa.js';

const QUADROS = 14;
const todas = { ...ANIMS, ...ANIMS_PROGRAMA };
const out = {};
for (const [k, a] of Object.entries(todas)) {
  const total = a.frames.reduce((s, f) => s + f.ms + (f.hold || 0), 0);
  const quadros = [];
  for (let i = 0; i < QUADROS; i++) quadros.push(figureSvg(poseAt(a, (i * total) / QUADROS)));
  out[k] = { vb: a.vb || '0 0 200 200', ms: Math.round(total / QUADROS), props: (a.props || []).map(propSvg).join(''), q: quadros };
}
writeFileSync(new URL('../tv/figs.js', import.meta.url), '/* gerado por tools/gerar-tv-figs.mjs — não editar à mão */\nvar TV_FIGS = ' + JSON.stringify(out) + ';\n');
console.log(Object.keys(out).length, 'animações');
