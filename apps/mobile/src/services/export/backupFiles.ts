import { BackupError } from "./errors";

const EXTENSION = ".sfmbak";
const MAX_BACKUP_BYTES = 100 * 1024 * 1024;

export function backupFileName(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `sfm-backup-${day}-${pad(date.getHours())}${pad(date.getMinutes())}${EXTENSION}`;
}

export async function shareBackupFile(bytes: Uint8Array, now: Date): Promise<void> {
  const { fileSystem, sharing } = loadNativeModules();
  if (!(await sharing.isAvailableAsync())) {
    throw new BackupError("unavailable", "Sharing files is not available on this device.");
  }

  // Clean up on the next export rather than after sharing: on Android the receiving app
  // can still be reading the file when shareAsync resolves. The file is encrypted.
  deleteCachedBackups();

  const { File, Paths } = fileSystem;
  const file = new File(Paths.cache, backupFileName(now));
  file.create({ overwrite: true });
  file.write(bytes);
  await sharing.shareAsync(file.uri, {
    dialogTitle: "Save encrypted backup",
    mimeType: "application/octet-stream",
    UTI: "public.data"
  });
}

// Only the app's temporary copies. Files the user saved elsewhere are not touched.
export function deleteCachedBackups(): void {
  const { File, Paths } = loadNativeModules().fileSystem;
  for (const entry of Paths.cache.list()) {
    if (entry instanceof File && entry.name.endsWith(EXTENSION)) {
      entry.delete();
    }
  }
}

export async function pickBackupFile(): Promise<{ name: string; bytes: Uint8Array } | null> {
  const { documentPicker, fileSystem } = loadNativeModules();
  const result = await documentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: false,
    type: "*/*" // .sfmbak has no registered MIME type
  });
  if (result.canceled) {
    return null;
  }

  const [asset] = result.assets;
  const file = new fileSystem.File(asset.uri);
  try {
    if (file.size > MAX_BACKUP_BYTES) {
      throw new BackupError("not_a_backup", "This file is too large to be a backup.");
    }
    return { name: asset.name, bytes: await file.bytes() };
  } finally {
    file.delete(); // the picker's cache copy, not the user's original
  }
}

// Loaded on demand for the same reason as libsodium in crypto.ts.
function loadNativeModules() {
  try {
    return {
      documentPicker: require("expo-document-picker") as typeof import("expo-document-picker"),
      fileSystem: require("expo-file-system") as typeof import("expo-file-system"),
      sharing: require("expo-sharing") as typeof import("expo-sharing")
    };
  } catch {
    throw new BackupError(
      "unavailable",
      "Encrypted backups are not available in this build. Install the latest version of the app."
    );
  }
}
