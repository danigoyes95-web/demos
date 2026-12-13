/** Interfaz mínima síncrona. expo-sqlite y better-sqlite3 (pruebas) la cumplen vía envoltorios. */
export interface Db {
  exec(sql: string): void;
  run(sql: string, params?: unknown[]): { changes: number; lastId: number };
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[];
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): T | undefined;
  tx<T>(fn: () => T): T;
}
