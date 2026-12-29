import { BackupError } from "../services/export";

export function describeBackupError(caught: unknown, fallback: string): string {
  return caught instanceof BackupError ? caught.message : fallback;
}

// Key derivation blocks the JS thread for a moment; give the loading state a frame first.
export function letSpinnerRender(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 50));
}
