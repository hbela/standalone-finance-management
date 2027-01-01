import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaperProvider } from "react-native-paper";

import { deleteAllData } from "../services/deleteAllData";
import { financeLightTheme } from "../theme";
import { DeleteDataSection } from "./DeleteDataSection";

jest.mock("../services/deleteAllData", () => ({ deleteAllData: jest.fn() }));
jest.mock("../state/FinanceContext", () => ({
  sqliteFinanceQueryKeys: { root: ["sqlite-finance"] }
}));

const onDeleted = jest.fn();
const confirmButton = () => screen.getByLabelText("Permanently delete all data");

function openDialog() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PaperProvider settings={{ icon: () => null }} theme={financeLightTheme}>
        <DeleteDataSection onDeleted={onDeleted} />
      </PaperProvider>
    </QueryClientProvider>
  );
  fireEvent.press(screen.getByRole("button", { name: "Delete all data" }));
}

describe("DeleteDataSection", () => {
  beforeEach(() => jest.clearAllMocks());

  it("deletes only after the typed confirmation", async () => {
    openDialog();
    fireEvent.press(confirmButton());
    fireEvent.changeText(screen.getByLabelText("Type DELETE to confirm"), "delet");
    fireEvent.press(confirmButton());
    expect(deleteAllData).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByLabelText("Type DELETE to confirm"), "delete");
    fireEvent.press(confirmButton());
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(deleteAllData).toHaveBeenCalledTimes(1);
  });

  it("reports a failure instead of claiming success", async () => {
    (deleteAllData as jest.Mock).mockRejectedValueOnce(new Error("locked"));
    openDialog();
    fireEvent.changeText(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    fireEvent.press(confirmButton());
    await screen.findByText(/Not everything could be deleted/);
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
