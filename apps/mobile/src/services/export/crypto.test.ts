import { createKdfParams, decryptPayload, deriveKey, encryptPayload } from "./crypto";

// The real libsodium (WebAssembly build) stands in for the native binding.
jest.mock("react-native-libsodium", () => require("libsodium-wrappers-sumo"));

const plaintext = Uint8Array.from([1, 2, 3, 4, 5]);
const flipFirstBit = (bytes: Uint8Array) => {
  const copy = bytes.slice();
  copy[0] ^= 1;
  return copy;
};

describe("backup crypto", () => {
  it("round-trips, and uses a fresh salt and nonce each time", async () => {
    const params = await createKdfParams();
    const key = await deriveKey("correct horse battery", params);
    const first = await encryptPayload(plaintext, key);
    const second = await encryptPayload(plaintext, key);

    expect(await decryptPayload(first.ciphertext, first.nonce, key)).toEqual(plaintext);
    expect(second.nonce).not.toEqual(first.nonce);
    expect((await createKdfParams()).saltBase64).not.toBe(params.saltBase64);
  });

  it("rejects a wrong passphrase, nonce or ciphertext with the same error", async () => {
    const params = await createKdfParams();
    const key = await deriveKey("correct horse battery", params);
    const wrongKey = await deriveKey("correct horse batterz", params);
    const { nonce, ciphertext } = await encryptPayload(plaintext, key);
    const expected = { code: "cannot_open" };

    await expect(decryptPayload(ciphertext, nonce, wrongKey)).rejects.toMatchObject(expected);
    await expect(decryptPayload(ciphertext, flipFirstBit(nonce), key)).rejects.toMatchObject(expected);
    await expect(decryptPayload(flipFirstBit(ciphertext), nonce, key)).rejects.toMatchObject(expected);
  });

  it("derives the same key from composed and decomposed accents", async () => {
    const params = await createKdfParams();
    expect(await deriveKey("\u00e1rv\u00edzt\u0171r\u0151 t\u00fck\u00f6r", params)).toEqual(
      await deriveKey("a\u0301rvi\u0301ztu\u030bro\u030b tu\u0308ko\u0308r", params)
    );
  });
});
