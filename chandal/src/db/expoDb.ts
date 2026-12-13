import * as SQLite from 'expo-sqlite';
import type { Db } from './adapter';
import { migrate } from './migrate';

let instance: Db | null = null;

/** Misma base para app, widget Android (JS headless) y respaldo. WAL = lecturas del widget sin bloquear. */
export function getDb(): Db {
  if (instance) return instance;
  const raw = SQLite.openDatabaseSync('chandal.db');
  raw.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;');
  const db: Db = {
    exec: (sql) => raw.execSync(sql),
    run: (sql, p = []) => {
      const r = raw.runSync(sql, p as SQLite.SQLiteBindValue[]);
      return { changes: r.changes, lastId: r.lastInsertRowId };
    },
    all: (sql, p = []) => raw.getAllSync(sql, p as SQLite.SQLiteBindValue[]) as never,
    get: (sql, p = []) => (raw.getFirstSync(sql, p as SQLite.SQLiteBindValue[]) ?? undefined) as never,
    tx: (fn) => {
      let out: unknown;
      raw.withTransactionSync(() => { out = fn(); });
      return out as never;
    },
  };
  migrate(db);
  instance = db;
  return db;
}

/** En nativo la base abre de forma síncrona; existe para igualar la API web. */
export async function initDb(): Promise<void> { getDb(); }
