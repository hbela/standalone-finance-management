import { BackupError } from "./errors";
import { decodeBackupFile, encodeBackupFile, type BackupHeader } from "./format";

const header: BackupHeader = {
  appBundleId: "com.elyscom.standalonefinancemanagement",
  createdAt: 1747353600000,
  schemaVersion: 1,
  payloadCompression: "gzip",
  kdf: {
    algorithm: "argon2id",
    saltBase64: "AAECAwQFBgcICQoLDA0ODw==",
    opsLimit: 2,
    memLimitBytes: 67108864,
    keyLengthBytes: 32
  },
  cipher: { algorithm: "xsalsa20-poly1305" }
};
const nonce = Uint8Array.from({ length: 24 }, (_, index) => index);
const ciphertext = Uint8Array.from({ length: 40 }, (_, index) => 255 - index);

const encode = (override: object = {}) =>
  encodeBackupFile({ header: { ...header, ...override } as BackupHeader, nonce, ciphertext });
const codeOf = (file: Uint8Array) => {
  try {
    decodeBackupFile(file);
    return "accepted";
  } catch (error) {
    return error instanceof BackupError ? error.code : `unexpected: ${String(error)}`;
  }
};

describe("backup file format", () => {
  it("round-trips and matches the documented layout", () => {
    const file = encode();
    expect([...file.slice(0, 12)]).toEqual([83, 70, 77, 66, 65, 75, 0, 0, 0, 1, 0, 0]);
    expect(decodeBackupFile(file)).toEqual({ header, nonce, ciphertext });
  });

  it("decodes a view into a larger buffer", () => {
    const file = encode();
    const padded = new Uint8Array(file.length + 7);
    padded.set(file, 7);
    expect(decodeBackupFile(padded.subarray(7)).header).toEqual(header);
  });

  it("rejects other files and truncated backups", () => {
    expect(codeOf(new Uint8Array())).toBe("not_a_backup");
    expect(codeOf(new Uint8Array(200))).toBe("not_a_backup");
    const file = encode();
    for (let length = 0; length < file.length - ciphertext.length + 16; length += 1) {
      expect(codeOf(file.slice(0, length))).toBe("not_a_backup");
    }
  });

  it("rejects an oversized header length", () => {
    const file = encode();
    new DataView(file.buffer).setUint32(12, 0xffffffff, false);
    expect(codeOf(file)).toBe("not_a_backup");
  });

  it("asks for an app update when the format or schema is newer", () => {
    const file = encode();
    new DataView(file.buffer).setUint16(8, 2, false);
    expect(codeOf(file)).toBe("unsupported_version");
    expect(codeOf(encode({ schemaVersion: 2 }))).toBe("unsupported_version");
  });

  it.each([
    ["weaker ops limit", { kdf: { ...header.kdf, opsLimit: 1 } }],
    ["weaker memory limit", { kdf: { ...header.kdf, memLimitBytes: 8192 } }],
    ["excessive memory limit", { kdf: { ...header.kdf, memLimitBytes: 4294967296 } }],
    ["excessive ops limit", { kdf: { ...header.kdf, opsLimit: 1000 } }],
    ["another KDF", { kdf: { ...header.kdf, algorithm: "pbkdf2" } }],
    ["another key length", { kdf: { ...header.kdf, keyLengthBytes: 16 } }],
    ["a short salt", { kdf: { ...header.kdf, saltBase64: "AAEC" } }],
    ["another cipher", { cipher: { algorithm: "none" } }]
  ])("refuses %s", (_name, override) => {
    expect(codeOf(encode(override))).toBe("unsupported_parameters");
  });
});
