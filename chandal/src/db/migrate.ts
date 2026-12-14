import type { Db } from './adapter';
import { MIGRATIONS } from './schema';

export function migrate(db: Db): void {
  db.exec('PRAGMA foreign_keys = ON;');
  const v = (db.get<{ user_version: number }>('PRAGMA user_version') ?? { user_version: 0 }).user_version;
  for (let i = v; i < MIGRATIONS.length; i++) {
    db.tx(() => {
      db.exec(MIGRATIONS[i]);
      db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
}
