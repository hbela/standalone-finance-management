import React from "react";
import { Chip, type ChipProps } from "react-native-paper";

type InfoChipProps = Omit<ChipProps, "accessibilityRole" | "compact" | "onPress" | "selected">;

// Paper announces every Chip as a button. Use this for chips that only show information.
export function InfoChip(props: InfoChipProps) {
  return <Chip {...props} accessibilityRole="text" compact />;
}
