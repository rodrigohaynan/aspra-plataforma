// Modo offline (etapa 1: consultar sem internet).
// Cada leitura que dá certo guarda uma cópia no aparelho (IndexedDB), separada por usuário.
// Sem internet, as telas mostram essa cópia. O banco (Supabase) continua sendo a fonte oficial;
// gravar exige internet. Tudo é apagado ao sair da conta.
import { useEffect, useState } from 'react';

const DB = 'aspra-offline';
const ST = 'tabelas';
const CONTA = 'aspra-offline-conta';
let dono = 'publico';

export function definirDono(id: string | null | undefined) {
  dono = id || 'publico';
}

let banco: Promise<IDBDatabase> | null = null;
function abrir(): Promise<IDBDatabase> {
  banco ??= new Promise((ok, falha) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falha(r.error);
  });
  banco.catch(() => (banco = null));
  return banco;
}
async function op<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir();
  return new Promise((ok, falha) => {
    const r = fn(db.transaction(ST, modo).objectStore(ST));
    r.onsuccess = () => ok(r.result as T);
    r.onerror = () => falha(r.error);
  });
}

type Copia = { em: number; rows: unknown[] };
export function guardarCopia(t: string, rows: unknown[]) {
  if (typeof indexedDB === 'undefined') return;
  op('readwrite', (s) => s.put({ em: Date.now(), rows } satisfies Copia, `${dono}:${t}`)).catch(() => undefined);
}
export async function lerCopia<T>(t: string): Promise<{ em: number; rows: T[] } | null> {
  if (typeof indexedDB === 'undefined') return null;
  const c = await op<Copia | undefined>('readonly', (s) => s.get(`${dono}:${t}`)).catch(() => undefined);
  return c ? { em: c.em, rows: c.rows as T[] } : null;
}

/** Conta logada (resultado de minha_conta), para abrir o app sem internet. */
export function guardarConta(conta: unknown) {
  try { localStorage.setItem(CONTA, JSON.stringify(conta)); } catch { /* sem espaço: segue sem cópia */ }
}
export function lerConta<T>(): T | null {
  try { const r = localStorage.getItem(CONTA); return r ? (JSON.parse(r) as T) : null; } catch { return null; }
}

/** Ao sair: apaga a conta e todas as cópias deste aparelho. */
export async function limparOffline() {
  localStorage.removeItem(CONTA);
  usandoCopia.clear();
  avisar();
  if (typeof indexedDB !== 'undefined') await op('readwrite', (s) => s.clear()).catch(() => undefined);
}

/** Erro de rede (sem internet, servidor fora do ar), e não erro de permissão ou de dados. */
export function semRede(e: unknown) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const m = String((e as { message?: string })?.message ?? e ?? '');
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timed? ?out|retryable/i.test(m);
}
export const MSG_SEM_INTERNET = 'Sem internet. Você pode consultar os dados salvos, mas para salvar alterações é preciso estar conectado.';

// ---------- aviso na tela ----------
const usandoCopia = new Map<string, number>();
const subs = new Set<() => void>();
const avisar = () => subs.forEach((f) => f());
export function marcarCopia(t: string, em: number | null) {
  if (em === null ? !usandoCopia.delete(t) : usandoCopia.get(t) === em) return;
  if (em !== null) usandoCopia.set(t, em);
  avisar();
}

export function useOffline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [, setV] = useState(0);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    const f = () => setV((v) => v + 1);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    subs.add(f);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      subs.delete(f);
    };
  }, []);
  const datas = [...usandoCopia.values()];
  return { online, copiaEm: datas.length ? Math.min(...datas) : null };
}
