import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Dialog, Portal, Text } from "react-native-paper";

import { deleteAllData } from "../services/deleteAllData";
import { sqliteFinanceQueryKeys } from "../state/FinanceContext";
import { useFinanceTheme, type FinanceTheme } from "../theme";
import { HelperText } from "./HelperText";
import { SectionTitle } from "./SectionTitle";
import { TextInput } from "./TextInput";

const CONFIRMATION_WORD = "DELETE";

export function DeleteDataSection({ onDeleted }: { onDeleted: () => void }) {
  const theme = useFinanceTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const queryClient = useQueryClient();
  // A bank sync still running would write its results back after the deletion.
  const isSyncing = useIsMutating() > 0;
  const [isOpen, setIsOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isConfirmed = confirmation.trim().toUpperCase() === CONFIRMATION_WORD;

  useEffect(() => {
    setConfirmation("");
    setError(null);
  }, [isOpen]);

  const confirmDeletion = async () => {
    setIsBusy(true);
    setError(null);
    try {
      await deleteAllData();
      await queryClient.invalidateQueries({ queryKey: sqliteFinanceQueryKeys.root });
      setIsDone(true);
      setIsOpen(false);
      onDeleted();
    } catch {
      setError("Not everything could be deleted. Please try again.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <SectionTitle title="Delete all data" />
      <Card mode="contained" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="bodyMedium">
            Erase all accounts, transactions, debts, categories, settings and bank connections from
            this device. Backup files you saved elsewhere are not affected.
          </Text>
          <Button
            disabled={isSyncing}
            icon="delete-outline"
            mode="outlined"
            onPress={() => {
              setIsDone(false);
              setIsOpen(true);
            }}
            textColor={theme.colors.error}
          >
            Delete all data
          </Button>
          <HelperText accessibilityLiveRegion="polite" type="info" visible={isDone || isSyncing}>
            {isSyncing ? "Available when the bank sync finishes." : "All data was deleted from this device."}
          </HelperText>
        </Card.Content>
      </Card>
      <Portal>
        <Dialog
          dismissable={!isBusy}
          onDismiss={() => setIsOpen(false)}
          style={styles.dialog}
          visible={isOpen}
        >
          <Dialog.Title>Delete all data?</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              <Text variant="bodyMedium">
                This cannot be undone. Without an encrypted backup, your data cannot be recovered.
              </Text>
              <Text style={styles.danger} variant="bodyMedium">
                Type {CONFIRMATION_WORD} to confirm.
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
              <HelperText type="error" visible={error !== null}>
                {error}
              </HelperText>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button disabled={isBusy} onPress={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              accessibilityLabel="Permanently delete all data"
              buttonColor={theme.colors.error}
              disabled={!isConfirmed || isBusy || isSyncing}
              loading={isBusy}
              mode="contained"
              onPress={confirmDeletion}
              textColor={theme.colors.onError}
            >
              Delete
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

function createStyles(theme: FinanceTheme) {
  return StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.lg
    },
    content: {
      gap: theme.spacing.md,
      paddingVertical: theme.spacing.sm
    },
    danger: {
      color: theme.colors.error
    },
    dialog: {
      borderRadius: theme.radius.lg,
      maxHeight: "92%"
    }
  });
}
