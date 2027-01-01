import type { Account, Currency, Liability, Transaction } from "../data/types";
import { type FxSnapshot, toBaseCurrencyAmount } from "../services/fxRates";

// Write-time EUR pivot used by Tink sync, CSV import, and manual transaction
// entry. Display-time rescale (dashboard, debt totals, currency exposure) goes
// through the live FX snapshot via `toBaseCurrencyAmount` instead.
const eurRates: Record<Currency, number> = {
  EUR: 1,
  HUF: 0.00254,
  USD: 0.93,
  GBP: 1.16
};

export function toBaseCurrency(amount: number, currency: Currency, base: Currency = "EUR"): number {
  const eurAmount = amount * eurRates[currency];
  return eurAmount / eurRates[base];
}

/**
 * The transaction's value in the snapshot's base currency, or null when it is
 * already in that currency and a converted amount would add nothing.
 */
export function getConvertedAmount(
  transaction: Pick<Transaction, "currency" | "baseCurrencyAmount">,
  fxSnapshot: FxSnapshot
): number | null {
  if (transaction.currency === fxSnapshot.base) return null;
  return toBaseCurrencyAmount(transaction.baseCurrencyAmount, "EUR", fxSnapshot);
}

/** Adds up monthly averages that may be in different currencies. */
export function sumMonthlyAverages(
  rows: Array<{ monthlyAverage: number; currency: string }>,
  fxSnapshot: FxSnapshot
): number {
  return rows.reduce(
    (sum, row) => sum + toBaseCurrencyAmount(row.monthlyAverage, row.currency, fxSnapshot),
    0
  );
}

export function getDashboardSummary(
  accounts: Account[],
  transactions: Transaction[],
  liabilities: Liability[],
  fxSnapshot: FxSnapshot,
  now: Date
) {
  // Income, expenses, debt payments and cash flow cover the current calendar month only.
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const reportableTransactions = transactions.filter(
    (transaction) => !transaction.isExcludedFromReports && transaction.postedAt.startsWith(currentMonth)
  );
  const cash = accounts.reduce(
    (sum, account) => sum + toBaseCurrencyAmount(account.currentBalance, account.currency, fxSnapshot),
    0
  );
  const debt = liabilities.reduce(
    (sum, liability) => sum + toBaseCurrencyAmount(liability.outstandingBalance, liability.currency, fxSnapshot),
    0
  );
  // Transaction sums are persisted as EUR; rescale once at the end via the snapshot.
  const incomeEur = reportableTransactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + transaction.baseCurrencyAmount, 0);
  const expensesEur = reportableTransactions
    .filter((transaction) => ["expense", "fee"].includes(transaction.type))
    .reduce((sum, transaction) => sum + Math.abs(transaction.baseCurrencyAmount), 0);
  const debtPaymentsEur = reportableTransactions
    .filter((transaction) => ["loan_payment", "mortgage_payment"].includes(transaction.type))
    .reduce((sum, transaction) => sum + Math.abs(transaction.baseCurrencyAmount), 0);

  const income = toBaseCurrencyAmount(incomeEur, "EUR", fxSnapshot);
  const expenses = toBaseCurrencyAmount(expensesEur, "EUR", fxSnapshot);
  const debtPayments = toBaseCurrencyAmount(debtPaymentsEur, "EUR", fxSnapshot);

  return {
    cash,
    debt,
    netWorth: cash - debt,
    income,
    expenses,
    debtPayments,
    cashFlow: income - expenses - debtPayments
  };
}

export function getCurrencyExposure(accounts: Account[], fxSnapshot: FxSnapshot) {
  return accounts.map((account) => ({
    currency: account.currency,
    amount: account.currentBalance,
    baseAmount: toBaseCurrencyAmount(account.currentBalance, account.currency, fxSnapshot)
  }));
}

export type AccountBalanceReconciliation = {
  account: Account;
  computedBalance: number;
  difference: number;
  transactionCount: number;
  isBalanced: boolean;
  isProviderSnapshot: boolean;
  needsReconciliation: boolean;
};

export function getAccountBalanceReconciliations(
  accounts: Account[],
  transactions: Transaction[]
): AccountBalanceReconciliation[] {
  const transactionsByAccount = transactions.reduce<Map<string, Transaction[]>>((groups, transaction) => {
    groups.set(transaction.accountId, [...(groups.get(transaction.accountId) ?? []), transaction]);
    return groups;
  }, new Map());

  return accounts.map((account) => {
    const accountTransactions = transactionsByAccount.get(account.id) ?? [];
    const computedBalance = accountTransactions.reduce((sum, transaction) => sum + transaction.amount, 0);
    const difference = account.currentBalance - computedBalance;
    const isProviderSnapshot = Boolean(account.providerAccountId);
    const isBalanced = Math.abs(difference) <= getBalanceTolerance(account.currency);

    return {
      account,
      computedBalance,
      difference,
      transactionCount: accountTransactions.length,
      isBalanced,
      isProviderSnapshot,
      needsReconciliation: !isProviderSnapshot && !isBalanced
    };
  });
}

function getBalanceTolerance(currency: Currency) {
  return currency === "HUF" ? 1 : 0.01;
}
