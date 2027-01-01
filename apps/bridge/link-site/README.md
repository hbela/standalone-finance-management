# Link site for finance.appointer.hu

Static files that let Android and iOS open the app directly when a bank login finishes, instead of the `standalone-finance://` scheme, which any other app can register.

It runs on our own server because `appointer.hu`'s DNS is at Forpsi. A Cloudflare Worker custom domain would need the whole zone moved to Cloudflare. The wildcard DNS record already points `finance.appointer.hu` at the server, so **no DNS change is needed**.

| Path | Purpose |
|---|---|
| `/.well-known/assetlinks.json` | Tells Android which app may open links to this host |
| `/.well-known/apple-app-site-association` | The same for iOS. Not created yet: needs the Apple Team ID |
| `/oauth/tink` | Fallback page when the phone did not open the app itself |
| `/health` | Returns `ok` |

## Going live (Android)

Keep this order. Step 4 affects every bank login.

1. **Deploy this folder** as a Dockerfile app. In Coolify: base directory `/apps/bridge/link-site`, port `80`, domain `https://finance.appointer.hu`.
2. **Check the files.** The first two must return 200 directly, without a redirect:

   ```sh
   curl --ssl-no-revoke -i https://finance.appointer.hu/.well-known/assetlinks.json
   curl --ssl-no-revoke -i https://finance.appointer.hu/oauth/tink
   ```

   Then open Google's checker, which should list the app:
   `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://finance.appointer.hu&relation=delegate_permission/common.handle_all_urls`
3. **Check the phone** with a build from EAS installed. No rebuild is needed.

   ```sh
   adb shell pm verify-app-links --re-verify com.elyscom.standalonefinancemanagement
   adb shell pm get-app-links com.elyscom.standalonefinancemanagement
   adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "https://finance.appointer.hu/oauth/tink"
   ```

   The domain should be listed as `verified`, and the last command should open the app. Without adb, tap the link in an email or note. The app will report a failed authorization, because the test link carries no login.
4. **Switch logins over.** Uncomment `APP_UNIVERSAL_LINK_HOST` in `../wrangler.toml`, then run `npm run deploy:bridge` from the repo root.
5. **Test a bank login.** The app should open without a browser page in between.

**To undo:** comment the line out again and redeploy the bridge. Logins go back to the custom scheme.

## Later

- **Google Play:** Play signs the app with its own key. Copy the SHA-256 from Play Console (App integrity) and add it to `assetlinks.json` next to the existing one. Otherwise links stop opening the app for store installs.
- **iOS:** create `public/.well-known/apple-app-site-association` with the Apple Team ID. `buildAppleAppSiteAssociation` in `../src/routes/wellKnown.ts` shows the content. Until then, iPhone logins use the fallback page.
- **Before store release:** the fallback page still uses the custom scheme, so an unverified phone keeps the old risk. Once links are verified on both platforms, consider removing that automatic hand-off.

The current fingerprint belongs to the EAS keystore, read from the APK built from `3827f43`. `../test/linkSite.test.ts` checks these files against the bridge code.
