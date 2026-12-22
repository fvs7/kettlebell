// Som, vibração, tela ligada e cronômetro.
let ctx = null;
let wakeLock = null;
let querTelaLigada = false;
export const prefs = { som: true, vibrar: true };

export function liberarAudio() {
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* sem áudio */ }
}

export function bip(vezes = 1, freq = 880, dur = 0.16) {
  if (!prefs.som || !ctx) return;
  const t0 = ctx.currentTime;
  for (let i = 0; i < vezes; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    const ini = t0 + i * (dur + 0.12);
    g.gain.setValueAtTime(0.0001, ini);
    g.gain.exponentialRampToValueAtTime(0.5, ini + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ini + dur);
    o.connect(g).connect(ctx.destination);
    o.start(ini); o.stop(ini + dur + 0.02);
  }
}

export function vibrar(padrao) {
  if (prefs.vibrar && navigator.vibrate) navigator.vibrate(padrao);
}

export const avisoCurto = () => { bip(1, 660); vibrar(120); };
export const avisoFim = () => { bip(3, 990); vibrar([300, 120, 300, 120, 300]); };

async function pedirWakeLock() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener?.('release', () => { wakeLock = null; });
    }
  } catch { /* bateria baixa ou não suportado */ }
}

export function telaLigada(ligar) {
  querTelaLigada = ligar;
  if (ligar) pedirWakeLock();
  else if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (querTelaLigada && document.visibilityState === 'visible' && !wakeLock) pedirWakeLock();
  });
}

export const suportaWakeLock = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

// Contagem regressiva baseada no horário de término (não acumula atraso).
export class Contagem {
  constructor(segundos, { aoMudar, aoAvisar, aoFim, aviso = 10 } = {}) {
    this.fimEm = Date.now() + segundos * 1000;
    Object.assign(this, { aoMudar, aoAvisar, aoFim, aviso, avisou: false, id: null });
  }
  restante() { return Math.max(0, (this.fimEm - Date.now()) / 1000); }
  iniciar() {
    this.parar();
    const passo = () => {
      const r = this.restante();
      this.aoMudar?.(r);
      if (!this.avisou && r <= this.aviso && r > 0) { this.avisou = true; this.aoAvisar?.(); }
      if (r <= 0) { this.parar(); this.aoFim?.(); }
    };
    passo();
    this.id = setInterval(passo, 250);
    return this;
  }
  somar(s) { this.fimEm += s * 1000; if (this.restante() > this.aviso) this.avisou = false; }
  parar() { if (this.id) clearInterval(this.id); this.id = null; }
}
