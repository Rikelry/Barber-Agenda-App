// jest.mock de "react-native-safe-area-context": não há SafeAreaProvider nos testes,
// então devolvemos insets fixos para o rodapé do formulário renderizar.
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { Button } from "@/view/components/button";
import { FormScreen } from "@/view/components/formScreen/FormScreen";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("FormScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o conteúdo e a ação principal", async () => {
    await comTema(
      <FormScreen footer={<Text>Salvar</Text>}>
        <Text>Nome da barbearia</Text>
      </FormScreen>,
    );

    expect(screen.getByText("Nome da barbearia")).toBeTruthy();
    expect(screen.getByText("Salvar")).toBeTruthy();
  });

  it("permite tocar na ação principal do rodapé", async () => {
    const aoSalvar = jest.fn();
    await comTema(
      <FormScreen footer={<Button onPress={aoSalvar}>Salvar</Button>}>
        <Text>Nome da barbearia</Text>
      </FormScreen>,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    expect(aoSalvar).toHaveBeenCalledTimes(1);
  });
});
