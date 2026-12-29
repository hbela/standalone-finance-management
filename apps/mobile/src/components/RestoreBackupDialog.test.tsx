import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaperProvider } from "react-native-paper";

import { hasUserData, restoreEncryptedBackup } from "../services/export";
import { BackupError } from "../services/export/errors";
import { pickBackupFile } from "../services/export/backupFiles";
import { financeLightTheme } from "../theme";
import { RestoreBackupDialog } from "./RestoreBackupDialog";

jest.mock("../db/client", () => ({ ensureMirrorDatabaseReady: jest.fn(async () => ({})) }));
jest.mock("../state/FinanceContext", () => ({
  sqliteFinanceQueryKeys: { root: ["sqlite-finance"] }
}));
jest.mock("../services/export", () => ({
  BackupError: jest.requireActual("../services/export/errors").BackupError,
  hasUserData: jest.fn(),
  restoreEncryptedBackup: jest.fn()
}));
jest.mock("../services/export/backupFiles", () => ({ pickBackupFile: jest.fn() }));
jest.mock("../services/export/format", () => ({
  decodeBackupFile: () => ({ header: { createdAt: 1747353600000 } })
}));

const onDismiss = jest.fn();
const onRestored = jest.fn();
const restoreButton = () => screen.getByRole("button", { name: "Restore" });

async function openWithFile({ replacesData }: { replacesData: boolean }) {
  (hasUserData as jest.Mock).mockReturnValue(replacesData);
  (pickBackupFile as jest.Mock).mockResolvedValue({ name: "a.sfmbak", bytes: new Uint8Array(1) });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PaperProvider theme={financeLightTheme} settings={{ icon: () => null }}>
        <RestoreBackupDialog visible onDismiss={onDismiss} onRestored={onRestored} />
      </PaperProvider>
    </QueryClientProvider>
  );
  fireEvent.press(screen.getByText("Choose file"));
  await screen.findByText(/a\.sfmbak/);
  await waitFor(() => expect(screen.getByText("Choose another file")).toBeEnabled());
  fireEvent.changeText(screen.getByLabelText("Backup passphrase"), "purple otter climbs");
}

describe("RestoreBackupDialog", () => {
  beforeEach(() => jest.clearAllMocks());

  it("restores onto an empty device without a typed confirmation", async () => {
    (restoreEncryptedBackup as jest.Mock).mockResolvedValue({ createdAt: 5 });
    await openWithFile({ replacesData: false });
    fireEvent.press(restoreButton());
    await waitFor(() => expect(onRestored).toHaveBeenCalledWith(5));
    expect(restoreEncryptedBackup).toHaveBeenCalledWith(
      expect.objectContaining({ allowOverwrite: false, passphrase: "purple otter climbs" })
    );
    expect(onDismiss).toHaveBeenCalled();
  });

  it("needs the typed confirmation before replacing data", async () => {
    (restoreEncryptedBackup as jest.Mock).mockResolvedValue({ createdAt: 5 });
    await openWithFile({ replacesData: true });
    fireEvent.press(restoreButton());
    expect(restoreEncryptedBackup).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByLabelText("Type REPLACE to confirm"), "replace");
    fireEvent.press(restoreButton());
    await waitFor(() => expect(onRestored).toHaveBeenCalled());
    expect(restoreEncryptedBackup).toHaveBeenCalledWith(
      expect.objectContaining({ allowOverwrite: true })
    );
  });

  it("stays open and explains a wrong passphrase", async () => {
    (restoreEncryptedBackup as jest.Mock).mockRejectedValue(
      new BackupError("cannot_open", "Wrong passphrase, or the backup file is damaged.")
    );
    await openWithFile({ replacesData: false });
    fireEvent.press(restoreButton());
    await screen.findByText(/Wrong passphrase/);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
