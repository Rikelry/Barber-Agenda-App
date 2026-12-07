// Profissionais da barbearia: "Você também atende aqui?" para o dono passar a atender, a lista
// com editar e o formulário de novo profissional (padrão 5 de 05-padroes.md).

import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/view/components/avatar";
import { Button } from "@/view/components/button";
import { Card } from "@/view/components/card";
import { Dialog } from "@/view/components/dialog";
import { FAB, fabDimensions } from "@/view/components/fab";
import { formatPhone, maskPhone, PHONE_MASK_MAX_LENGTH } from "@/view/components/format";
import { Icon } from "@/view/components/icon";
import { IconButton } from "@/view/components/iconButton";
import { PasswordField } from "@/view/components/passwordField";
import { ScreenHeader } from "@/view/components/screenHeader";
import { ScreenState } from "@/view/components/screenState";
import { TextField } from "@/view/components/textField";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { useProfissionaisBarbeariaViewModel } from "@/viewmodel/useProfissionaisBarbeariaViewModel";

const ProfissionaisBarbearia = () => {
  const [state, actions] = useProfissionaisBarbeariaViewModel();
  const { theme } = useDesignSystem();
  const { colors, spacing } = theme;
  const insets = useSafeAreaInsets();
  const comFab = !state.editing && state.status === "content";
  const novo = state.editing === "novo";
  const { form, fieldErrors } = state;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      <ScreenHeader title="Profissionais" onBack={actions.goBack} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          contentContainerStyle={{
            padding: spacing.lg,
            gap: spacing.md,
            // A borda de baixo fica livre da barra de navegação e, com o FAB, o último item não fica atrás dele.
            paddingBottom: insets.bottom + spacing.lg + (comFab ? fabDimensions.medium.container + spacing.lg : 0),
          }}
          keyboardShouldPersistTaps="handled"
        >
          {state.status !== "content" ? (
            <ScreenState
              status={state.status}
              loadingLabel="Carregando profissionais"
              errorMessage={state.errorMessage}
              onRetry={actions.retry}
              emptyTitle=""
            />
          ) : null}
          {state.status === "content" && (state.canJoin || state.joinMessage) ? (
            <View
              style={{
                gap: spacing.md,
                padding: spacing.lg,
                borderRadius: theme.shapes.large,
                backgroundColor: colors.primaryContainer,
              }}
            >
              {state.canJoin ? (
                <>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                    <Icon name="scissors" size={spacing.xxl} color={colors.onPrimaryContainer} />
                    <View style={{ flex: 1 }}>
                      <Typography variant="titleMedium" weight="700" color="onPrimaryContainer">
                        Você também atende aqui?
                      </Typography>
                      <Typography variant="bodyMedium" color="onSurfaceVariant">
                        Entre na equipe com a sua conta: os clientes poderão agendar com você e você aprova os pedidos na sua agenda.
                      </Typography>
                    </View>
                  </View>
                  <Button variant="filled" size="small" onPress={actions.joinAsProfessional} disabled={state.joining}>
                    {state.joining ? "Entrando na equipe..." : "Eu também atendo aqui"}
                  </Button>
                </>
              ) : null}
              {state.joinMessage ? (
                <Typography variant="bodyMedium" color="onPrimaryContainer" accessibilityLiveRegion="polite">
                  {state.joinMessage}
                </Typography>
              ) : null}
              {!state.canJoin ? (
                <Button
                  variant="tonal"
                  size="small"
                  onPress={actions.openMyAgenda}
                  leadingIcon={(cor) => <Icon name="calendar" size={spacing.lg + spacing.xs} color={cor} />}
                >
                  Abrir agenda da barbearia
                </Button>
              ) : null}
            </View>
          ) : null}
          {state.status !== "content" ? null : state.professionals.length === 0 && !state.editing ? (
            <Typography variant="bodyMedium" color="onSurfaceVariant">
              Nenhum profissional cadastrado. Toque no + para adicionar.
            </Typography>
          ) : (
            state.professionals.map((p) => (
              <Card key={p.id} variant="outlined">
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                  <Avatar name={p.name} uri={p.avatarUrl} />
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <Typography variant="titleSmall" weight="700">
                      {p.name}
                    </Typography>
                    {p.specialty ? (
                      <View
                        style={{
                          alignSelf: "flex-start",
                          paddingHorizontal: spacing.sm,
                          paddingVertical: spacing.xs / 2,
                          borderRadius: theme.shapes.extraSmall,
                          backgroundColor: colors.secondaryContainer,
                        }}
                      >
                        <Typography variant="labelSmall" weight="700" color="onSecondaryContainer">
                          {p.specialty}
                        </Typography>
                      </View>
                    ) : null}
                    <Typography variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                      {formatPhone(p.phone)} • {p.email}
                    </Typography>
                  </View>
                  <IconButton
                    accessibilityLabel={`Editar ${p.name}`}
                    onPress={() => actions.openEdit(p)}
                    icon={(cor) => <Icon name="edit" color={cor} />}
                  />
                  <IconButton
                    accessibilityLabel={`Remover ${p.name}`}
                    onPress={() => actions.askRemove(p.id)}
                    icon={() => <Icon name="trash" color={colors.error} />}
                  />
                </View>
              </Card>
            ))
          )}

          {state.editing ? (
            <Card variant="filled" style={{ gap: spacing.md, marginTop: spacing.md }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Typography variant="titleSmall" weight="700" accessibilityRole="header" style={{ flex: 1 }}>
                  {novo ? "Novo Profissional" : "Editar Profissional"}
                </Typography>
                <IconButton accessibilityLabel="Fechar formulário" onPress={actions.closeForm} icon={(cor) => <Icon name="close" color={cor} />} />
              </View>
              <TextField
                label="Nome completo"
                placeholder="Ex: Lucas Silva"
                value={form.name}
                onChangeText={(t) => actions.setField("name", t)}
                errorText={fieldErrors.name}
              />
              <TextField
                label="Telefone celular"
                placeholder="Ex: (11) 99999-9999"
                keyboardType="phone-pad"
                value={maskPhone(form.phone)}
                onChangeText={(t) => actions.setField("phone", maskPhone(t))}
                maxLength={PHONE_MASK_MAX_LENGTH}
                errorText={fieldErrors.phone}
              />
              <TextField
                label={novo ? "E-mail de acesso" : "E-mail de acesso (não muda)"}
                placeholder="profissional@provedor.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={form.email}
                onChangeText={(t) => actions.setField("email", t)}
                errorText={fieldErrors.email}
                disabled={!novo}
              />
              {novo ? (
                <PasswordField
                  label="Senha de acesso"
                  placeholder="Crie uma senha de acesso"
                  value={form.password}
                  onChangeText={(t) => actions.setField("password", t)}
                  errorText={fieldErrors.password}
                  supportingText={
                    fieldErrors.password ? undefined : "Se a pessoa já tem conta no app, deixe em branco: ela entra na equipe com a conta dela."
                  }
                />
              ) : null}
              <TextField
                label="Especialidade"
                placeholder="Ex: Cabelo, Barba, Sobrancelha"
                value={form.specialty}
                onChangeText={(t) => actions.setField("specialty", t)}
              />
              {state.errorMessage ? (
                <Typography variant="bodyMedium" color="error" accessibilityLiveRegion="polite">
                  {state.errorMessage}
                </Typography>
              ) : null}
              <Button variant="filled" size="medium" fullWidth onPress={actions.submit} disabled={state.saving}>
                {state.saving ? "Salvando..." : novo ? "Adicionar" : "Salvar"}
              </Button>
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      {comFab ? (
        <FAB
          accessibilityLabel="Adicionar profissional"
          onPress={actions.openNew}
          icon={(cor) => <Icon name="plus" color={cor} />}
          style={{ position: "absolute", right: spacing.lg, bottom: insets.bottom + spacing.lg }}
        />
      ) : null}
      <Dialog
        visible={state.confirmingRemoveId !== null}
        title="Remover profissional?"
        supportingText={`${state.confirmingRemoveName ?? "O profissional"} sai da equipe desta barbearia.`}
        onDismiss={actions.dismissRemove}
        actions={
          <>
            <Button variant="text" size="small" onPress={actions.dismissRemove} disabled={state.saving}>
              Voltar
            </Button>
            <Button
              variant="text"
              size="small"
              onPress={actions.confirmRemove}
              disabled={state.saving}
              accessibilityLabel={`Remover ${state.confirmingRemoveName ?? "profissional"}`}
            >
              <Typography variant="labelLarge" color="error">
                {state.saving ? "Removendo..." : "Remover"}
              </Typography>
            </Button>
          </>
        }
      >
        {state.removeError ? (
          <Typography variant="bodyMedium" color="error" accessibilityLiveRegion="polite">
            {state.removeError}
          </Typography>
        ) : null}
      </Dialog>
    </SafeAreaView>
  );
};

export default ProfissionaisBarbearia;
