import { drizzle } from "drizzle-orm/expo-sqlite";

import { BOOTSTRAP_DDL } from "../db/bootstrap";
import type { MirrorDatabase } from "../db/client";
import * as schema from "../db/schema";

type NodeStatement = {
  all: (...params: unknown[]) => unknown[];
  columns: () => unknown[];
  run: (...params: unknown[]) => { changes: number; lastInsertRowid: number };
  setReturnArrays: (enabled: boolean) => void;
};
type NodeDatabase = { exec: (sql: string) => void; prepare: (sql: string) => NodeStatement };

// Test-only: the app's real Drizzle expo-sqlite driver on top of Node's built-in SQLite,
// so transactions, constraints and column mapping behave as they do on a phone.
export function createNodeSqliteDatabase(): MirrorDatabase {
  // Jest 29 cannot resolve the "node:sqlite" specifier, so ask Node directly.
  const { DatabaseSync } = (
    process as unknown as {
      getBuiltinModule: (id: string) => { DatabaseSync: new (path: string) => NodeDatabase };
    }
  ).getBuiltinModule("node:sqlite");
  const database = new DatabaseSync(":memory:");
  database.exec(BOOTSTRAP_DDL);

  const execute = (sql: string, params: unknown[], asArrays: boolean) => {
    const statement = database.prepare(sql);
    if (statement.columns().length === 0) {
      const { changes, lastInsertRowid } = statement.run(...params);
      return { changes, lastInsertRowId: lastInsertRowid, getAllSync: () => [], getFirstSync: () => null };
    }
    statement.setReturnArrays(asArrays);
    const rows = statement.all(...params);
    return { changes: 0, lastInsertRowId: 0, getAllSync: () => rows, getFirstSync: () => rows[0] ?? null };
  };

  const client = {
    prepareSync: (sql: string) => ({
      executeSync: (params: unknown[]) => execute(sql, params, false),
      executeForRawResultSync: (params: unknown[]) => execute(sql, params, true)
    })
  };
  return drizzle(client as never, { schema });
}
