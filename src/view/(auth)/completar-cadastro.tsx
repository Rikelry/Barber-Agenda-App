// Completar cadastro (primeiro login com Google): como a pessoa vai usar o app (cliente ou dono
// de barbearia) e o celular, que o Google não informa. Quem tem barbearia segue para cadastrá-la.

import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AccountTypeOption } from "@/view/components/accountTypeOption";
import { Button } from "@/view/components/button";
import { FormScreen } from "@/view/components/formScreen";
import { maskPhone, PHONE_MASK_MAX_LENGTH } from "@/view/components/format";
import { ScreenHeader } from "@/view/components/screenHeader";
import { TextField } from "@/view/components/textField";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { useCompletarCadastroViewModel } from "@/viewmodel/useCompletarCadastroViewModel";

const CompletarCadastro = () => {
  const [state, actions] = useCompletarCadastroViewModel();
  const { theme } = useDesignSystem();
  const { colors, spacing } = theme;
  // Botão comum do Material 3: cantos totalmente arredondados (pílula).
  const pilula = { borderRadius: theme.shapes.full };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title="Complete seu cadastro" />
      <FormScreen
        footer={
          <>
            {state.errorMessage ? (
              <Typography variant="bodyMedium" color="error" accessibilityLiveRegion="polite">
                {state.errorMessage}
              </Typography>
            ) : null}
            <Button variant="filled" size="medium" fullWidth onPress={actions.submit} disabled={state.saving} style={pilula}>
              {state.saving ? "Salvando..." : "Continuar"}
            </Button>
            <Button variant="text" size="medium" fullWidth onPress={actions.useAnotherAccount} disabled={state.saving}>
              Usar outra conta
            </Button>
          </>
        }
      >
        <Typography variant="bodyLarge" color="onSurfaceVariant">
          {state.firstName ? `Olá, ${state.firstName}! ` : ""}Falta pouco para começar.
        </Typography>
        <Typography variant="titleLarge" weight="500" accessibilityRole="header">
          Como você vai usar o app?
        </Typography>
        <View accessibilityRole="radiogroup" style={{ gap: spacing.lg }}>
          <AccountTypeOption
            icon="calendar"
            title="Quero agendar"
            description="Encontre barbearias e marque horários."
            selected={state.accountType === "cliente"}
            onPress={() => actions.setAccountType("cliente")}
          />
          <AccountTypeOption
            icon="store"
            title="Tenho uma barbearia"
            description="Cadastre sua barbearia e receba agendamentos."
            selected={state.accountType === "dono"}
            onPress={() => actions.setAccountType("dono")}
          />
        </View>
        <Typography variant="bodyMedium" color="onSurfaceVariant">
          Barbeiros são adicionados pelo dono da barbearia, em Perfil {">"} Profissionais.
        </Typography>
        <TextField
          floatingLabel
          label="Telefone celular"
          placeholder="Ex: (11) 98765-4321"
          value={maskPhone(state.phone)}
          onChangeText={(t) => actions.setPhone(maskPhone(t))}
          maxLength={PHONE_MASK_MAX_LENGTH}
          errorText={state.phoneError ?? undefined}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          editable={!state.saving}
        />
      </FormScreen>
    </SafeAreaView>
  );
};

export default CompletarCadastro;
