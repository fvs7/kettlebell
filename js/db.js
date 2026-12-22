// IndexedDB mínimo. Tudo fica no aparelho.
import { STORES } from './rules.js';

const NOME = 'kettlebell';
const VERSAO = 1;
let dbp = null;

export function abrir(idb = globalThis.indexedDB) {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = idb.open(NOME, VERSAO);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('profile')) db.createObjectStore('profile', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('exerciseState')) db.createObjectStore('exerciseState', { keyPath: 'exerciseId' });
      if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' }).createIndex('inicio', 'inicio');
      if (!db.objectStoreNames.contains('sets')) {
        const s = db.createObjectStore('sets', { keyPath: 'id' });
        s.createIndex('sessionId', 'sessionId');
        s.createIndex('exerciseId', 'exerciseId');
      }
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function prom(req) {
  return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
}

async function tx(stores, modo, fn) {
  const db = await abrir();
  const t = db.transaction(stores, modo);
  const r = await fn(t);
  await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  return r;
}

export const get = (store, key) => tx([store], 'readonly', (t) => prom(t.objectStore(store).get(key)));
export const put = (store, val) => tx([store], 'readwrite', (t) => prom(t.objectStore(store).put(val)));
export const del = (store, key) => tx([store], 'readwrite', (t) => prom(t.objectStore(store).delete(key)));
export const all = (store) => tx([store], 'readonly', (t) => prom(t.objectStore(store).getAll()));
export const porIndice = (store, indice, valor) => tx([store], 'readonly', (t) => prom(t.objectStore(store).index(indice).getAll(valor)));

export function putMuitos(store, vals) {
  return tx([store], 'readwrite', (t) => { const os = t.objectStore(store); vals.forEach((v) => os.put(v)); });
}

export async function getMeta(key, padrao = null) {
  const r = await get('meta', key);
  return r ? r.value : padrao;
}
export const setMeta = (key, value) => put('meta', { key, value });
export const delMeta = (key) => del('meta', key);

export async function exportar() {
  const out = { app: 'kettlebell', schemaVersion: 1, exportadoEm: new Date().toISOString() };
  for (const s of STORES) out[s] = await all(s);
  return out;
}

// modo: 'substituir' apaga tudo antes; 'mesclar' grava por cima pelo id (sem duplicar)
export async function importar(dados, modo) {
  await tx(STORES, 'readwrite', (t) => {
    for (const s of STORES) {
      const os = t.objectStore(s);
      if (modo === 'substituir') os.clear();
      for (const r of dados[s]) {
        if (s === 'meta' && r.key === 'sessaoAtiva') continue;
        os.put(r);
      }
    }
  });
}

export function apagarTudo() {
  return tx(STORES, 'readwrite', (t) => { for (const s of STORES) t.objectStore(s).clear(); });
}
