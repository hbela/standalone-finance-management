import type { MirrorDatabase } from "../db/client";
import type { AccountRow, TransactionRow } from "../db/mappers";
import * as schema from "../db/schema";
import { runSQLitePFMDetection } from "../services/sqlitePfm";

// Made-up data for store screenshots. Names stay generic: no banks, brands or people.

const USER_ID = "device-local-user";
const HUF_PER_EUR = 393.7;
const MONTHS_OF_HISTORY = 6;

type Entry = {
  day: number;
  merchant: string;
  category: string;
  amounts: number[]; // one per month, oldest first; the last value repeats
  type?: string;
  account?: "everyday" | "forint";
};

const MONTHLY_ENTRIES: Entry[] = [
  { day: 1, merchant: "Design studio", category: "Salary", amounts: [2650], type: "income" },
  { day: 1, merchant: "Apartment rent", category: "Housing", amounts: [-780] },
  { day: 2, merchant: "Car loan", category: "Loan payment", amounts: [-210], type: "loan_payment" },
  { day: 3, merchant: "Home internet", category: "Utilities", amounts: [-29.9] },
  { day: 5, merchant: "Gym membership", category: "Healthcare", amounts: [-34] },
  { day: 7, merchant: "Electricity", category: "Utilities", amounts: [-71.4, -58.2, -49.6, -64.8, -83.5, -97.1] },
  { day: 8, merchant: "Music streaming", category: "Subscriptions", amounts: [-10.99] },
  { day: 12, merchant: "Mobile plan", category: "Utilities", amounts: [-18.5] },
  { day: 2, merchant: "Corner grocery", category: "Food", amounts: [-64.3, -41.15, -87.6, -52.4, -33.8, -71.25] },
  { day: 11, merchant: "Farmers market", category: "Food", amounts: [-28.4, -45.9, -19.75, -36.2, -60.1, -24.6] },
  { day: 17, merchant: "Village store", category: "Food", amounts: [-112.8, -28.7, -58.95, -95.1, -76.4, -48.2] },
  { day: 14, merchant: "Neighbourhood bistro", category: "Food", amounts: [-38.5, -52.9, -24.8, -67.3, -45.2, -31.6] },
  { day: 20, merchant: "Train tickets", category: "Transport", amounts: [-42, -18.5, -63.2, -27.4, -51.8, -35.6] },
  { day: 23, merchant: "Book shop", category: "Education", amounts: [-16.9, -31.5, -22.4, -12.8, -44.6, -27.3] },
  { day: 9, merchant: "Thermal baths", category: "Travel", amounts: [-7800, -5200, -11400, -6500, -9300, -14200], account: "forint" },
  { day: 21, merchant: "Market hall", category: "Food", amounts: [-12400, -8900, -15800, -6700, -10900, -19500], account: "forint" }
];

