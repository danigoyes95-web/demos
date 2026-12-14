import Database from 'better-sqlite3';
import type { Db } from '../src/db/adapter';
import { migrate } from '../src/db/migrate';

export function testDb(): Db {
  const raw = new Database(':memory:');
  raw.pragma('foreign_keys = ON');
  const db: Db = {
    exec: (s) => { raw.exec(s); },
    run: (s, p = []) => { const r = raw.prepare(s).run(...(p as never[])); return { changes: r.changes, lastId: Number(r.lastInsertRowid) }; },
    all: (s, p = []) => raw.prepare(s).all(...(p as never[])) as never,
    get: (s, p = []) => raw.prepare(s).get(...(p as never[])) as never,
    tx: (fn) => raw.transaction(fn)() as never,
  };
  migrate(db);
  return db;
}
