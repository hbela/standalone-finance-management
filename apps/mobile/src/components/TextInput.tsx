import React from "react";
import { TextInput as PaperTextInput, type TextInputProps } from "react-native-paper";

// Paper draws `label` as separate text and never connects it to the field, so a screen
// reader announces only "edit box". Use this wrapper instead of Paper's TextInput.
export function TextInput(props: TextInputProps) {
  const label = props.accessibilityLabel ?? (typeof props.label === "string" ? props.label : undefined);
  return (
    <PaperTextInput
      {...props}
      accessibilityLabel={label && props.error ? `${label}, invalid` : label}
    />
  );
}