export async function fillWithDemoData(db: MirrorDatabase, now: number): Promise<void> {
  const today = new Date(now);
  const transactions: TransactionRow[] = [];

  const add = (row: Partial<TransactionRow> & { accountId: string; amount: number; postedAt: number; merchant: string }) => {
    const currency = row.accountId === "demo-forint" ? "HUF" : "EUR";
    const id = `demo-${transactions.length + 1}`;
    transactions.push({
      id,
      userId: USER_ID,
      source: "manual",
      providerTransactionId: null,
      currency,
      baseCurrencyAmount: currency === "HUF" ? row.amount / HUF_PER_EUR : row.amount,
      description: row.merchant,
      categoryId: "Other",
      tinkCategoryCode: null,
      importBatchId: null,
      type: "expense",
      isRecurring: false,
      recurringGroupId: null,
      isExcludedFromReports: false,
      transferMatchId: null,
      dedupeHash: id,
      status: "booked",
      notes: null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
      ...row
    });
  };
  const dateIn = (monthsAgo: number, day: number) =>
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, day);

  const openingDate = dateIn(MONTHS_OF_HISTORY, 1);
  for (const [accountId, amount] of [["demo-everyday", 1840], ["demo-savings", 7200], ["demo-forint", 412000]] as const) {
    add({
      accountId,
      amount,
      postedAt: openingDate,
      merchant: "Opening balance",
      categoryId: "Internal transfer",
      type: "transfer",
      isExcludedFromReports: true
    });
  }

  for (let monthsAgo = MONTHS_OF_HISTORY - 1; monthsAgo >= 0; monthsAgo -= 1) {
    const month = MONTHS_OF_HISTORY - 1 - monthsAgo;
    for (const entry of MONTHLY_ENTRIES) {
      const postedAt = dateIn(monthsAgo, entry.day);
      if (postedAt > now) continue;
      add({
        accountId: entry.account === "forint" ? "demo-forint" : "demo-everyday",
        amount: entry.amounts[Math.min(month, entry.amounts.length - 1)],
        postedAt,
        merchant: entry.merchant,
        categoryId: entry.category,
        type: entry.type ?? "expense"
      });
    }
    const savingDate = dateIn(monthsAgo, 4);
    if (savingDate <= now) {
      const transfer = { postedAt: savingDate, categoryId: "Internal transfer", type: "transfer", isExcludedFromReports: true };
      add({ ...transfer, accountId: "demo-everyday", amount: -300, merchant: "To savings" });
      add({ ...transfer, accountId: "demo-savings", amount: 300, merchant: "From everyday account" });
    }
  }

  // Balances equal the sum of the ledger, so every account shows as reconciled.
  const account = (id: string, name: string, currency: string, type: string): AccountRow => ({
    id,
    userId: USER_ID,
    source: "manual",
    bankId: null,
    bankKey: null,
    providerAccountId: null,
    credentialsId: null,
    name,
    currency,
    type,
    currentBalance:
      Math.round(
        transactions.filter((row) => row.accountId === id).reduce((sum, row) => sum + row.amount, 0) * 100
      ) / 100,
    availableBalance: null,
    institutionName: null,
    holderName: null,
    iban: null,
    bban: null,
    lastSyncedAt: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now
  });

  const inDays = (days: number) => new Date(now + days * 86_400_000).toISOString().slice(0, 10);
  const loan = {
    userId: USER_ID,
    linkedAccountId: null,
    currency: "EUR",
    paymentFrequency: "monthly",
    rateType: "fixed",
    archivedAt: null,
    createdAt: now,
    updatedAt: now
  };

  db.insert(schema.users)
    .values({ id: USER_ID, clerkUserId: "local", country: "HU", locale: "en-IE", baseCurrency: "EUR", createdAt: now, updatedAt: now })
    .run();
  db.insert(schema.accounts)
    .values([
      account("demo-everyday", "Everyday account", "EUR", "checking"),
      account("demo-savings", "Rainy day savings", "EUR", "savings"),
      account("demo-forint", "Forint account", "HUF", "checking")
    ])
    .run();
  db.insert(schema.transactions).values(transactions).run();
  db.insert(schema.liabilities)
    .values([
      { ...loan, id: "demo-car", name: "Car loan", institution: "Vehicle finance", type: "car_loan", originalPrincipal: 9500, outstandingBalance: 3870, interestRate: 4.9, paymentAmount: 210, nextDueDate: inDays(5) },
      { ...loan, id: "demo-kitchen", name: "Kitchen renovation", institution: "Home improvement loan", type: "personal_loan", originalPrincipal: 4000, outstandingBalance: 1650, interestRate: 6.5, paymentAmount: 95, nextDueDate: inDays(16) }
    ])
    .run();
  // Fresh enough that detection does not need the network; the app replaces it after a day.
  db.insert(schema.fxRates)
    .values({ baseCurrency: "EUR", ratesJson: JSON.stringify({ EUR: 1, HUF: HUF_PER_EUR, USD: 1.075, GBP: 0.862 }), source: "static", fetchedAt: Date.now(), updatedAt: now })
    .run();

  await runSQLitePFMDetection(db);
}
