import React, { useEffect } from "react";
import { AccessibilityInfo, Platform, StyleSheet } from "react-native";
import { ActivityIndicator, Card, Text } from "react-native-paper";

import { useFinanceTheme, type FinanceTheme } from "../theme";

type StateCardProps = {
  title: string;
  detail: string;
  loading?: boolean;
  tone?: "default" | "error" | "warning";
};

export function StateCard({ title, detail, loading = false, tone = "default" }: StateCardProps) {
  const theme = useFinanceTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    // iOS has no live regions, so announce failures explicitly there.
    if (tone === "error" && Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibility(`${title}. ${detail}`);
    }
  }, [detail, title, tone]);

  return (
    <Card
      mode="contained"
      style={[
        styles.card,
        tone === "error" ? styles.errorCard : null,
        tone === "warning" ? styles.warningCard : null
      ]}
    >
      <Card.Content
        accessible
        accessibilityLiveRegion={tone === "default" && !loading ? "none" : "polite"}
        style={styles.content}
      >
        {loading ? <ActivityIndicator /> : null}
        <Text
          variant="titleSmall"
          style={[
            styles.title,
            tone === "error" ? styles.errorTitle : null,
            tone === "warning" ? styles.warningTitle : null
          ]}
        >
          {title}
        </Text>
        <Text
          variant="bodySmall"
          style={[
            styles.detail,
            tone === "error" ? styles.errorDetail : null,
            tone === "warning" ? styles.warningDetail : null
          ]}
        >
          {detail}
        </Text>
      </Card.Content>
    </Card>
  );
}

function createStyles(theme: FinanceTheme) {
  return StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg
  },
  content: {
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.lg
  },
  detail: {
    color: theme.colors.onSurfaceVariant,
    textAlign: "center"
  },
  errorCard: {
    backgroundColor: theme.colors.errorContainer
  },
  errorDetail: {
    color: theme.colors.onErrorContainer
  },
  warningDetail: {
    color: theme.colors.onTertiaryContainer
  },
  errorTitle: {
    color: theme.colors.onErrorContainer,
    textAlign: "center"
  },
  warningCard: {
    backgroundColor: theme.colors.tertiaryContainer
  },
  warningTitle: {
    color: theme.colors.onTertiaryContainer,
    fontWeight: "700",
    textAlign: "center"
  },
  title: {
    color: theme.colors.onSurface,
    fontWeight: "700",
    textAlign: "center"
  }
});
}
