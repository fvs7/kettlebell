// Câmera, gravação e compartilhamento. Tudo no aparelho; nada é enviado sem você escolher para onde.

export const podeGravar = () => !!(navigator.mediaDevices?.getUserMedia && globalThis.MediaRecorder);

export function mimeSuportado() {
  const op = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return op.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
}

export async function abrirCamera(videoEl, frente = false) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: frente ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    audio: false,
  });
  videoEl.srcObject = stream;
  await videoEl.play().catch(() => {});
  return stream;
}

export function fecharCamera(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}

// Grava até "max" segundos. Devolve { parar(): Promise<{blob, mime, duracao}> }.
export function gravar(stream, { max = 90, aoTick, aoFimAuto } = {}) {
  const mime = mimeSuportado();
  const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 2_500_000 });
  const partes = [];
  const t0 = Date.now();
  rec.ondataavailable = (e) => { if (e.data?.size) partes.push(e.data); };
  const fim = new Promise((res) => {
    rec.onstop = () => res({ blob: new Blob(partes, { type: rec.mimeType || mime || 'video/webm' }), mime: rec.mimeType || mime || 'video/webm', duracao: (Date.now() - t0) / 1000 });
  });
  rec.start(1000);
  const tick = setInterval(() => {
    const s = (Date.now() - t0) / 1000;
    aoTick?.(s);
    if (s >= max) { clearInterval(tick); if (rec.state !== 'inactive') rec.stop(); aoFimAuto?.(); }
  }, 250);
  return {
    parar() { clearInterval(tick); if (rec.state !== 'inactive') rec.stop(); return fim; },
    fim,
  };
}

export function extensao(mime) {
  return /mp4/.test(mime) ? 'mp4' : 'webm';
}

export function baixar(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// Abre a folha de compartilhamento do Android (WhatsApp, e-mail...). Você escolhe o destino.
export async function compartilhar(blob, nome, titulo) {
  const arquivo = new File([blob], nome, { type: blob.type || 'video/mp4' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: titulo });
      return 'compartilhado';
    } catch (e) {
      return e?.name === 'AbortError' ? 'cancelado' : 'erro';
    }
  }
  baixar(blob, nome);
  return 'baixado';
}
