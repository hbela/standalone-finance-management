import React, { type ReactNode } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { Card } from "react-native-paper";

type PressableCardProps = {
  accessibilityLabel: string;
  children: ReactNode;
  onPress: () => void;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Paper's Card does not forward a role or label to its touch target. The label has to
// carry everything the card shows, because its contents are hidden as separate stops.
export function PressableCard({ accessibilityLabel, children, onPress, selected, style }: PressableCardProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
    >
      <Card importantForAccessibility="no-hide-descendants" mode="contained" style={style}>
        {children}
      </Card>
    </Pressable>
  );
}
