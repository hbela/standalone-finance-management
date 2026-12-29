import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Portal, Text } from "react-native-paper";

import { HelperText } from "./HelperText";
import { TextInput } from "./TextInput";
import { ensureMirrorDatabaseReady } from "../db/client";
import { hasUserData, restoreEncryptedBackup } from "../services/export";
import { pickBackupFile } from "../services/export/backupFiles";
import { decodeBackupFile } from "../services/export/format";
import { sqliteFinanceQueryKeys } from "../state/FinanceContext";
import { useFinanceTheme, type FinanceTheme } from "../theme";
import { describeBackupError, letSpinnerRender } from "./backupUi";

type RestoreBackupDialogProps = {
  visible: boolean;
  onDismiss: () => void;
  onRestored: (createdAt: number) => void;
};

type SelectedBackup = {
  bytes: Uint8Array;
  createdAt: number;
  name: string;
  replacesData: boolean;
};

const CONFIRMATION_WORD = "REPLACE";

export function RestoreBackupDialog({ visible, onDismiss, onRestored }: RestoreBackupDialogProps) {
  const theme = useFinanceTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<SelectedBackup | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isConfirmed =
    !selected?.replacesData || confirmation.trim().toUpperCase() === CONFIRMATION_WORD;

  useEffect(() => {
    setSelected(null);
    setPassphrase("");
    setConfirmation("");
    setError(null);
  }, [visible]);

  const run = async (task: () => Promise<void>, fallback: string) => {
    setIsBusy(true);
    setError(null);
    try {
      await task();
    } catch (caught) {
      setError(describeBackupError(caught, fallback));
    } finally {
      setIsBusy(false);
    }
  };

  const chooseFile = () =>
    run(async () => {
      const picked = await pickBackupFile();
      if (!picked) {
        return;
      }
      setSelected(null);
      const { header } = decodeBackupFile(picked.bytes);
      setSelected({
        ...picked,
        createdAt: header.createdAt,
        replacesData: hasUserData(await ensureMirrorDatabaseReady())
      });
    }, "The file could not be read.");

  const restore = (backup: SelectedBackup) =>
    run(async () => {
      await letSpinnerRender();
      const { createdAt } = await restoreEncryptedBackup({
        db: await ensureMirrorDatabaseReady(),
        passphrase,
        fileBytes: backup.bytes,
        now: Date.now(),
        allowOverwrite: backup.replacesData
      });
      await queryClient.invalidateQueries({ queryKey: sqliteFinanceQueryKeys.root });
      onRestored(createdAt);
      onDismiss();
    }, "The backup could not be restored. Your existing data was not changed.");

  return (
    <Portal>
      <Dialog visible={visible} dismissable={!isBusy} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>Restore from backup</Dialog.Title>
        <Dialog.ScrollArea>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text variant="bodyMedium">
              Choose a .sfmbak file and enter the passphrase you set when you made it. Bank
              connections are not part of a backup, so reconnect your bank afterwards.
            </Text>
            <Button disabled={isBusy} icon="file-search-outline" mode="outlined" onPress={chooseFile}>
              {selected ? "Choose another file" : "Choose file"}
            </Button>
            {selected ? (
              <>
                <Text variant="bodySmall">
                  {selected.name}, made {new Date(selected.createdAt).toLocaleString()}
                </Text>
                <TextInput
                  accessibilityLabel="Backup passphrase"
                  autoCapitalize="none"
                  autoCorrect={false}
                  disabled={isBusy}
                  label="Passphrase"
                  mode="outlined"
                  onChangeText={setPassphrase}
                  secureTextEntry
                  value={passphrase}
                />
                {selected.replacesData ? (
                  <>
                    <Text style={styles.danger} variant="bodyMedium">
                      This permanently replaces everything in the app on this device. Type{" "}
                      {CONFIRMATION_WORD} to confirm.
                    </Text>
                    <TextInput
                      accessibilityLabel={`Type ${CONFIRMATION_WORD} to confirm`}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      disabled={isBusy}
                      label={`Type ${CONFIRMATION_WORD}`}
                      mode="outlined"
                      onChangeText={setConfirmation}
                      value={confirmation}
                    />
                  </>
                ) : null}
              </>
            ) : null}
            <HelperText type="error" visible={error !== null}>
              {error}
            </HelperText>
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button disabled={isBusy} onPress={onDismiss}>
            Cancel
          </Button>
          <Button
            disabled={!selected || passphrase.length === 0 || !isConfirmed || isBusy}
            loading={isBusy}
            mode="contained"
            onPress={() => selected && restore(selected)}
          >
            Restore
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

function createStyles(theme: FinanceTheme) {
  return StyleSheet.create({
    dialog: {
      borderRadius: theme.radius.lg,
      maxHeight: "92%"
    },
    content: {
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.md
    },
    danger: {
      color: theme.colors.error
    }
  });
}
