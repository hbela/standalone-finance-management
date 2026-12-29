import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Card, Text } from "react-native-paper";

import { HelperText } from "./HelperText";
import { isWebFallbackStorageEnabled } from "../db/webFallbackStore";
import { useFinanceTheme, type FinanceTheme } from "../theme";
import { ExportBackupDialog } from "./ExportBackupDialog";
import { RestoreBackupDialog } from "./RestoreBackupDialog";
import { SectionTitle } from "./SectionTitle";

export function BackupSection() {
  const theme = useFinanceTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const [openDialog, setOpenDialog] = useState<"export" | "restore" | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const isAvailable = !isWebFallbackStorageEnabled();

  return (
    <>
      <SectionTitle title="Backup & restore" />
      <Card mode="contained" style={styles.card}>
        <Card.Content style={styles.content}>
          <Text variant="bodyMedium">
            {isAvailable
              ? "Your data exists only on this phone. Save an encrypted backup somewhere else so you can recover it if the phone is lost."
              : "Encrypted backups are available in the mobile app."}
          </Text>
          {isAvailable ? (
            <View style={styles.actionRow}>
              <Button icon="lock-outline" mode="contained" onPress={() => setOpenDialog("export")}>
                Export encrypted backup
              </Button>
              <Button icon="backup-restore" mode="outlined" onPress={() => setOpenDialog("restore")}>
                Restore from backup
              </Button>
            </View>
          ) : null}
          <HelperText accessibilityLiveRegion="polite" type="info" visible={status !== null}>
            {status}
          </HelperText>
        </Card.Content>
      </Card>
      <ExportBackupDialog
        visible={openDialog === "export"}
        onDismiss={() => setOpenDialog(null)}
        // The share sheet does not report whether the file was really saved.
        onExported={() => setStatus("Backup created. Check that the file arrived where you sent it.")}
      />
      <RestoreBackupDialog
        visible={openDialog === "restore"}
        onDismiss={() => setOpenDialog(null)}
        onRestored={(createdAt) =>
          setStatus(`Restored the backup from ${new Date(createdAt).toLocaleString()}.`)
        }
      />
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
      gap: theme.spacing.md
    },
    actionRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: theme.spacing.sm
    }
  });
}
