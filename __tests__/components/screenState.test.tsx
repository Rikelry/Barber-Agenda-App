import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { ScreenState } from "@/view/components/screenState";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: React.ReactElement) => render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("ScreenState carregando", () => {
  it("por padrão mostra o esqueleto, sem indicador circular", async () => {
    await comTema(<ScreenState status="loading" loadingLabel="Carregando barbearias" emptyTitle="" />);
    const carregando = screen.getByLabelText("Carregando barbearias");
    expect(carregando.props.accessibilityRole).toBe("progressbar");
    expect(screen.queryByTestId("screen-state-spinner")).toBeNull();
  });

  it("com spinner mostra o indicador circular e continua acessível", async () => {
    await comTema(<ScreenState status="loading" loadingVariant="spinner" loadingLabel="Carregando seu portfólio" emptyTitle="" />);
    const carregando = screen.getByLabelText("Carregando seu portfólio");
    expect(carregando.props.accessibilityRole).toBe("progressbar");
    expect(carregando.props.accessibilityState).toEqual({ busy: true });
    expect(screen.getByTestId("screen-state-spinner")).toBeTruthy();
  });
});
