// Entrada do app (welcome.md): foto de fundo com o nome e a frase de boas-vindas e um sheet
// retrátil animado no tema claro. Recolhido, mostra só "Entrar"; expandido, exatamente duas opções:
// Continuar com Google e Entrar com e-mail. O e-mail abre, no mesmo sheet, o formulário com
// e-mail, senha (mostrar/esconder), Esqueci minha senha, Entrar e Criar conta. Erros gerais
// aparecem num Snackbar no topo; os de campo, embaixo de cada campo.

import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/view/components/button";
import { Icon } from "@/view/components/icon";
import { IconButton } from "@/view/components/iconButton";
import { PasswordField } from "@/view/components/passwordField";
import { Snackbar } from "@/view/components/snackbar";
import { TextField } from "@/view/components/textField";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { WelcomeLayout } from "@/view/components/welcome";
import { componentSizes } from "@/view/theme";
import { useLoginViewModel } from "@/viewmodel/useLoginViewModel";

const GOOGLE = require("@/assets/images/login/google-g.svg");

const Login = () => {
  const [state, actions] = useLoginViewModel();
  const { theme } = useDesignSystem();
  const { spacing } = theme;
  // Botões comuns do Material 3: cantos totalmente arredondados (pílula).
  const pilula = { borderRadius: theme.shapes.full };
  const insets = useSafeAreaInsets();
  const ocupado = state.loading || state.googleLoading;

  return (
    <View style={{ flex: 1 }}>
      <WelcomeLayout
        sheetKey={state.mode}
        compact={state.mode === "email"}
        collapsed={state.mode === "recolhido"}
        onExpand={actions.expand}
        onCollapse={actions.collapse}
        onClose={state.adding ? actions.cancelAdd : undefined}
      >
        {state.mode === "recolhido" ? (
          <Button
            variant="filled"
            size="medium"
            fullWidth
            onPress={actions.expand}
            accessibilityHint="Mostra as opções de entrar"
            style={pilula}
          >
            Entrar
          </Button>
        ) : state.mode === "inicio" ? (
          <>
            <View style={{ gap: spacing.xs }}>
              <Typography variant="headlineSmall" weight="700" accessibilityRole="header">
                {state.adding ? "Adicionar outra conta" : "Bem-vindo ao Barber Agenda"}
              </Typography>
              <Typography variant="bodyMedium" color="onSurfaceVariant">
                {state.adding
                  ? "Entre em outra conta sem sair da atual. Depois, troque entre elas pelo Perfil."
                  : "Entre para acessar sua agenda e seus atendimentos."}
              </Typography>
            </View>
            <View style={{ gap: spacing.md }}>
              <Button
                variant="outlined"
                size="medium"
                fullWidth
                onPress={actions.loginWithGoogle}
                disabled={ocupado}
                accessibilityHint="Entra com a sua conta do Google"
                style={pilula}
                leadingIcon={
                  <Image
                    source={GOOGLE}
                    contentFit="contain"
                    accessible={false}
                    style={{ width: componentSizes.welcome.googleIcon, height: componentSizes.welcome.googleIcon }}
                  />
                }
              >
                {state.googleLoading ? "Conectando..." : "Continuar com Google"}
              </Button>
              <Button
                variant="filled"
                size="medium"
                fullWidth
                onPress={actions.openEmail}
                disabled={ocupado}
                style={pilula}
                leadingIcon={(cor) => <Icon name="mail" size={spacing.xxl} color={cor} />}
              >
                Entrar com e-mail
              </Button>
            </View>
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, marginLeft: -spacing.md }}>
              <IconButton
                accessibilityLabel="Voltar para as opções de entrada"
                onPress={actions.back}
                disabled={state.loading}
                icon={(cor) => <Icon name="back" color={cor} />}
              />
              <Typography variant="titleLarge" weight="700" accessibilityRole="header">
                Entrar com e-mail
              </Typography>
            </View>
            <TextField
              floatingLabel
              label="E-mail"
              value={state.form.email}
              onChangeText={(t) => actions.setField("email", t)}
              errorText={state.fieldErrors.email}
              editable={!state.loading}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
            />
            <PasswordField
              floatingLabel
              label="Senha"
              value={state.form.password}
              onChangeText={(t) => actions.setField("password", t)}
              errorText={state.fieldErrors.password}
              editable={!state.loading}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={actions.submit}
            />
            <View style={{ alignItems: "flex-end", marginTop: -spacing.sm }}>
              <Button variant="text" size="small" onPress={actions.goRecoverPassword} disabled={state.loading}>
                Esqueci minha senha
              </Button>
            </View>
            <Button variant="filled" size="medium" fullWidth onPress={actions.submit} disabled={state.loading} style={pilula}>
              {state.loading ? "Entrando..." : "Entrar"}
            </Button>
            <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.xs }}>
              <Typography variant="bodyMedium" color="onSurfaceVariant">
                Não tem conta?
              </Typography>
              <Pressable
                onPress={actions.goRegister}
                accessibilityRole="link"
                accessibilityLabel="Criar conta"
                style={{ minHeight: componentSizes.touchTarget, justifyContent: "center" }}
              >
                <Typography variant="labelLarge" color="primary">
                  Criar conta
                </Typography>
              </Pressable>
            </View>
          </>
        )}
      </WelcomeLayout>
      <Snackbar message={state.errorMessage} onDismiss={actions.dismissError} topOffset={insets.top} />
    </View>
  );
};

export default Login;
