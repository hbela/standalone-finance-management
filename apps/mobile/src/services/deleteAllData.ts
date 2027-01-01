import { ensureMirrorDatabaseReady } from "../db/client";
import { clearWebFallbackStore, isWebFallbackStorageEnabled } from "../db/webFallbackStore";
import { deleteTinkBridgeData } from "../integrations/tinkBridge";
import { deleteCachedBackups } from "./export/backupFiles";
import { deleteAllRows } from "./export/snapshot";

// Erases everything except the colour theme. Bank tokens go first: if a later step fails,
// the app must not be left able to sync the data back in.
export async function deleteAllData(): Promise<void> {
  await deleteTinkBridgeData();

  if (isWebFallbackStorageEnabled()) {
    clearWebFallbackStore();
    return;
  }

  deleteAllRows(await ensureMirrorDatabaseReady());
  try {
    deleteCachedBackups();
  } catch {
    // These copies are encrypted, and the system clears the cache on its own.
  }
}
