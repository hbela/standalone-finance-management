import { ratePassphrase } from "./passphrase";

describe("ratePassphrase", () => {
  it.each([
    ["short", "too_short"],
    ["elevenchars", "too_short"],
    ["aaaaaaaaaaaaaaaaaaaaaaaa", "weak"],
    ["twelve chars", "weak"],
    ["a longer passphrase", "fair"],
    ["purple otter climbs quietly", "strong"]
  ])("rates %s as %s", (passphrase, expected) => {
    expect(ratePassphrase(passphrase)).toBe(expected);
  });

  it("counts decomposed accents as one character", () => {
    expect(ratePassphrase("a\u0301".repeat(6))).toBe("too_short");
  });
});
