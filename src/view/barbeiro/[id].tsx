// Perfil do barbeiro: foto, especialidade, barbearia onde trabalha, contato e serviços.

import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Avatar } from "@/view/components/avatar";
import { Button } from "@/view/components/button";
import { Card } from "@/view/components/card";
import { Divider } from "@/view/components/divider";
import { formatDuration, formatPhone, formatPrice } from "@/view/components/format";
import { Icon } from "@/view/components/icon";
import { PortfolioGrid } from "@/view/components/portfolioGrid";
import { ScreenHeader } from "@/view/components/screenHeader";
import { ScreenState } from "@/view/components/screenState";
import { ProfileSkeleton } from "@/view/components/skeleton";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Thumbnail } from "@/view/components/thumbnail";
import { Typography } from "@/view/components/typography";
import { componentSizes } from "@/view/theme";
import { usePerfilBarbeiroViewModel } from "@/viewmodel/usePerfilBarbeiroViewModel";

const PerfilBarbeiro = () => {
  const [state, actions] = usePerfilBarbeiroViewModel();
  const { theme } = useDesignSystem();
  const { colors, spacing } = theme;
  const perfil = state.status === "content" ? state.profile : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <ScreenHeader title="Barbeiro" onBack={actions.goBack} />
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.xxl }}
    >
      {!perfil ? (
        <ScreenState
          status={state.status}
          loadingLabel="Carregando perfil do barbeiro"
          loadingSkeleton={<ProfileSkeleton below="grid" />}
          errorMessage={state.errorMessage}
          onRetry={actions.retry}
          emptyTitle="Barbeiro não encontrado"
        />
      ) : (
        <>
          <View style={{ alignItems: "center", gap: spacing.sm }}>
            <Avatar name={perfil.professional.name} uri={perfil.professional.avatarUrl} size="large" />
            <Typography variant="titleLarge" weight="500" align="center" accessibilityRole="header">
              {perfil.professional.name}
            </Typography>
            <View
              style={{
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
                borderRadius: theme.shapes.extraSmall,
                backgroundColor: colors.secondaryContainer,
              }}
            >
              <Typography variant="labelLarge" color="onSecondaryContainer">
                {perfil.professional.specialty ?? "Barbeiro"}
              </Typography>
            </View>
          </View>

          {state.photos.length > 0 && (
            <View style={{ gap: spacing.md }}>
              <Typography variant="titleMedium" accessibilityRole="header">
                Portfólio · {state.photos.length} {state.photos.length === 1 ? "foto" : "fotos"}
              </Typography>
              <PortfolioGrid photos={state.photos} onOpen={actions.openPhoto} />
            </View>
          )}

          <Button variant="filled" size="medium" fullWidth onPress={actions.openBarbershop}>
            {`Agendar com ${perfil.professional.name.split(" ")[0]}`}
          </Button>

          <View style={{ gap: spacing.md }}>
            <Typography variant="titleMedium" accessibilityRole="header">
              Onde atende
            </Typography>
            <Card
              variant="outlined"
              onPress={actions.openBarbershop}
              accessibilityLabel={`${perfil.barbershop.name}, ${perfil.barbershop.address}`}
              accessibilityHint="Abre os detalhes da barbearia"
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.lg }}>
                <Thumbnail
                  uri={perfil.barbershop.avatarUrl}
                  label={`Foto da ${perfil.barbershop.name}`}
                  width={componentSizes.thumbnail.card}
                  height={componentSizes.thumbnail.card}
                />
                <View style={{ flex: 1, gap: spacing.xs }}>
                  <Typography variant="titleSmall">{perfil.barbershop.name}</Typography>
                  <Typography variant="bodySmall" color="onSurfaceVariant" numberOfLines={2}>
                    {perfil.barbershop.address}
                  </Typography>
                </View>
                <Icon name="chevronRight" color={colors.onSurfaceVariant} />
              </View>
            </Card>
            <Typography variant="bodyMedium" color="onSurfaceVariant">
              Contato: {formatPhone(perfil.professional.phone)}
            </Typography>
          </View>

          <View style={{ gap: spacing.md }}>
            <Typography variant="titleMedium" accessibilityRole="header">
              Serviços
            </Typography>
            {perfil.services.length === 0 ? (
              <Typography variant="bodyMedium" color="onSurfaceVariant">
                A barbearia ainda não cadastrou serviços.
              </Typography>
            ) : (
              <Card variant="outlined">
                {perfil.services.map((servico, i) => (
                  <View key={servico.id}>
                    {i > 0 && <Divider />}
                    <View
                      accessible
                      accessibilityLabel={`${servico.name}, ${formatDuration(servico.durationMinutes)}, ${formatPrice(servico.price)}`}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: spacing.lg,
                        paddingVertical: spacing.md,
                      }}
                    >
                      <View style={{ flex: 1, gap: spacing.xs }}>
                        <Typography variant="titleSmall">{servico.name}</Typography>
                        <Typography variant="bodySmall" color="onSurfaceVariant">
                          {formatDuration(servico.durationMinutes)}
                        </Typography>
                      </View>
                      <Typography variant="titleMedium" color="primary">
                        {formatPrice(servico.price)}
                      </Typography>
                    </View>
                  </View>
                ))}
              </Card>
            )}
          </View>
        </>
      )}
    </ScrollView>
    </SafeAreaView>
  );
};

export default PerfilBarbeiro;
