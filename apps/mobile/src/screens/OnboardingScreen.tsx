import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Button,
  Card,
  Divider,
  List,
  Text
} from "react-native-paper";

import { AddAccountDialog } from "../components/AddAccountDialog";
import { ImportCsvDialog } from "../components/ImportCsvDialog";
import { RestoreBackupDialog } from "../components/RestoreBackupDialog";
import { Screen } from "../components/Screen";
import { SectionTitle } from "../components/SectionTitle";
import { banks } from "../data/mockFinance";
import type { Bank } from "../data/types";
import { isWebFallbackStorageEnabled } from "../db/webFallbackStore";
import { useFinance } from "../state/FinanceContext";
import { useFinanceTheme, type FinanceTheme } from "../theme";

const setupSteps = [
  "Set country, currency, and locale in Settings",
  "Select local bank",
  "Import statement or add account"
];

export function OnboardingScreen() {
  const theme = useFinanceTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const { accounts, isLoading, liabilities, settings, transactions } = useFinance();
  const country = settings.country;
  const currency = settings.baseCurrency;
  const [addAccountVisible, setAddAccountVisible] = useState(false);
  const [importCsvVisible, setImportCsvVisible] = useState(false);
  const [restoreVisible, setRestoreVisible] = useState(false);
  const [selectedBank, setSelectedBank] = useState<Bank | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | undefined>();
  const canRestore =
    !isWebFallbackStorageEnabled() &&
    !isLoading &&
    accounts.length === 0 &&
    transactions.length === 0 &&
    liabilities.length === 0;
  const countryName = country === "HU" ? "Hungary" : "France";
  const availableBanks = banks.filter((bank) => bank.country === countryName);
  const defaultCurrency = selectedBank?.supportedCurrencies[0] ?? currency;

  const openManualAccount = (bank: Bank) => {
    setSelectedBank(bank);
    setSelectedAccountId(undefined);
    setAddAccountVisible(true);
  };

  const openCsvImport = (bank: Bank) => {
    const existingAccount = accounts.find((account) => account.bankId === bank.id);
    setSelectedBank(bank);
    setSelectedAccountId(existingAccount?.id);

    if (existingAccount) {
      setImportCsvVisible(true);
      return;
    }

    setAddAccountVisible(true);
  };

  return (
    <Screen>
      <Card mode="contained" style={styles.hero}>
        <Card.Content style={styles.heroContent}>
          <Text variant="labelLarge" style={styles.heroLabel}>
            First launch setup
          </Text>
          <Text variant="headlineSmall" style={styles.heroTitle}>
            Connect a bank to populate your dashboard.
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            Country, base currency, and locale live in Settings. Connect a bank below with CSV import or manual entry.
          </Text>
          {canRestore ? (
            <Button icon="backup-restore" mode="outlined" onPress={() => setRestoreVisible(true)}>
              Restore from backup
            </Button>
          ) : null}
        </Card.Content>
      </Card>

      <SectionTitle title="Local Bank" action="Manual MVP" />
      <Card mode="contained" style={styles.card}>
        {availableBanks.map((bank, index) => (
          <View key={bank.id}>
            <List.Item
              title={bank.name}
              description={`${bank.supportedCurrencies.join(", ")} accounts`}
              left={(props) => <List.Icon {...props} icon="bank-check" />}
              right={() => (
                <View style={styles.bankMethods}>
                  <Button compact mode="outlined" icon="file-upload-outline" onPress={() => openCsvImport(bank)}>
                    CSV
                  </Button>
                  <Button compact mode="outlined" icon="pencil" onPress={() => openManualAccount(bank)}>
                    Manual
                  </Button>
                </View>
              )}
            />
            {index < availableBanks.length - 1 ? <Divider /> : null}
          </View>
        ))}
      </Card>

      <SectionTitle title="Setup progress" />
      <Card mode="contained" style={styles.card}>
        {setupSteps.map((step, index) => (
          <View key={step}>
            <List.Item
              title={step}
              left={(props) => (
                <List.Icon {...props} icon={index < 2 ? "check-circle" : "circle-outline"} />
              )}
            />
            {index < setupSteps.length - 1 ? <Divider /> : null}
          </View>
        ))}
      </Card>
      <AddAccountDialog
        visible={addAccountVisible}
        onDismiss={() => setAddAccountVisible(false)}
        initialBankId={selectedBank?.id}
        initialCurrency={defaultCurrency}
        initialName={selectedBank ? `${selectedBank.name} account` : "Manual account"}
        initialSource="local_bank"
      />
      <ImportCsvDialog
        visible={importCsvVisible}
        onDismiss={() => setImportCsvVisible(false)}
        initialAccountId={selectedAccountId}
      />
      <RestoreBackupDialog
        visible={restoreVisible}
        onDismiss={() => setRestoreVisible(false)}
        onRestored={() => undefined}
      />
    </Screen>
  );
}

function createStyles(theme: FinanceTheme) {
  return StyleSheet.create({
  hero: {
    backgroundColor: theme.colors.tertiaryContainer,
    borderRadius: theme.radius.lg
  },
  heroContent: {
    gap: theme.spacing.sm
  },
  heroLabel: {
    color: theme.colors.onTertiaryContainer
  },
  heroTitle: {
    color: theme.colors.onTertiaryContainer,
    fontWeight: "800"
  },
  muted: {
    color: theme.colors.onSurfaceVariant
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg
  },
  bankMethods: {
    alignItems: "flex-end",
    gap: theme.spacing.xs,
    justifyContent: "center"
  },
});
}
