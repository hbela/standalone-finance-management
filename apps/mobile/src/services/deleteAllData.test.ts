import * as SecureStore from "expo-secure-store";

import { ensureMirrorDatabaseReady, type MirrorDatabase } from "../db/client";
import * as schema from "../db/schema";
import { refreshTinkBridgeTokens, saveTinkBridgeTokens, tinkBridgeConfig } from "../integrations/tinkBridge";
import { createNodeSqliteDatabase } from "../testing/nodeSqliteDatabase";
import { deleteAllData } from "./deleteAllData";
import { deleteCachedBackups } from "./export/backupFiles";

const mockStorage = new Map<string, string>();

jest.mock("expo-sqlite", () => ({}));
jest.mock("expo-crypto", () => {
  const { createHash, randomBytes } = require("crypto");
  return {
    CryptoDigestAlgorithm: { SHA256: "SHA-256" },
    digest: async (_algorithm: string, data: Uint8Array) =>
      new Uint8Array(createHash("sha256").update(data).digest()).buffer,
    getRandomBytesAsync: async (length: number) => new Uint8Array(randomBytes(length))
  };
});
jest.mock("expo-secure-store", () => ({
  deleteItemAsync: jest.fn(async (key: string) => void mockStorage.delete(key)),
  getItemAsync: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => void mockStorage.set(key, value))
}));
jest.mock("../db/client", () => ({ ensureMirrorDatabaseReady: jest.fn() }));
jest.mock("./export/backupFiles", () => ({ deleteCachedBackups: jest.fn() }));

const config = {
  ...tinkBridgeConfig,
  bridgeUrl: "https://bridge.example.com",
  clientId: "client",
  redirectUri: "https://bridge.example.com/callback"
};
const tokens = { accessToken: "access", refreshToken: "refresh", expiresIn: 3600, receivedAt: 1 };
const category = { id: "c", userId: "u", name: "Pets", createdAt: 1, updatedAt: 1 };
const fxRate = { baseCurrency: "EUR", ratesJson: "{}", source: "x", fetchedAt: 1, updatedAt: 1 };

let db: MirrorDatabase;

beforeEach(() => {
  jest.clearAllMocks();
  mockStorage.clear();
  db = createNodeSqliteDatabase();
  db.insert(schema.categories).values(category).run();
  db.insert(schema.fxRates).values(fxRate).run();
  (ensureMirrorDatabaseReady as jest.Mock).mockResolvedValue(db);
});

const respondWith = (beforeResponse: () => Promise<void>) => {
  global.fetch = jest.fn(async () => {
    await beforeResponse();
    return { ok: true, json: async () => ({ access_token: "new" }) };
  }) as never;
};

describe("deleteAllData", () => {
  it("erases the database, bank tokens, signing key and cached backups", async () => {
    await saveTinkBridgeTokens(tokens);
    respondWith(async () => undefined);
    await refreshTinkBridgeTokens(config); // creates the signing key
    expect(mockStorage.size).toBe(2);

    await deleteAllData();

    for (const table of [...schema.ALL_MIRRORED_TABLES, schema.fxRates]) {
      expect(db.select().from(table).all()).toEqual([]);
    }
    expect(mockStorage.size).toBe(0);
    expect(deleteCachedBackups).toHaveBeenCalled();
  });

  it("is not undone by a token refresh that was already running", async () => {
    await saveTinkBridgeTokens(tokens);
    respondWith(deleteAllData);
    await expect(refreshTinkBridgeTokens(config)).rejects.toThrow("disconnected");
    expect(mockStorage.size).toBe(0);
  });

  it("still succeeds when cached backups cannot be cleared", async () => {
    (deleteCachedBackups as jest.Mock).mockImplementationOnce(() => {
      throw new Error("unavailable");
    });
    await expect(deleteAllData()).resolves.toBeUndefined();
    expect(db.select().from(schema.categories).all()).toEqual([]);
  });

  it("keeps the database when the bank tokens cannot be removed", async () => {
    (SecureStore.deleteItemAsync as jest.Mock).mockRejectedValueOnce(new Error("locked"));
    await expect(deleteAllData()).rejects.toThrow("locked");
    expect(db.select().from(schema.categories).all()).toHaveLength(1);
  });
});
