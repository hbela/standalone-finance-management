import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Card, PaperProvider, Text } from "react-native-paper";

import { financeLightTheme } from "../theme";
import { HelperText } from "./HelperText";
import { InfoChip } from "./InfoChip";
import { LabeledCheckbox } from "./LabeledCheckbox";
import { PressableCard } from "./PressableCard";
import { SegmentedButtons } from "./SegmentedButtons";
import { TextInput } from "./TextInput";

const fs = require("fs") as typeof import("fs");
const path = require("path") as typeof import("path");

const renderUi = (ui: React.ReactElement) =>
  render(
    <PaperProvider settings={{ icon: () => null }} theme={financeLightTheme}>
      {ui}
    </PaperProvider>
  );

describe("accessible wrappers", () => {
  it("names text fields after their visible label and flags invalid ones", () => {
    renderUi(
      <>
        <TextInput label="Amount" value="12" />
        <TextInput error label="Merchant" value="" />
      </>
    );
    expect(screen.getByLabelText("Amount").props.value).toBe("12");
    expect(screen.getByLabelText("Merchant, invalid")).toBeTruthy();
  });

  it("exposes a checkbox with its name and state", () => {
    const onChange = jest.fn();
    renderUi(<LabeledCheckbox checked label="Recurring" onChange={onChange} />);
    fireEvent.press(screen.getByRole("checkbox", { checked: true, name: "Recurring" }));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it("says what a segmented option sets", () => {
    const onValueChange = jest.fn();
    renderUi(
      <SegmentedButtons
        buttons={[
          { label: "EUR", value: "EUR" },
          { label: "HUF", value: "HUF" }
        ]}
        groupLabel="Currency"
        onValueChange={onValueChange}
        value="EUR"
      />
    );
    expect(screen.getByLabelText("Currency: EUR").props.accessibilityState.checked).toBe(true);
    fireEvent.press(screen.getByLabelText("Currency: HUF"));
    expect(onValueChange).toHaveBeenCalledWith("HUF");
  });

  it("does not present information chips as buttons", () => {
    renderUi(<InfoChip>Recurring</InfoChip>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("presents a pressable card as one labelled button", () => {
    const onPress = jest.fn();
    renderUi(
      <PressableCard accessibilityLabel="Home loan, 5% interest" onPress={onPress} selected>
        <Card.Content>
          <Text>Home loan</Text>
        </Card.Content>
      </PressableCard>
    );
    fireEvent.press(screen.getByRole("button", { name: "Home loan, 5% interest", selected: true }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("keeps hidden helper text away from screen readers", () => {
    renderUi(<HelperText type="info" visible={false}>Not relevant yet</HelperText>);
    expect(screen.queryByText("Not relevant yet", { includeHiddenElements: false })).toBeNull();
  });
});

describe("accessibility conventions", () => {
  const root = path.resolve(__dirname, "..");
  const sources = ["components", "screens"].flatMap((dir) =>
    fs
      .readdirSync(path.join(root, dir))
      .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))
      .map((name) => ({ name, text: fs.readFileSync(path.join(root, dir, name), "utf8") }))
  );

  it("uses the wrappers instead of the unlabelled Paper originals", () => {
    const wrapped = ["TextInput", "HelperText", "SegmentedButtons"];
    const violations = sources.flatMap(({ name, text }) => {
      const imports = text.match(/import \{([^}]*)\} from "react-native-paper"/)?.[1].split(",") ?? [];
      return imports
        .map((entry) => entry.trim())
        .filter((entry) => wrapped.includes(entry) || (entry === "Checkbox" && name !== "LabeledCheckbox.tsx"))
        .map((entry) => `${name} imports ${entry} from react-native-paper`);
    });
    expect(violations).toEqual([]);
  });

  it("labels every icon-only button", () => {
    const unlabelled = sources.flatMap(({ name, text }) =>
      (text.match(/<IconButton\b[\s\S]*?\/>/g) ?? [])
        .filter((element) => !element.includes("accessibilityLabel"))
        .map(() => name)
    );
    expect(unlabelled).toEqual([]);
  });
});
