import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderHandoffHtml } from "../src/routes/oauthHandoff.js";
import { buildAssetLinks } from "../src/routes/wellKnown.js";
import { universalLinkEnv } from "./helpers.js";

const read = (path: string) =>
  readFileSync(new URL(`../link-site/public/${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

describe("static link site", () => {
  it("serves the same hand-off page as the bridge", () => {
    expect(read("oauth-tink.html").trimEnd()).toBe(
      renderHandoffHtml("standalone-finance", "tink").trimEnd()
    );
  });

  it("names the app and well-formed signing fingerprints", () => {
    const assetLinks = JSON.parse(read(".well-known/assetlinks.json"));
    const fingerprints: string[] = assetLinks[0].target.sha256_cert_fingerprints;
    expect(fingerprints.length).toBeGreaterThan(0);
    for (const fingerprint of fingerprints) {
      expect(fingerprint).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }
    expect(assetLinks).toEqual(
      buildAssetLinks({ ...universalLinkEnv, ANDROID_SHA256_FINGERPRINTS: fingerprints.join(",") })
    );
  });
});
