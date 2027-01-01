# Store listing (Google Play first)

**Status:** Draft, 2027-01-01. Not submitted. Written against the app at `e03d111`.
**Related:** [privacy labels and reviewer notes](STORE_PRIVACY_LABELS.md), [privacy policy](PRIVACY_POLICY.md), [terms](TERMS_OF_SERVICE.md).
**Google's rules:** [listing text](https://support.google.com/googleplay/android-developer/answer/9859152), [graphics](https://support.google.com/googleplay/android-developer/answer/9866151), [metadata policy](https://support.google.com/googleplay/android-developer/answer/9898842).

## Text

Language: English (the app is only available in English).

### App name (max 30)

```text
Standalone Finance Management
```

### Short description (max 80)

```text
Track accounts, spending and debts in one place, with your data on your phone
```

### Full description (max 4,000)

```text
Standalone Finance Management (SFM) brings your accounts, spending, income and debts together in one place. Your financial records are stored on your phone, not in an online account. There is no sign-up, no advertising and no analytics.

SEE WHERE YOU STAND
Your dashboard shows your net position: the cash in your accounts minus the debts you track. Below it you will find this month's income, expenses, debt payments and cash flow.

LOOK AHEAD
SFM looks for patterns in your transactions, such as regular income, subscriptions and typical monthly spending. It uses them to estimate your balance 30 days from now. You can confirm the patterns it finds, or dismiss the ones that are wrong.

ONE LEDGER FOR EVERYTHING
Search all your transactions by merchant, category or note. Add your own categories, and leave transactions out of your totals when they do not belong there.

SEVERAL CURRENCIES
Keep accounts in HUF, EUR, USD and GBP, and see the total in the currency you choose.

TRACK LOANS AND MORTGAGES
Record the balance, interest rate and next due date, and link payments from your ledger. The dashboard shows payments due in the next week.

ADD YOUR DATA YOUR WAY
Enter accounts and transactions by hand, import a CSV file from your bank, or connect a supported bank through Tink. Connecting a bank is optional, and the app cannot move money or make payments.

YOU STAY IN CONTROL
- The app opens with your fingerprint, face or screen lock, if your phone has one set up.
- Backups are encrypted with a passphrase that only you know. It cannot be recovered, so keep it safe.
- You can erase everything from Settings at any time.

HOW BANK CONNECTIONS WORK
You sign in on your bank's or Tink's own pages, so SFM never sees your bank password. Your data then reaches your phone through a small relay that we operate. The relay does not store it.

Forecasts and detected patterns are estimates and can be wrong. SFM does not give financial advice, and your bank's records always take precedence.

Questions or problems? Write to support@appointer.hu.
```

### Store settings

| Field | Value |
|---|---|
| App or game / category | App / Finance |
| Contact email | support@appointer.hu |
| Website | https://portfolio.appointer.hu |
| Privacy policy | https://portfolio.appointer.hu/projects/finance-manager/privacy |
| Contains ads | No |
| In-app purchases | None |
| Target audience | 18 and over (the privacy policy says the app is not for under-16s) |
| App access | No login. Explain the optional demo bank connection in the instructions. |

## Graphics

| Asset | Requirement | File |
|---|---|---|
| Icon | 512 × 512 PNG, max 1 MB | [store/icon-512.png](store/icon-512.png) |
| Feature graphic | 1024 × 500, no transparency | [store/feature-graphic.png](store/feature-graphic.png) |
| Phone screenshots | 2 to 8, PNG or JPEG, longer side at most 2.3 × the shorter. Use at least 4 at 1080 px or more | Not made yet |

Feature graphic alt text: `SFM logo with the words "Your finances, kept on your phone" and a rising balance line`

### Screenshot plan

Use invented data only, never a real account. Use plain account names such as "Everyday account", no bank names or logos, and keep the status bar clean.

| # | Screen | Caption and alt text |
|---|---|---|
| 1 | Dashboard, top | See your net position at a glance |
| 2 | Dashboard, 30-day projection | Estimate your balance 30 days ahead |
| 3 | Ledger | Search every transaction in one place |
| 4 | Ledger, subscriptions | Spot recurring payments |
| 5 | Debts | Follow loans and mortgages |
| 6 | Settings, backup | Keep an encrypted backup |

### Fix in the app before taking screenshots

- [ ] **Wrong currency in the ledger.** The second amount on each transaction is always labelled EUR, even when the base currency is HUF, USD or GBP (`TransactionsScreen.tsx:271`).
- [ ] **Setup:** the "Manual MVP" label.
- [ ] **Dashboard and Ledger:** "SQLite" in the loading messages and the forecast note.
- [ ] **Debts:** the "Add samples" button, which puts sample debts into real data.
- [ ] **Settings:** "sandbox" in the bank connection messages, and "cloud sync", which does not exist.
- [ ] **Icon:** the SFM letters sit above the centre in the app's own icons. The store icon above is centred, so the two differ.

## Before submitting

- [ ] **Developer account type.** Google [requires an organisation account](https://support.google.com/googleplay/android-developer/answer/13634885) for "financial products and services, including banking, loans, stock trading, investment funds", and crypto. It does not say whether a personal finance tracker counts. Ask Play support before paying for or using a personal account. An organisation account needs a free D-U-N-S number.
- [ ] **Closed test.** A personal account created after 13 November 2023 needs [at least 12 testers, opted in for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465), before it can apply for production.
- [ ] **Financial features declaration.** [Required for every app](https://support.google.com/googleplay/android-developer/answer/13849271). No option names budgeting or account overview apps. "Other" looks closest: the app offers no banking, loans, payments or advice. Confirm in the console.
- [ ] **Bank connections (Tink contract, M8.1).** The app can only reach demo banks today. If it launches first, remove the bank connection from the description and the app. Otherwise the listing promises something users cannot do.
- [ ] **Privacy policy and terms** are published at the links above, and match the repository.
- [ ] **Production build.** EAS needs a `production` environment with the live Tink settings. Only `preview` has been set up.
- [ ] **Play signing fingerprint** is added to `apps/bridge/link-site/public/.well-known/assetlinks.json`.
- [ ] **Forms:** Data safety and reviewer notes from [STORE_PRIVACY_LABELS.md](STORE_PRIVACY_LABELS.md), plus the content rating questionnaire.

## App Store, later

The full description can be reused if "fingerprint, face or screen lock" becomes "Face ID, Touch ID or passcode". Check Apple's current limits before submitting.

| Field | Text |
|---|---|
| Name (30) | Standalone Finance Management |
| Subtitle (30) | Your finances, on your phone |
| Keywords (100) | budget,expense,spending,money,tracker,debt,loan,mortgage,forecast,subscription,income,bank,csv |
