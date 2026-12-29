import { z } from "zod";

import { BackupError } from "./errors";

// Binary layout is specified in docs/ENCRYPTED_EXPORT_DESIGN.md §3.
const MAGIC = [0x53, 0x46, 0x4d, 0x42, 0x41, 0x4b, 0x00, 0x00]; // "SFMBAK\0\0"
const PREAMBLE_BYTES = 16;
const MAX_HEADER_BYTES = 4096;
const TAG_BYTES = 16;

export const FORMAT_VERSION = 1;
export const SCHEMA_VERSION = 1;
export const NONCE_BYTES = 24;
export const KEY_BYTES = 32;
export const APP_BUNDLE_ID = "com.elyscom.standalonefinancemanagement";

export const KDF_OPS_LIMIT = 2;
export const KDF_MEM_LIMIT_BYTES = 64 * 1024 * 1024;
// The header is not authenticated, so cap the cost a crafted file can demand from the phone.
const KDF_MAX_OPS_LIMIT = 10;
const KDF_MAX_MEM_LIMIT_BYTES = 512 * 1024 * 1024;

const headerSchema = z.object({
  appBundleId: z.literal(APP_BUNDLE_ID),
  createdAt: z.number().int().nonnegative().max(8.64e15),
  schemaVersion: z.number().int().positive(),
  payloadCompression: z.literal("gzip"),
  kdf: z.object({
    algorithm: z.literal("argon2id"),
    saltBase64: z.string().regex(/^[A-Za-z0-9+/]{22}==$/), // exactly 16 bytes
    opsLimit: z.number().int().min(KDF_OPS_LIMIT).max(KDF_MAX_OPS_LIMIT),
    memLimitBytes: z.number().int().min(KDF_MEM_LIMIT_BYTES).max(KDF_MAX_MEM_LIMIT_BYTES),
    keyLengthBytes: z.literal(KEY_BYTES)
  }),
  cipher: z.object({ algorithm: z.literal("xsalsa20-poly1305") })
});

export type BackupHeader = z.infer<typeof headerSchema>;

export type BackupFile = {
  header: BackupHeader;
  nonce: Uint8Array;
  ciphertext: Uint8Array;
};

export function encodeBackupFile({ header, nonce, ciphertext }: BackupFile): Uint8Array {
  if (nonce.length !== NONCE_BYTES) {
    throw new Error("Backup nonce has the wrong length.");
  }
  const headerBytes = asciiToBytes(JSON.stringify(header));
  if (headerBytes.length > MAX_HEADER_BYTES) {
    throw new Error("Backup header is too large.");
  }

  const file = new Uint8Array(
    PREAMBLE_BYTES + headerBytes.length + NONCE_BYTES + ciphertext.length
  );
  const view = new DataView(file.buffer);
  file.set(MAGIC, 0);
  view.setUint16(8, FORMAT_VERSION, false);
  view.setUint16(10, 0, false);
  view.setUint32(12, headerBytes.length, false);
  file.set(headerBytes, PREAMBLE_BYTES);
  file.set(nonce, PREAMBLE_BYTES + headerBytes.length);
  file.set(ciphertext, PREAMBLE_BYTES + headerBytes.length + NONCE_BYTES);
  return file;
}

export function decodeBackupFile(file: Uint8Array): BackupFile {
  if (file.length < PREAMBLE_BYTES || MAGIC.some((byte, index) => file[index] !== byte)) {
    throw new BackupError("not_a_backup", "This file is not a Standalone Finance Management backup.");
  }

  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (view.getUint16(8, false) > FORMAT_VERSION) {
    throw newerVersionError();
  }
  if (view.getUint16(8, false) !== FORMAT_VERSION || view.getUint16(10, false) !== 0) {
    throw damagedError();
  }

  const headerLength = view.getUint32(12, false);
  const nonceStart = PREAMBLE_BYTES + headerLength;
  const ciphertextStart = nonceStart + NONCE_BYTES;
  if (headerLength > MAX_HEADER_BYTES || file.length < ciphertextStart + TAG_BYTES) {
    throw damagedError();
  }

  return {
    header: parseHeader(file.subarray(PREAMBLE_BYTES, nonceStart)),
    // slice (not subarray): the native crypto binding takes whole ArrayBuffers.
    nonce: file.slice(nonceStart, ciphertextStart),
    ciphertext: file.slice(ciphertextStart)
  };
}

function parseHeader(bytes: Uint8Array): BackupHeader {
  let json: unknown;
  try {
    json = JSON.parse(String.fromCharCode(...bytes));
  } catch {
    throw damagedError();
  }

  // Check the schema version first: a newer file may legitimately carry other parameters.
  const version = (json as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (typeof version === "number" && version > SCHEMA_VERSION) {
    throw newerVersionError();
  }

  const parsed = headerSchema.safeParse(json);
  if (!parsed.success) {
    throw new BackupError(
      "unsupported_parameters",
      "This backup is damaged or uses settings this app does not accept."
    );
  }
  return parsed.data;
}

function asciiToBytes(value: string): Uint8Array {
  return Uint8Array.from(value, (char) => {
    const code = char.charCodeAt(0);
    if (code > 0x7f) {
      throw new Error("Backup header must be ASCII.");
    }
    return code;
  });
}

function newerVersionError() {
  return new BackupError(
    "unsupported_version",
    "This backup was made by a newer version of the app. Update the app and try again."
  );
}

function damagedError() {
  return new BackupError("not_a_backup", "This backup file is damaged or incomplete.");
}
