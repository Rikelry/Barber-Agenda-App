// Moderação (só administradores), em três abas. Em análise (issue #30): cada card mostra a foto,
// o nome, o endereço, o telefone e o dono, com Recusar (pede o motivo num diálogo) e Aprovar.
// Denúncias (issue #47): o motivo e o relato do cliente, com Descartar e Moderar (aviso, bloqueio
// ou banimento). Bloqueadas: as bloqueadas e banidas, com Moderar para reativar.

import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/view/components/button";
import { Card } from "@/view/components/card";
import { Dialog } from "@/view/components/dialog";
import { SanctionDialog } from "@/view/components/sanctionDialog";
import { SegmentedButton } from "@/view/components/segmentedButton";
import { formatDayLabel, formatPhone } from "@/view/components/format";
import { ScreenHeader } from "@/view/components/screenHeader";
import { ScreenState } from "@/view/components/screenState";
import { Snackbar } from "@/view/components/snackbar";
import { TextField } from "@/view/components/textField";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Thumbnail } from "@/view/components/thumbnail";
import { Typography } from "@/view/components/typography";
import { componentSizes } from "@/view/theme";
import { useModeracaoViewModel, type ModeracaoAba } from "@/viewmodel/useModeracaoViewModel";

const VAZIO: Record<ModeracaoAba, { loading: string; title: string; message: string }> = {
  analise: {
    loading: "Carregando barbearias em análise",
    title: "Nenhuma barbearia esperando análise",
    message: "Quando alguém cadastrar uma barbearia, ela aparece aqui.",
  },
  denuncias: {
    loading: "Carregando denúncias",
    title: "Nenhuma denúncia aberta",
    message: "Quando um cliente denunciar uma barbearia, a denúncia aparece aqui.",
  },
  bloqueadas: {
    loading: "Carregando barbearias bloqueadas",
    title: "Nenhuma barbearia bloqueada ou banida",
    message: "As barbearias que você bloquear ou banir aparecem aqui para reativar.",
  },
};

