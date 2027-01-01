# Store privacy labels (M7.4)

**Status:** Draft, 2027-01-01. Not submitted. Complete "Confirm before submitting" first.
**Sources:** the app and bridge code at `3827f43`, [PRIVACY_POLICY.md](PRIVACY_POLICY.md), and the two stores' definitions:
[Apple](https://developer.apple.com/app-store/app-privacy-details/), [Google](https://support.google.com/googleplay/android-developer/answer/10787469).

## Summary

| Store | Answer |
|---|---|
| App Store | **Data Not Collected** |
| Google Play | Form answer **Yes**, with two data types marked as processed ephemerally. Ephemeral types are not shown on the public listing. |

The stores differ because they define "collect" differently. Apple counts data only if it can be accessed for longer than it takes to serve the request. Google counts anything sent off the device, and asks for ephemeral processing to be included in the form.

## What leaves the device

| Traffic | Contents | Kept by us? |
|---|---|---|
| App → bridge, token refresh | Tink refresh token; signature and public key from a per-install key pair | No |
| App → bridge, bank data request | Tink access token; date range | No |
| Tink → bridge → app | Accounts and transactions, passing through memory | No |
| Browser → Tink Link | Whatever the user enters at Tink or their bank. Opens in the browser; no Tink code is in the app | Never reaches us |
| App → Frankfurter | Currency codes only | No |
| Share sheet | Encrypted backup, sent by the user to a place they choose | Never reaches us |

Every request also exposes the device's IP address to the server that receives it. The app does not use it, for location or anything else.

The app contains no analytics, advertising, attribution or crash-reporting SDK (checked in `package-lock.json`).

## App Store Connect

- **Privacy Policy URL:** https://portfolio.appointer.hu/projects/finance-manager/privacy
- **Do you or your third-party partners collect data from this app?** No → "Data Not Collected"
- **Tracking:** No. No App Tracking Transparency prompt is needed.

Why this holds:

- Apple defines collecting as sending data off the device so that you or your partners can access it "for a period longer than what is necessary to service the transmitted request in real time". The bridge stores nothing.
- Apple's own example says a token or IP address sent on a server call and not retained need not be disclosed.
- Data processed only on the device is not "collected". That covers categorisation, recurring payments and the forecast.

**The judgement call is Tink.** Tink does hold bank data under its own terms. Apple defines third-party partners as vendors "whose code you've added to your app", and Tink Link opens in the browser, so Tink is outside that definition. A reviewer could still disagree.

If one does, or if a Tink SDK or in-app web view is ever added, declare instead: **Financial Info → Other Financial Info**, purpose **App Functionality**, linked to the user, not used for tracking.

## Google Play: Data safety form

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all collected data encrypted in transit? | **Yes** (HTTPS only) |
| Account creation | The app does not let users create an account |
| Can users request that their data is deleted? | **Yes**: Settings → Delete all data |

Data types to select:

| Type | Collected | Shared | Ephemeral | Required? | Purpose |
|---|---|---|---|---|---|
| Financial info → Other financial info | Yes | No | **Yes** | Optional | App functionality |
| Device or other IDs (the signing public key) | Yes | No | **Yes** | Optional | App functionality; fraud prevention, security and compliance |

- Both are optional because the app works without connecting a bank.
- Bank data mostly travels towards the device, so listing it is the cautious reading.
- "Shared" is No because Tink receives these requests to carry out something the user explicitly started. Google exempts transfers based on a user-initiated action.
- Leave Location unselected: no location is inferred from the IP address.

Google's help page states that ephemeral data must be in the form, but another passage on the same page appears to say it need not be. Including it is the safer answer.

Play Console may also ask for a separate **Financial features** declaration. It is not covered by the page above, so read its current wording in the console.

## Text for the reviewer notes

> Standalone Finance Management has no user accounts and no server-side database. All financial data is stored on the user's device.
>
> Connecting a bank is optional. It opens Tink, a bank-data provider, in the browser. Requests for the user's bank data then pass through a small relay that we operate. The relay holds the data in memory only while a request is being served, and does not store it or log its contents.
>
> The app contains no analytics, advertising or crash-reporting SDKs. Users can erase everything in Settings → Delete all data.

Add steps for testing with the demo bank before sending.

## Confirm before submitting

These answers depend on facts the repository cannot prove.

- [ ] **Cloudflare logs.** In the dashboard, Workers Logs, Logpush and any tracing are off for the bridge. The bank login returns to a URL containing a one-time code, so request-URL logging would retain it.
- [ ] **Cloudflare metrics.** The policy says Cloudflare records IP addresses for abuse prevention. Check what is retained and whether we can access it per user. If we can, revisit both answers.
- [ ] **Tink contract (M8.1).** Ask Tink in writing whether it acts as our processor or as an independent controller, and how long it keeps data. This affects Apple's judgement call and Google's "Shared" answer.
- [ ] **Published policy.** The portfolio site matches the repository version dated 2027-01-01.
- [ ] **iOS uninstall.** Stored bank tokens can outlive the app on iOS. Fix the app or the policy before an iOS release.
- [ ] **Android permissions.** `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE`, inherited from the Expo template, are now blocked in `app.json`. Retest export and restore in the first build after `3827f43`.

## When to revisit

Any new SDK, network destination, server-side storage, log setting, push notifications or cloud sync.
