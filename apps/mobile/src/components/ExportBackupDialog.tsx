import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { Button, Dialog, Portal, Text } from "react-native-paper";

import { HelperText } from "./HelperText";
import { TextInput } from "./TextInput";
import { ensureMirrorDatabaseReady } from "../db/client";
import { exportEncryptedBackup } from "../services/export";
import { shareBackupFile } from "../services/export/backupFiles";
import {
  MIN_PASSPHRASE_LENGTH,
  normalizePassphrase,
  ratePassphrase,
  type PassphraseStrength
} from "../services/export/passphrase";
import { useFinanceTheme, type FinanceTheme } from "../theme";
import { describeBackupError, letSpinnerRender } from "./backupUi";

type ExportBackupDialogProps = {
  visible: boolean;
  onDismiss: () => void;
  onExported: () => void;
};

const strengthHints: Record<PassphraseStrength, string> = {
  too_short: `Use at least ${MIN_PASSPHRASE_LENGTH} characters. Several unrelated words work well.`,
  weak: "Strength: weak. Add more words to make it harder to guess.",
  fair: "Strength: fair. One more word would make it stronger.",
  strong: "Strength: strong."
};

export function ExportBackupDialog({ visible, onDismiss, onExported }: ExportBackupDialogProps) {
  const theme = useFinanceTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const [passphrase, setPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const strength = ratePassphrase(passphrase);
  const matches = normalizePassphrase(passphrase) === normalizePassphrase(confirmation);

  useEffect(() => {
    // Clears on close as well, so the passphrase does not outlive the dialog.
    setPassphrase("");
    setConfirmation("");
    setError(null);
  }, [visible]);

  const createBackup = async () => {
    setIsBusy(true);
    setError(null);
    try {
      await letSpinnerRender();
      const now = new Date();
      const bytes = await exportEncryptedBackup({
        db: await ensureMirrorDatabaseReady(),
        passphrase,
        now: now.getTime()
      });
      await shareBackupFile(bytes, now);
      onExported();
      onDismiss();
    } catch (caught) {
      setError(describeBackupError(caught, "The backup could not be created."));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Portal>
      <Dialog visible={visible} dismissable={!isBusy} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>Export encrypted backup</Dialog.Title>
        <Dialog.ScrollArea>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text variant="bodyMedium">
              This file is encrypted with a passphrase you choose. If you lose the passphrase, the
              backup cannot be restored. We cannot recover it for you.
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
            <HelperText type="info" visible>
              {strengthHints[strength]}
            </HelperText>
            <TextInput
              accessibilityLabel="Repeat backup passphrase"
              autoCapitalize="none"
              autoCorrect={false}
              disabled={isBusy}
              error={confirmation.length > 0 && !matches}
              label="Repeat passphrase"
              mode="outlined"
              onChangeText={setConfirmation}
              secureTextEntry
              value={confirmation}
            />
            <HelperText type="error" visible={confirmation.length > 0 && !matches}>
              The passphrases do not match.
            </HelperText>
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
            disabled={strength === "too_short" || !matches || isBusy}
            loading={isBusy}
            mode="contained"
            onPress={createBackup}
          >
            Create backup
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
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.md
    }
  });
}
