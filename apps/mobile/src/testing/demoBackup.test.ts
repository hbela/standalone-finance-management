import { defaultCategoryNames } from "../data/categories";
import * as schema from "../db/schema";
import { exportEncryptedBackup, restoreEncryptedBackup } from "../services/export";
import { fillWithDemoData } from "./demoData";
import { createNodeSqliteDatabase } from "./nodeSqliteDatabase";

jest.mock("react-native-libsodium", () => require("libsodium-wrappers-sumo"));
jest.mock("expo-sqlite", () => ({}));
jest.mock("../db/webFallbackStore", () => ({
  isWebFallbackStorageEnabled: () => false,
  webFallbackStore: {}
}));

// Protects made-up data only, so it does not need to be secret.
const DEMO_PASSPHRASE = "demo data for screenshots";

// To write a backup file for the store screenshots, dated today:
//   DEMO_BACKUP_OUT=C:/path/sfm-demo.sfmbak npx jest src/testing/demoBackup
const outputPath = process.env.DEMO_BACKUP_OUT;

it("restores a demo backup that fills every screen", async () => {
  const now = outputPath ? Date.now() : Date.UTC(2027, 0, 15, 12);
  const source = createNodeSqliteDatabase();
  await fillWithDemoData(source, now);
  const fileBytes = await exportEncryptedBackup({ db: source, passphrase: DEMO_PASSPHRASE, now });

  const db = createNodeSqliteDatabase();
  await restoreEncryptedBackup({ db, passphrase: DEMO_PASSPHRASE, fileBytes, now });

  expect(db.select().from(schema.accounts).all()).toHaveLength(3);
  expect(db.select().from(schema.liabilities).all()).toHaveLength(2);
  expect(db.select().from(schema.incomeStreams).all().map((row) => row.employerName)).toEqual(["Design studio"]);
  expect(
    db.select().from(schema.recurringSubscriptions).all().map((row) => row.merchant).sort()
  ).toEqual(["Apartment rent", "Car loan", "Gym membership", "Home internet", "Mobile plan", "Music streaming"]);
  const categories = db.select().from(schema.transactions).all().map((row) => row.categoryId);
  expect(categories.filter((name) => !defaultCategoryNames.includes(name as never))).toEqual([]);
  expect(db.select().from(schema.expenseProfiles).all().length).toBeGreaterThan(4);

  if (outputPath) {
    (require("fs") as typeof import("fs")).writeFileSync(outputPath, fileBytes);
  }
});
