import React from "react";
import { StyleSheet } from "react-native";
import { Checkbox } from "react-native-paper";

type LabeledCheckboxProps = {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
};

// One control: the whole row is tappable and announced as "<label>, checkbox, checked".
export function LabeledCheckbox({ checked, label, onChange }: LabeledCheckboxProps) {
  return (
    <Checkbox.Item
      label={label}
      labelStyle={styles.label}
      labelVariant="bodyMedium"
      mode="android"
      onPress={() => onChange(!checked)}
      position="leading"
      status={checked ? "checked" : "unchecked"}
      style={styles.row}
    />
  );
}

const styles = StyleSheet.create({
  label: {
    textAlign: "left"
  },
  row: {
    gap: 6,
    paddingHorizontal: 0,
    paddingVertical: 6
  }
});
