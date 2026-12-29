import { BackupError } from "./errors";
import {
  KDF_MEM_LIMIT_BYTES,
  KDF_OPS_LIMIT,
  KEY_BYTES,
  NONCE_BYTES,
  type BackupHeader
} from "./format";
import { normalizePassphrase } from "./passphrase";

const SALT_BYTES = 16;

export type KdfParams = BackupHeader["kdf"];
type Sodium = typeof import("react-native-libsodium");

// Loaded on demand: importing the package touches the native module, which throws on
// builds made before it was added. That must not take the whole app down at startup.
async function loadSodium(): Promise<Sodium> {
  try {
    const sodium = require("react-native-libsodium") as Sodium;
    sodium.loadSumoVersion?.();
    await sodium.ready;
    return sodium;
  } catch {
    throw new BackupError(
      "unavailable",
      "Encrypted backups are not available in this build. Install the latest version of the app."
    );
  }
}

export async function createKdfParams(): Promise<KdfParams> {
  const sodium = await loadSodium();
  return {
    algorithm: "argon2id",
    saltBase64: sodium.to_base64(
      sodium.randombytes_buf(SALT_BYTES),
      sodium.base64_variants.ORIGINAL
    ),
    opsLimit: KDF_OPS_LIMIT,
    memLimitBytes: KDF_MEM_LIMIT_BYTES,
    keyLengthBytes: KEY_BYTES
  };
}

export async function deriveKey(passphrase: string, params: KdfParams): Promise<Uint8Array> {
  const sodium = await loadSodium();
  try {
    return sodium.crypto_pwhash(
      params.keyLengthBytes,
      normalizePassphrase(passphrase),
      sodium.from_base64(params.saltBase64, sodium.base64_variants.ORIGINAL),
      params.opsLimit,
      params.memLimitBytes,
      sodium.crypto_pwhash_ALG_ARGON2ID13
    );
  } catch {
    // In practice this is the 64 MiB allocation failing on a low-memory phone.
    throw new BackupError(
      "unavailable",
      "Not enough free memory to process the passphrase. Close other apps and try again."
    );
  }
}

export async function encryptPayload(
  plaintext: Uint8Array,
  key: Uint8Array
): Promise<{ nonce: Uint8Array; ciphertext: Uint8Array }> {
  const sodium = await loadSodium();
  const nonce = sodium.randombytes_buf(NONCE_BYTES);
  return { nonce, ciphertext: sodium.crypto_secretbox_easy(plaintext, nonce, key) };
}

export async function decryptPayload(
  ciphertext: Uint8Array,
  nonce: Uint8Array,
  key: Uint8Array
): Promise<Uint8Array> {
  const sodium = await loadSodium();
  try {
    return sodium.crypto_secretbox_open_easy(ciphertext, nonce, key);
  } catch {
    // Deliberately one message: a MAC failure cannot tell the two cases apart.
    throw new BackupError("cannot_open", "Wrong passphrase, or the backup file is damaged.");
  }
}