const Moderacao = () => {
  const [state, actions] = useModeracaoViewModel();
  const { theme } = useDesignSystem();
  const { colors, spacing } = theme;
  const insets = useSafeAreaInsets();
  const recusando = state.rejecting !== null && state.decidingId === state.rejecting.id;
  const vazio = VAZIO[state.tab];

  // Foto e nome da barbearia; tocar abre a barbearia para conferir.
  const cabecalho = (b: { id: string; name: string; avatarUrl: string | null }, linhas: ReactNode) => (
    <Pressable
      onPress={() => actions.openBarbershop(b.id)}
      accessibilityRole="link"
      accessibilityLabel={b.name}
      accessibilityHint="Abre a barbearia"
      style={({ pressed }) => ({ flexDirection: "row", gap: spacing.lg, opacity: pressed ? 1 - theme.state.pressed : 1 })}
    >
      <Thumbnail
        uri={b.avatarUrl}
        label={`Foto de ${b.name}`}
        width={componentSizes.thumbnail.card}
        height={componentSizes.thumbnail.card}
        radius={theme.shapes.medium}
      />
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Typography variant="titleMedium" weight="700" accessibilityRole="header">
          {b.name}
        </Typography>
        {linhas}
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      <ScreenHeader title="Moderação" onBack={actions.goBack} />
      <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        <SegmentedButton
          accessibilityLabel="Mostrar na moderação"
          segments={[
            { value: "analise", label: "Novas" },
            { value: "denuncias", label: "Denúncias" },
            { value: "bloqueadas", label: "Bloqueadas" },
          ]}
          selected={state.tab}
          onSelect={actions.setTab}
        />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.huge, gap: spacing.md }}>
        {state.status !== "content" ? (
          <ScreenState
            status={state.status}
            loadingLabel={vazio.loading}
            errorMessage={state.errorMessage}
            onRetry={actions.retry}
            emptyTitle={vazio.title}
            emptyMessage={vazio.message}
          />
        ) : state.tab === "denuncias" ? (
          <>
            <Typography variant="bodyMedium" color="onSurfaceVariant">
              Abra a barbearia para conferir. Se a denúncia não proceder, descarte; se proceder, dê um aviso, bloqueie ou bana.
            </Typography>
            {state.reports.map((denuncia) => {
              const { barbershop } = denuncia;
              return (
                <Card key={denuncia.id} variant="outlined" style={{ gap: spacing.md }}>
                  {cabecalho(
                    barbershop,
                    <>
                      <Typography variant="bodyMedium" weight="700" color="error">
                        {denuncia.guidelineLabel}
                      </Typography>
                      {denuncia.description ? (
                        <Typography variant="bodyMedium" color="onSurfaceVariant">
                          {`"${denuncia.description}"`}
                        </Typography>
                      ) : null}
                    </>,
                  )}
                  <Typography variant="bodySmall" color="onSurfaceVariant">
                    {`Denunciada por ${denuncia.reporterEmail || "usuário removido"} · ${formatDayLabel(denuncia.reportedAt).toLowerCase()}`}
                  </Typography>
                  <Typography variant="bodySmall" color="onSurfaceVariant">
                    {`Dono: ${denuncia.ownerName || "sem nome"}${denuncia.ownerEmail ? ` · ${denuncia.ownerEmail}` : ""} · ${
                      denuncia.previousWarnings === 0
                        ? "nenhum aviso antes"
                        : denuncia.previousWarnings === 1
                          ? "1 aviso antes"
                          : `${denuncia.previousWarnings} avisos antes`
                    }`}
                  </Typography>
                  <View style={{ flexDirection: "row", gap: spacing.sm }}>
                    <Button
                      variant="outlined"
                      size="small"
                      style={{ flex: 1 }}
                      onPress={() => actions.discardReport(denuncia)}
                      disabled={state.decidingId === denuncia.id}
                      accessibilityLabel={`Descartar denúncia contra ${barbershop.name}`}
                    >
                      {state.decidingId === denuncia.id ? "Descartando..." : "Descartar"}
                    </Button>
                    <Button
                      variant="filled"
                      size="small"
                      style={{ flex: 1 }}
                      onPress={() => actions.moderate(barbershop)}
                      disabled={state.decidingId === denuncia.id}
                      accessibilityLabel={`Moderar ${barbershop.name}`}
                    >
                      Moderar
                    </Button>
                  </View>
                </Card>
              );
            })}
          </>
        ) : state.tab === "bloqueadas" ? (
          <>
            <Typography variant="bodyMedium" color="onSurfaceVariant">
              Bloqueadas e banidas não aparecem para os clientes nem recebem agendamentos.
            </Typography>
            {state.sanctioned.map((item) => {
              const { barbershop } = item;
              const banida = barbershop.moderationStatus === "banida";
              return (
                <Card key={barbershop.id} variant="outlined" style={{ gap: spacing.md }}>
                  {cabecalho(
                    barbershop,
                    <>
                      <Typography variant="labelLarge" color="error">
                        {banida ? "Banida" : "Bloqueada"}
                      </Typography>
                      {barbershop.rejectionReason ? (
                        <Typography variant="bodyMedium" color="onSurfaceVariant">
                          {barbershop.rejectionReason}
                        </Typography>
                      ) : null}
                    </>,
                  )}
                  <Typography variant="bodySmall" color="onSurfaceVariant">
                    {`Dono: ${item.ownerName || "sem nome"}${item.ownerEmail ? ` · ${item.ownerEmail}` : ""}`}
                  </Typography>
                  <Button
                    variant="outlined"
                    size="small"
                    onPress={() => actions.moderate(barbershop)}
                    accessibilityLabel={`Moderar ${barbershop.name}`}
                  >
                    Moderar
                  </Button>
                </Card>
              );
            })}
          </>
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

      <SanctionDialog
        visible={state.sanction.target !== null}
        barbershopName={state.sanction.target?.name ?? ""}
        actions={state.sanction.options}
        action={state.sanction.action}
        guidelines={state.sanction.guidelines}
        guideline={state.sanction.guideline}
        guidelineError={state.sanction.guidelineError}
        message={state.sanction.message}
        messageError={state.sanction.messageError}
        messageMaxLength={state.sanction.messageMaxLength}
        sending={state.sanction.sending}
        onSelectAction={actions.sanction.selectAction}
        onSelectGuideline={actions.sanction.selectGuideline}
        onChangeMessage={actions.sanction.setMessage}
        onDismiss={actions.sanction.dismiss}
        onConfirm={actions.sanction.confirm}
      />

      <Snackbar message={state.message} onDismiss={actions.dismissMessage} bottomOffset={insets.bottom} />
    </SafeAreaView>
  );
};

export default Moderacao;
