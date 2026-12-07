// Barbearias em análise (issue #30): só administradores. Cada card mostra a foto, o nome, o
// endereço, o telefone e o dono, com Recusar (pede o motivo num diálogo) e Aprovar.

import { ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/view/components/button";
import { Card } from "@/view/components/card";
import { Dialog } from "@/view/components/dialog";
import { formatDayLabel, formatPhone } from "@/view/components/format";
import { ScreenHeader } from "@/view/components/screenHeader";
import { ScreenState } from "@/view/components/screenState";
import { Snackbar } from "@/view/components/snackbar";
import { TextField } from "@/view/components/textField";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Thumbnail } from "@/view/components/thumbnail";
import { Typography } from "@/view/components/typography";
import { componentSizes } from "@/view/theme";
import { useModeracaoViewModel } from "@/viewmodel/useModeracaoViewModel";

const Moderacao = () => {
  const [state, actions] = useModeracaoViewModel();
  const { theme } = useDesignSystem();
  const { colors, spacing } = theme;
  const insets = useSafeAreaInsets();
  const recusando = state.rejecting !== null && state.decidingId === state.rejecting.id;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      <ScreenHeader title="Barbearias em análise" onBack={actions.goBack} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.huge, gap: spacing.md }}>
        {state.status !== "content" ? (
          <ScreenState
            status={state.status}
            loadingLabel="Carregando barbearias em análise"
            errorMessage={state.errorMessage}
            onRetry={actions.retry}
            emptyTitle="Nenhuma barbearia esperando análise"
            emptyMessage="Quando alguém cadastrar uma barbearia, ela aparece aqui."
          />
        ) : (
          <>
            <Typography variant="bodyMedium" color="onSurfaceVariant">
              Confira se a barbearia parece real e se o nome e a foto são adequados. Só as aprovadas aparecem para os clientes.
            </Typography>
            {state.items.map((item) => {
              const { barbershop } = item;
              const ocupado = state.decidingId === barbershop.id;
              return (
                <Card key={barbershop.id} variant="outlined" style={{ gap: spacing.md }}>
                  <View style={{ flexDirection: "row", gap: spacing.lg }}>
                    <Thumbnail
                      uri={barbershop.avatarUrl}
                      label={`Foto de ${barbershop.name}`}
                      width={componentSizes.thumbnail.card}
                      height={componentSizes.thumbnail.card}
                      radius={theme.shapes.medium}
                    />
                    <View style={{ flex: 1, gap: spacing.xs }}>
                      <Typography variant="titleMedium" weight="700" accessibilityRole="header">
                        {barbershop.name}
                      </Typography>
                      <Typography variant="bodyMedium" color="onSurfaceVariant">
                        {barbershop.address}
                      </Typography>
                      <Typography variant="bodyMedium" color="onSurfaceVariant">
                        {formatPhone(barbershop.phone)}
                      </Typography>
                    </View>
                  </View>
                  <Typography variant="bodySmall" color="onSurfaceVariant">
                    {`Dono: ${item.ownerName || "sem nome"}${item.ownerEmail ? ` · ${item.ownerEmail}` : ""} · enviada ${formatDayLabel(item.submittedAt).toLowerCase()}`}
                  </Typography>
                  <View style={{ flexDirection: "row", gap: spacing.sm }}>
                    <Button
                      variant="outlined"
                      size="small"
                      style={{ flex: 1 }}
                      onPress={() => actions.askReject(item)}
                      disabled={ocupado}
                      accessibilityLabel={`Recusar ${barbershop.name}`}
                    >
                      <Typography variant="labelLarge" color="error">
                        Recusar
                      </Typography>
                    </Button>
                    <Button
                      variant="filled"
                      size="small"
                      style={{ flex: 1 }}
                      onPress={() => actions.approve(item)}
                      disabled={ocupado}
                      accessibilityLabel={`Aprovar ${barbershop.name}`}
                    >
                      {ocupado && !state.rejecting ? "Aprovando..." : "Aprovar"}
                    </Button>
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </ScrollView>

      <Dialog
        visible={state.rejecting !== null}
        title="Recusar barbearia?"
        supportingText={`${state.rejecting?.name ?? ""} não vai aparecer para os clientes. O dono vê o motivo, corrige e envia de novo.`}
        onDismiss={actions.dismissReject}
        actions={
          <>
            <Button variant="text" size="small" onPress={actions.dismissReject} disabled={recusando}>
              Voltar
            </Button>
            <Button variant="text" size="small" onPress={actions.confirmReject} disabled={recusando} accessibilityLabel="Confirmar recusa">
              <Typography variant="labelLarge" color="error">
                {recusando ? "Recusando..." : "Recusar"}
              </Typography>
            </Button>
          </>
        }
      >
        <TextField
          floatingLabel
          label="Motivo"
          placeholder="Ex.: o nome não parece de uma barbearia"
          value={state.reason}
          onChangeText={actions.setReason}
          maxLength={state.reasonMaxLength}
          multiline
          errorText={state.reasonError ?? undefined}
          labelBackgroundColor={colors.surfaceContainerHigh}
        />
      </Dialog>

      <Snackbar message={state.message} onDismiss={actions.dismissMessage} bottomOffset={insets.bottom} />
    </SafeAreaView>
  );
};

export default Moderacao;
