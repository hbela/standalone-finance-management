import React from "react";
import { HelperText as PaperHelperText } from "react-native-paper";

type HelperTextProps = React.ComponentProps<typeof PaperHelperText>;

// Paper hides helper text with opacity only, which leaves it readable to screen readers.
export function HelperText({ visible = true, ...props }: HelperTextProps) {
  return (
    <PaperHelperText
      accessibilityElementsHidden={!visible}
      accessibilityLiveRegion={props.type === "error" ? "polite" : "none"}
      importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
      {...props}
      visible={visible}
    />
  );
}
