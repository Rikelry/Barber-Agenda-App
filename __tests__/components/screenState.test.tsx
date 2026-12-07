import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { HomeSkeleton } from "@/view/components/home/HomeSkeleton";
import { ScreenState } from "@/view/components/screenState";
import {
    AgendaSkeleton,
    FormSkeleton,
    HeroSkeleton,
    ListSkeleton,
    PhotoGridScreenSkeleton,
    PhotoSkeleton,
    ProfileSkeleton,
} from "@/view/components/skeleton";
import { DesignSystemProvider } from "@/view/components/themeProvider";

const comTema = (ui: ReactElement) =>
  render(<DesignSystemProvider mode="light">{ui}</DesignSystemProvider>);

describe("ScreenState", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("mostra o rótulo de carregando no estado de carregamento", async () => {
    await comTema(
      <ScreenState
        status="loading"
        loadingLabel="Carregando agendamentos"
        emptyTitle="Nenhum agendamento"
      />,
    );

    expect(
      screen.getByRole("progressbar", { name: "Carregando agendamentos" }),
    ).toBeTruthy();
  });

  it("mostra o erro e permite tentar de novo", async () => {
    const aoTentar = jest.fn();
    await comTema(
      <ScreenState
        status="error"
        loadingLabel="Carregando agendamentos"
        errorMessage="Sem conexão com o servidor"
        onRetry={aoTentar}
        emptyTitle="Nenhum agendamento"
      />,
    );

    expect(screen.getByText("Não foi possível carregar")).toBeTruthy();
    expect(screen.getByText("Sem conexão com o servidor")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(aoTentar).toHaveBeenCalledTimes(1);
  });

  it("mostra o estado vazio com título e mensagem", async () => {
    await comTema(
      <ScreenState
        status="empty"
        loadingLabel="Carregando agendamentos"
        emptyTitle="Nenhum agendamento"
        emptyMessage="Marque seu primeiro horário"
      />,
    );

    expect(screen.getByText("Nenhum agendamento")).toBeTruthy();
    expect(screen.getByText("Marque seu primeiro horário")).toBeTruthy();
  });
});

describe("ScreenState carregando", () => {
  it("por padrão mostra o esqueleto, sem indicador circular", async () => {
    await comTema(
      <ScreenState status="loading" loadingLabel="Carregando barbearias" emptyTitle="" />,
    );
    const carregando = screen.getByLabelText("Carregando barbearias");
    expect(carregando.props.accessibilityRole).toBe("progressbar");
    expect(screen.queryByTestId("screen-state-spinner")).toBeNull();
  });

  it("com spinner mostra o indicador circular e continua acessível", async () => {
    await comTema(
      <ScreenState
        status="loading"
        loadingVariant="spinner"
        loadingLabel="Carregando seu portfólio"
        emptyTitle=""
      />,
    );
    const carregando = screen.getByLabelText("Carregando seu portfólio");
    expect(carregando.props.accessibilityRole).toBe("progressbar");
    expect(carregando.props.accessibilityState).toEqual({ busy: true });
    expect(screen.getByTestId("screen-state-spinner")).toBeTruthy();
  });
});

describe("ScreenState com esqueleto da tela", () => {
  it("usa o esqueleto passado e mantém o contêiner acessível", async () => {
    await comTema(
      <ScreenState
        status="loading"
        loadingLabel="Carregando o início"
        loadingSkeleton={<HomeSkeleton />}
        emptyTitle=""
      />,
    );
    const carregando = screen.getByLabelText("Carregando o início");
    expect(carregando.props.accessibilityRole).toBe("progressbar");
    expect(carregando.props.accessibilityState).toEqual({ busy: true });
  });

  it("o spinner tem prioridade sobre o esqueleto", async () => {
    await comTema(
      <ScreenState
        status="loading"
        loadingVariant="spinner"
        loadingSkeleton={<FormSkeleton />}
        loadingLabel="Carregando"
        emptyTitle=""
      />,
    );
    expect(screen.getByTestId("screen-state-spinner")).toBeTruthy();
  });

  it.each([
    ["lista", <ListSkeleton key="l" />],
    ["formulário", <FormSkeleton key="f" fields={3} />],
    ["grade de fotos", <PhotoGridScreenSkeleton key="g" />],
    ["perfil com menu", <ProfileSkeleton key="pm" below="menu" />],
    ["perfil com grade", <ProfileSkeleton key="pg" below="grid" />],
    ["detalhe com capa", <HeroSkeleton key="h" />],
    ["foto", <PhotoSkeleton key="p" />],
    ["agenda", <AgendaSkeleton key="a" />],
  ])("renderiza o esqueleto de %s sem nada acessível dentro", async (_, esqueleto) => {
    await comTema(
      <ScreenState status="loading" loadingLabel="Carregando" loadingSkeleton={esqueleto} emptyTitle="" />,
    );
    expect(screen.getByLabelText("Carregando")).toBeTruthy();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
