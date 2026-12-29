import React from "react";
import { SegmentedButtons as PaperSegmentedButtons } from "react-native-paper";

type Option = { label: string; value: string };

type SegmentedButtonsProps = {
  buttons: Option[];
  // Spoken before each option, because "Fixed, button" alone does not say what it sets.
  groupLabel: string;
  onValueChange: (value: string) => void;
  value: string;
};

export function SegmentedButtons({ buttons, groupLabel, onValueChange, value }: SegmentedButtonsProps) {
  return (
    <PaperSegmentedButtons
      buttons={buttons.map((button) => ({
        ...button,
        accessibilityLabel: `${groupLabel}: ${button.label}`
      }))}
      onValueChange={onValueChange}
      value={value}
    />
  );
}
