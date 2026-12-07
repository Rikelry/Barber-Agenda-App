// Foto do portfólio (canvas de telas): a foto grande, legenda, serviço e quem fez. Quem publicou e
// o dono da barbearia veem Excluir; os demais, Denunciar (política de conteúdo do Google Play).
// As duas ações pedem confirmação no próprio rodapé.

import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/view/components/button";
import { ScreenHeader } from "@/view/components/screenHeader";
import { ScreenState } from "@/view/components/screenState";
import { PhotoSkeleton } from "@/view/components/skeleton";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Thumbnail } from "@/view/components/thumbnail";
import { Typography } from "@/view/components/typography";
import { componentSizes } from "@/view/theme";
import { useFotoPortfolioViewModel } from "@/viewmodel/useFotoPortfolioViewModel";

const FotoPortfolio = () => {
  const [state, actions] = useFotoPortfolioViewModel();
  const { theme } = useDesignSystem();
  const { colors, spacing } = theme;
  const foto = state.photo;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title="Foto" onBack={actions.goBack} />
      {!foto ? (
        <View style={{ padding: spacing.lg }}>
          <ScreenState
            status={state.status === "content" ? "error" : state.status}
            loadingLabel="Carregando foto"
            loadingSkeleton={<PhotoSkeleton />}
            errorMessage={state.errorMessage}
            onRetry={actions.retry}
            emptyTitle=""
          />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md }}>
            <Thumbnail
              uri={foto.imageUrl}
              label={foto.caption ?? "Foto do portfólio"}
              width="100%"
              height={componentSizes.portfolio.previewHeight * 1.5}
              radius={theme.shapes.large}
            />
            <Typography variant="titleLarge" weight="500" accessibilityRole="header">
              {foto.caption ?? "Corte"}
            </Typography>
            <Typography variant="bodyMedium" color="onSurfaceVariant">
              {[foto.serviceName, foto.professionalName ? `por ${foto.professionalName}` : null].filter(Boolean).join(" · ")}
            </Typography>
            {state.errorMessage ? (
              <Typography variant="bodyMedium" color="error" accessibilityLiveRegion="polite">
                {state.errorMessage}
              </Typography>
            ) : null}
          </ScrollView>
          {state.canRemove ? (
            <View style={{ padding: spacing.lg, gap: spacing.sm }}>
              {state.confirmingRemove ? (
                <View style={{ gap: spacing.sm }} accessibilityLiveRegion="polite">
                  <Typography variant="bodyMedium" weight="700">
                    {state.mine ? "Excluir esta foto do portfólio?" : "Excluir esta foto da equipe?"}
                  </Typography>
                  <View style={{ flexDirection: "row", gap: spacing.sm }}>
                    <Button variant="outlined" size="small" style={{ flex: 1 }} onPress={actions.dismissRemove}>
                      Voltar
                    </Button>
                    <Button
                      variant="filled"
                      size="small"
                      style={{ flex: 1, backgroundColor: colors.error }}
                      onPress={actions.confirmRemove}
                      disabled={state.removing}
                    >
                      <Typography variant="labelLarge" color="onError">
                        {state.removing ? "Excluindo..." : "Sim, excluir"}
                      </Typography>
                    </Button>
                  </View>
                </View>
              ) : (
                <Button variant="outlined" size="medium" fullWidth onPress={actions.askRemove} style={{ borderColor: colors.error }}>
                  <Typography variant="labelLarge" color="error">
                    Excluir foto
                  </Typography>
                </Button>
              )}
            </View>
          ) : null}
          {state.canReport ? (
            <View style={{ padding: spacing.lg, gap: spacing.sm }}>
              {state.reported ? (
                <Typography variant="bodyMedium" color="onSurfaceVariant" accessibilityLiveRegion="polite">
                  Denúncia enviada. A equipe do Barber Agenda vai analisar esta foto. Obrigado por avisar.
                </Typography>
              ) : state.confirmingReport ? (
                <View style={{ gap: spacing.sm }} accessibilityLiveRegion="polite">
                  <Typography variant="bodyMedium" weight="700">
                    Denunciar esta foto?
                  </Typography>
                  <Typography variant="bodyMedium" color="onSurfaceVariant">
                    A equipe do Barber Agenda analisa e remove fotos impróprias ou publicadas sem autorização.
                  </Typography>
                  <View style={{ flexDirection: "row", gap: spacing.sm }}>
                    <Button variant="outlined" size="small" style={{ flex: 1 }} onPress={actions.dismissReport}>
                      Voltar
                    </Button>
                    <Button
                      variant="filled"
                      size="small"
                      style={{ flex: 1, backgroundColor: colors.error }}
                      onPress={actions.confirmReport}
                      disabled={state.reporting}
                    >
                      <Typography variant="labelLarge" color="onError">
                        {state.reporting ? "Enviando..." : "Denunciar"}
                      </Typography>
                    </Button>
                  </View>
                </View>
              ) : (
                <Button variant="text" size="medium" fullWidth onPress={actions.askReport} accessibilityLabel="Denunciar esta foto">
                  Denunciar foto
                </Button>
              )}
            </View>
          ) : null}
        </>
      )}
    </SafeAreaView>
  );
};

export default FotoPortfolio;
