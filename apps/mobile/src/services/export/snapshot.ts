import { getTableColumns, sql } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";

import type { MirrorDatabase } from "../../db/client";
import * as schema from "../../db/schema";
import { BackupError } from "./errors";
import { SCHEMA_VERSION } from "./format";

const TABLES = {
  users: schema.users,
  accounts: schema.accounts,
  transactions: schema.transactions,
  categories: schema.categories,
  liabilities: schema.liabilities,
  importBatches: schema.importBatches,
  balanceSnapshots: schema.balanceSnapshots,
  recurringSubscriptions: schema.recurringSubscriptions,
  incomeStreams: schema.incomeStreams,
  expenseProfiles: schema.expenseProfiles,
  fxRates: schema.fxRates
} satisfies Record<string, SQLiteTable>;

type TableName = keyof typeof TABLES;
type Row = Record<string, unknown>;

const TABLE_NAMES = Object.keys(TABLES) as TableName[];

// Losing any of these would hurt. Settings, FX cache and derived PFM rows are left out,
// because a fresh install can already contain them.
const USER_DATA_TABLES: TableName[] = [
  "accounts",
  "transactions",
  "categories",
  "liabilities",
  "importBatches",
  "balanceSnapshots"
];

// SQLite caps bound parameters per statement; the widest table has 26 columns.
const INSERT_CHUNK_ROWS = 200;

export type Snapshot = {
  schemaVersion: number;
  exportedAt: number;
  tables: Record<TableName, Row[]>;
};

// The expo-sqlite Drizzle driver runs transactions synchronously: an async callback would
// commit before its awaited queries ran. Keep every query below on .all()/.run().

export function buildSnapshot(db: MirrorDatabase, now: number): Snapshot {
  return db.transaction((tx) => ({
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now,
    tables: Object.fromEntries(
      TABLE_NAMES.map((name) => [name, tx.select().from(TABLES[name] as SQLiteTable).all()])
    ) as Snapshot["tables"]
  }));
}

export function hasUserData(db: Pick<MirrorDatabase, "select">): boolean {
  return USER_DATA_TABLES.some((name) => {
    const row = db
      .select({ count: sql<number>`count(*)` })
      .from(TABLES[name] as SQLiteTable)
      .get();
    return (row?.count ?? 0) > 0;
  });
}

export function applySnapshot(
  db: MirrorDatabase,
  snapshot: Snapshot,
  { now, allowOverwrite }: { now: number; allowOverwrite: boolean }
): void {
  db.transaction((tx) => {
    if (!allowOverwrite && hasUserData(tx)) {
      throw new BackupError("not_empty", "This device already has data. Confirm that you want to replace it.");
    }
    for (const name of TABLE_NAMES) {
      const table: SQLiteTable = TABLES[name];
      const rows = snapshot.tables[name].map((row) => toInsertRow(table, row, now));
      tx.delete(table).run();
      for (let start = 0; start < rows.length; start += INSERT_CHUNK_ROWS) {
        tx.insert(table).values(rows.slice(start, start + INSERT_CHUNK_ROWS)).run();
      }
    }
  });
}

export function deleteAllRows(db: MirrorDatabase): void {
  // Overwrite deleted content instead of leaving it readable in the file's free pages.
  db.run(sql`PRAGMA secure_delete = ON`);
  db.transaction((tx) => {
    for (const name of TABLE_NAMES) {
      tx.delete(TABLES[name] as SQLiteTable).run();
    }
  });
}

export function parseSnapshot(json: string): Snapshot {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw invalidContentsError();
  }
  if (!isRecord(value) || typeof value.exportedAt !== "number" || !isRecord(value.tables)) {
    throw invalidContentsError();
  }
  if (value.schemaVersion !== SCHEMA_VERSION) {
    throw invalidContentsError();
  }
  for (const name of TABLE_NAMES) {
    const rows = value.tables[name];
    if (!Array.isArray(rows) || !rows.every(isRecord)) {
      throw invalidContentsError();
    }
  }
  return value as Snapshot;
}

function toInsertRow(table: SQLiteTable, row: Row, now: number): Row {
  const columns = Object.keys(getTableColumns(table));
  // Unknown fields are dropped so additive schema changes stay readable.
  const known = Object.fromEntries(
    columns.filter((column) => column in row).map((column) => [column, row[column]])
  );
  return columns.includes("mirroredAt") ? { ...known, mirroredAt: now } : known;
}

function isRecord(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidContentsError() {
  return new BackupError("invalid_contents", "The backup opened, but its contents are not valid.");
}
