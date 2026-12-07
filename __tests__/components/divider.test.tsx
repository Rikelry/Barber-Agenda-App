import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";
import type { ReactElement } from "react";

import { Divider } from "@/view/components/divider/Divider";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

// O Divider renderiza um único View sem texto nem papel de acessibilidade; o estilo da linha
// é a única saída observável, então lemos o nó raiz renderizado.
const estiloDoDivisor = () => {
  const no = screen.toJSON();
  const primeiro = Array.isArray(no) ? no[0] : no;
  return StyleSheet.flatten(primeiro?.props.style) as ViewStyle;
};

describe("Divider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("desenha uma linha horizontal fina de largura total por padrão", async () => {
    await comTema(<Divider />);

    const estilo = estiloDoDivisor();
    expect(estilo.height).toBe(StyleSheet.hairlineWidth);
    expect(estilo.width).toBe("100%");
  });

  it("desenha uma linha vertical quando orientation é vertical", async () => {
    await comTema(<Divider orientation="vertical" />);

    const estilo = estiloDoDivisor();
    expect(estilo.width).toBe(StyleSheet.hairlineWidth);
    expect(estilo.height).toBe("100%");
  });

  it("usa a cor informada na linha", async () => {
    await comTema(<Divider color="#123456" />);

    expect(estiloDoDivisor().backgroundColor).toBe("#123456");
  });
});
