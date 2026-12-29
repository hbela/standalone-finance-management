import { gzip, ungzip } from "pako";

import type { MirrorDatabase } from "../../db/client";
import { createKdfParams, decryptPayload, deriveKey, encryptPayload } from "./crypto";
import { BackupError } from "./errors";
import { APP_BUNDLE_ID, decodeBackupFile, encodeBackupFile, SCHEMA_VERSION } from "./format";
import { MIN_PASSPHRASE_LENGTH, ratePassphrase } from "./passphrase";
import { applySnapshot, buildSnapshot, parseSnapshot } from "./snapshot";

export { BackupError } from "./errors";
export { hasUserData } from "./snapshot";

export async function exportEncryptedBackup({
  db,
  passphrase,
  now
}: {
  db: MirrorDatabase;
  passphrase: string;
  now: number;
}): Promise<Uint8Array> {
  if (ratePassphrase(passphrase) === "too_short") {
    throw new BackupError(
      "weak_passphrase",
      `Use a passphrase of at least ${MIN_PASSPHRASE_LENGTH} characters.`
    );
  }

  const kdf = await createKdfParams();
  const key = await deriveKey(passphrase, kdf);
  const payload = gzip(JSON.stringify(buildSnapshot(db, now)));
  try {
    const { nonce, ciphertext } = await encryptPayload(payload, key);
    return encodeBackupFile({
      header: {
        appBundleId: APP_BUNDLE_ID,
        createdAt: now,
        schemaVersion: SCHEMA_VERSION,
        payloadCompression: "gzip",
        kdf,
        cipher: { algorithm: "xsalsa20-poly1305" }
      },
      nonce,
      ciphertext
    });
  } finally {
    key.fill(0);
    payload.fill(0);
  }
}

export async function restoreEncryptedBackup({
  db,
  passphrase,
  fileBytes,
  now,
  allowOverwrite = false
}: {
  db: MirrorDatabase;
  passphrase: string;
  fileBytes: Uint8Array;
  now: number;
  allowOverwrite?: boolean;
}): Promise<{ createdAt: number }> {
  const { header, nonce, ciphertext } = decodeBackupFile(fileBytes);
  const key = await deriveKey(passphrase, header.kdf);
  let payload: Uint8Array | null = null;
  try {
    payload = await decryptPayload(ciphertext, nonce, key);
    const snapshot = parseSnapshot(decompress(payload));
    applySnapshot(db, snapshot, { now, allowOverwrite });
    return { createdAt: snapshot.exportedAt };
  } finally {
    key.fill(0);
    payload?.fill(0);
  }
}

function decompress(payload: Uint8Array): string {
  try {
    return ungzip(payload, { to: "string" });
  } catch {
    throw new BackupError("invalid_contents", "The backup opened, but its contents are not valid.");
  }
}
