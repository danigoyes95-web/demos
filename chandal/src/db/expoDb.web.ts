import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
import type { Database } from 'sql.js';
import type { Db } from './adapter';
import { migrate } from './migrate';

/**
 * Web/PWA: SQLite (sql.js, WASM) en memoria + copia persistente en IndexedDB.
 * Se guarda 250 ms después de cada escritura y siempre al ocultar/cerrar la página.
 */
const IDB = 'chandal', STORE = 'db', KEY = 'sqlite';
let db: Db | null = null;
let self: Db;
let raw: Database;
let timer: ReturnType<typeof setTimeout> | null = null;
let depth = 0;

const idb = (): Promise<IDBDatabase> => new Promise((res, rej) => {
  const r = indexedDB.open(IDB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
async function load(): Promise<Uint8Array | undefined> {
  const d = await idb();
  return new Promise((res, rej) => { const q = d.transaction(STORE).objectStore(STORE).get(KEY); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function save(): Promise<void> {
  const bytes = raw.export();
  const d = await idb();
  await new Promise<void>((res, rej) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(bytes, KEY); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
}
export function flushNow(): void { if (timer) { clearTimeout(timer); timer = null; } if (raw) void save(); }
function touch(): void { if (depth === 0 && !timer) timer = setTimeout(() => { timer = null; void save(); }, 250); }

export async function initDb(): Promise<void> {
  if (db) return;
  const SQL = await initSqlJs({ locateFile: () => '/sql-wasm-browser.wasm' });
  const saved = await load();
  raw = saved ? new SQL.Database(saved) : new SQL.Database();
  raw.run('PRAGMA foreign_keys = ON;');
  self = db = {
    exec: (sql) => { raw.run(sql); touch(); },
    run: (sql, p = []) => {
      raw.run(sql, p as never[]);
      const changes = raw.getRowsModified();
      const lastId = Number(raw.exec('SELECT last_insert_rowid()')[0]?.values[0][0] ?? 0);
      touch(); return { changes, lastId };
    },
    all: <T>(sql: string, p: unknown[] = []): T[] => {
      const st = raw.prepare(sql); const out: T[] = [];
      try { st.bind(p as never[]); while (st.step()) out.push(st.getAsObject() as T); } finally { st.free(); }
      return out;
    },
    get: <T>(sql: string, p: unknown[] = []) => self.all<T>(sql, p)[0],
    tx: (fn) => {
      if (depth > 0) return fn();
      depth++; raw.run('BEGIN');
      try { const r = fn(); raw.run('COMMIT'); return r; }
      catch (e) { raw.run('ROLLBACK'); throw e; }
      finally { depth--; touch(); }
    },
  };
  migrate(db);
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
    void navigator.storage?.persist?.(); // pide que el navegador no borre los datos
  }
}
export function getDb(): Db { if (!db) throw new Error('initDb() primero'); return db; }
