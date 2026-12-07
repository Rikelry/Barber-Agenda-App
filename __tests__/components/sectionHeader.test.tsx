import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { SectionHeader } from "@/view/components/home/SectionHeader";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("SectionHeader", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o título como cabeçalho de seção", async () => {
    await comTema(<SectionHeader title="Barbearias em destaque" />);

    expect(
      screen.getByRole("header", { name: "Barbearias em destaque" }),
    ).toBeTruthy();
  });

  it("sem onSeeAll não mostra a ação 'Ver todas'", async () => {
    await comTema(<SectionHeader title="Barbearias em destaque" />);

    expect(screen.queryByText("Ver todas")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("tocar em 'Ver todas' dispara onSeeAll", async () => {
    const aoVerTodas = jest.fn();
    await comTema(
      <SectionHeader
        title="Barbearias em destaque"
        onSeeAll={aoVerTodas}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Ver todas" }));

    expect(aoVerTodas).toHaveBeenCalledTimes(1);
  });
});
