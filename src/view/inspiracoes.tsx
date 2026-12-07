// Inspirações ("Ver todas" ou categoria do carrossel do Início) e Trabalhos da equipe
// ("Ver todos" do detalhe da barbearia): grade de fotos com filtro por categoria de serviço.

import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { ServiceCategory } from "@/model/entities/highlight";
import { CategoryChip } from "@/view/components/home";
import { PortfolioGrid } from "@/view/components/portfolioGrid";
import { ScreenHeader } from "@/view/components/screenHeader";
import { ScreenState } from "@/view/components/screenState";
import { PhotoGridScreenSkeleton } from "@/view/components/skeleton";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { useInspiracoesViewModel } from "@/viewmodel/useInspiracoesViewModel";

const CATEGORIAS: { valor: ServiceCategory | null; rotulo: string }[] = [
  { valor: null, rotulo: "Tudo" },
  { valor: "cabelo", rotulo: "Cabelo" },
  { valor: "barba", rotulo: "Barba" },
  { valor: "combo", rotulo: "Combo" },
  { valor: "sobrancelha", rotulo: "Sobrancelha" },
];

const Inspiracoes = () => {
  const [state, actions] = useInspiracoesViewModel();
  const { theme } = useDesignSystem();
  const { colors, spacing } = theme;
  const categoriaAtiva = state.category ? CATEGORIAS.find((c) => c.valor === state.category) : undefined;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={state.title} onBack={actions.goBack} />

      {state.showCategoryFilter ? (
        <View style={{ paddingBottom: spacing.sm }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1, paddingHorizontal: spacing.lg, gap: spacing.sm, alignItems: "center" }}
            accessibilityLabel="Filtrar inspirações por categoria de serviço"
          >
            {CATEGORIAS.map((c) => (
              <CategoryChip
                key={c.rotulo}
                label={c.rotulo}
                selected={state.category === c.valor}
                onPress={() => actions.selectCategory(c.valor)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md }}>
        {state.status !== "content" ? (
          <ScreenState
            status={state.status}
            loadingLabel="Carregando as inspirações"
            loadingSkeleton={<PhotoGridScreenSkeleton />}
            errorMessage={state.errorMessage}
            onRetry={actions.retry}
            emptyTitle={
              categoriaAtiva
                ? `Nenhuma imagem de ${categoriaAtiva.rotulo.toLowerCase()} ainda`
                : "Nenhuma inspiração ainda"
            }
            emptyMessage={
              categoriaAtiva
                ? "Quando barbearias ou profissionais cadastrarem fotos nessa categoria, elas aparecem aqui."
                : "Quando os profissionais destacarem cortes do portfólio, eles aparecem aqui."
            }
          />
        ) : (
          <>
            <Typography variant="bodyMedium" color="onSurfaceVariant">
              {state.subtitle}
            </Typography>
            <PortfolioGrid
              photos={state.photos}
              onOpen={(id) => {
                const foto = state.photos.find((f) => f.id === id);
                if (foto) actions.open(foto);
              }}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default Inspiracoes;
