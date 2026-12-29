import { getTableColumns } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";

import * as schema from "../../db/schema";
import { createNodeSqliteDatabase } from "../../testing/nodeSqliteDatabase";
import { backupFileName } from "./backupFiles";
import { exportEncryptedBackup, hasUserData, restoreEncryptedBackup } from "./index";
import { applySnapshot, buildSnapshot, parseSnapshot } from "./snapshot";

jest.mock("react-native-libsodium", () => require("libsodium-wrappers-sumo"));
// Only its React hook is imported by the Drizzle driver; queries run on Node's SQLite.
jest.mock("expo-sqlite", () => ({}));

const NOW = 1747353600000;
const LATER = NOW + 60_000;
const passphrase = "purple otter climbs quietly";
const allTables: SQLiteTable[] = [...schema.ALL_MIRRORED_TABLES, schema.fxRates];

// Fills every column of every table from the schema itself, so new columns are covered.
function sampleRow(table: SQLiteTable, index: number) {
  return Object.fromEntries(
    Object.entries(getTableColumns(table)).map(([name, column]) => {
      if (name === "mirroredAt") return [name, 1];
      if (!column.notNull && index % 2 === 1) return [name, null];
      if (column.dataType === "boolean") return [name, index % 2 === 0];
      if (column.dataType === "number") {
        return [name, column.getSQLType() === "real" ? -1234.56 - index : NOW + index];
      }
      return [name, `${name}-${index} Árvíztűrő 🏦 "'`];
    })
  );
}

function seededDatabase(rowsPerTable = 3) {
  const db = createNodeSqliteDatabase();
  for (const table of allTables) {
    for (let index = 0; index < rowsPerTable; index += 1) {
      db.insert(table).values(sampleRow(table, index)).run();
    }
  }
  return db;
}

function contents(db: ReturnType<typeof createNodeSqliteDatabase>) {
  const { tables } = buildSnapshot(db, 0);
  return Object.fromEntries(
    Object.entries(tables).map(([name, rows]) => [
      name,
      rows.map(({ mirroredAt: _ignored, ...row }) => row)
    ])
  );
}

describe("encrypted backup", () => {
  it("covers every table in the schema", () => {
    expect(Object.keys(buildSnapshot(createNodeSqliteDatabase(), NOW).tables)).toHaveLength(
      allTables.length
    );
  });

  it("restores every table onto an empty database", async () => {
    const source = seededDatabase();
    const fileBytes = await exportEncryptedBackup({ db: source, passphrase, now: NOW });
    const target = createNodeSqliteDatabase();
    const result = await restoreEncryptedBackup({ db: target, passphrase, fileBytes, now: LATER });

    expect(result).toEqual({ createdAt: NOW });
    expect(contents(target)).toEqual(contents(source));
    expect(contents(target).transactions).toHaveLength(3);
    expect(target.select().from(schema.accounts).all()[0].mirroredAt).toBe(LATER);
  });

  it("does not leak row data into the file", async () => {
    const fileBytes = await exportEncryptedBackup({ db: seededDatabase(), passphrase, now: NOW });
    const text = Buffer.from(fileBytes).toString("latin1");
    expect(text).toContain("argon2id");
    expect(text).not.toContain("merchant");
    expect(text).not.toContain(passphrase);
  });

  it("changes nothing when the passphrase is wrong", async () => {
    const fileBytes = await exportEncryptedBackup({ db: seededDatabase(), passphrase, now: NOW });
    const target = seededDatabase(1);
    const before = contents(target);
    await expect(
      restoreEncryptedBackup({
        db: target,
        passphrase: "not the passphrase",
        fileBytes,
        now: LATER,
        allowOverwrite: true
      })
    ).rejects.toMatchObject({ code: "cannot_open" });
    expect(contents(target)).toEqual(before);
  });

  it("replaces existing data only when allowed", async () => {
    const source = seededDatabase(2);
    const fileBytes = await exportEncryptedBackup({ db: source, passphrase, now: NOW });
    const target = seededDatabase(5);
    const before = contents(target);
    const restore = (allowOverwrite: boolean) =>
      restoreEncryptedBackup({ db: target, passphrase, fileBytes, now: LATER, allowOverwrite });

    await expect(restore(false)).rejects.toMatchObject({ code: "not_empty" });
    expect(contents(target)).toEqual(before);
    await restore(true);
    expect(contents(target)).toEqual(contents(source));
  });

  it("rolls the wipe back when an insert fails", () => {
    const target = seededDatabase();
    const before = contents(target);
    const snapshot = buildSnapshot(seededDatabase(1), NOW);
    snapshot.tables.fxRates = [{ baseCurrency: "EUR" }]; // last table, missing NOT NULL columns

    expect(() => applySnapshot(target, snapshot, { now: LATER, allowOverwrite: true })).toThrow();
    expect(contents(target)).toEqual(before);
  });

  it("handles a ledger larger than one insert batch", () => {
    const snapshot = buildSnapshot(createNodeSqliteDatabase(), NOW);
    snapshot.tables.transactions = Array.from({ length: 1001 }, (_, index) =>
      sampleRow(schema.transactions, index)
    );
    const target = createNodeSqliteDatabase();
    applySnapshot(target, snapshot, { now: LATER, allowOverwrite: false });
    expect(target.select().from(schema.transactions).all()).toHaveLength(1001);
  });

  it("refuses a short passphrase", async () => {
    await expect(
      exportEncryptedBackup({ db: seededDatabase(), passphrase: "short", now: NOW })
    ).rejects.toMatchObject({ code: "weak_passphrase" });
  });

  it("treats settings and FX cache alone as an empty device", () => {
    const db = createNodeSqliteDatabase();
    db.insert(schema.users).values(sampleRow(schema.users, 0) as never).run();
    db.insert(schema.fxRates).values(sampleRow(schema.fxRates, 0) as never).run();
    expect(hasUserData(db)).toBe(false);
    db.insert(schema.accounts).values(sampleRow(schema.accounts, 0) as never).run();
    expect(hasUserData(db)).toBe(true);
  });

  it("rejects malformed contents", () => {
    for (const json of ["", "null", "{}", '{"schemaVersion":1,"exportedAt":1,"tables":{}}']) {
      expect(() => parseSnapshot(json)).toThrow("not valid");
    }
  });

  it("names files by local date and time", () => {
    expect(backupFileName(new Date(2026, 0, 5, 9, 7))).toBe("sfm-backup-2026-01-05-0907.sfmbak");
  });
});
