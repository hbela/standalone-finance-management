export type BackupErrorCode =
  | "not_a_backup"
  | "unsupported_version"
  | "unsupported_parameters"
  | "cannot_open"
  | "invalid_contents"
  | "not_empty"
  | "weak_passphrase"
  | "unavailable";

// Messages are shown to the user as-is. Never put the passphrase, key, or row data in them.
export class BackupError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, message: string) {
    super(message);
    this.name = "BackupError";
    this.code = code;
  }
}
