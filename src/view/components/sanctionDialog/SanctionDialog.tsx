// Moderar barbearia (issue #47, só administradores): diálogo do Material 3 com a ação (Dar aviso,
// Bloquear, Banir ou Reativar) e a diretriz violada em opções de escolha única, e a mensagem que o
// dono recebe. Reativar não pede diretriz e a mensagem é opcional. A ação usa opções, e não um
// Segmented button, porque três rótulos com o ✓ não cabem na largura do diálogo.

import { View } from "react-native";

import { Button } from "@/view/components/button";
import { Dialog } from "@/view/components/dialog";
import { RadioGroup, type RadioOption } from "@/view/components/radioGroup";
import { TextField } from "@/view/components/textField";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";

export type SanctionActionOption<A extends string> = {
    value: A;
    /** Rótulo da opção (ex.: "Bloquear"). */
    label: string;
    /** Rótulo do botão de confirmar (ex.: "Enviar aviso"). */
    confirmLabel: string;
    /** O que acontece com a barbearia. */
    description: string;
    /** Bloquear e banir: confirmar em vermelho. */
    destructive: boolean;
    /** Pede a diretriz e exige a mensagem (todas menos Reativar). */
    requiresGuideline: boolean;
};

export type SanctionDialogProps<A extends string, G extends string> = {
    visible: boolean;
    barbershopName: string;
    actions: SanctionActionOption<A>[];
    action: A | null;
    guidelines: RadioOption<G>[];
    guideline: G | null;
    guidelineError: string | null;
    message: string;
    messageError: string | null;
    messageMaxLength: number;
    sending: boolean;
    onSelectAction: (action: A) => void;
    onSelectGuideline: (guideline: G) => void;
    onChangeMessage: (text: string) => void;
    onDismiss: () => void;
    onConfirm: () => void;
};

export const SanctionDialog = <A extends string, G extends string>({
    visible,
    barbershopName,
    actions,
    action,
    guidelines,
    guideline,
    guidelineError,
    message,
    messageError,
    messageMaxLength,
    sending,
    onSelectAction,
    onSelectGuideline,
    onChangeMessage,
    onDismiss,
    onConfirm,
}: SanctionDialogProps<A, G>) => {
    const { theme } = useDesignSystem();
    const escolhida = actions.find((a) => a.value === action) ?? null;

    return (
        <Dialog
            visible={visible}
            title="Moderar barbearia"
            supportingText={escolhida ? `${barbershopName}: ${escolhida.description}` : barbershopName}
            onDismiss={onDismiss}
            actions={
                <>
                    <Button variant="text" size="small" onPress={onDismiss} disabled={sending}>
                        Cancelar
                    </Button>
                    <Button
                        variant="text"
                        size="small"
                        onPress={onConfirm}
                        disabled={sending || !escolhida}
                        accessibilityLabel={escolhida ? `${escolhida.confirmLabel} ${barbershopName}` : "Confirmar"}
                    >
                        <Typography variant="labelLarge" color={escolhida?.destructive ? "error" : "primary"}>
                            {sending ? "Enviando..." : escolhida?.confirmLabel ?? "Confirmar"}
                        </Typography>
                    </Button>
                </>
            }
        >
            <View style={{ gap: theme.spacing.lg }}>
                {actions.length > 1 ? (
                    <View style={{ gap: theme.spacing.xs }}>
                        <Typography variant="titleSmall" weight="700" accessibilityRole="header">
                            Ação
                        </Typography>
                        <RadioGroup
                            accessibilityLabel="Ação da moderação"
                            options={actions.map((a) => ({ value: a.value, label: a.label }))}
                            selected={action}
                            onSelect={onSelectAction}
                            disabled={sending}
                        />
                    </View>
                ) : null}
                {escolhida?.requiresGuideline ? (
                    <View style={{ gap: theme.spacing.xs }}>
                        <Typography variant="titleSmall" weight="700" accessibilityRole="header">
                            Diretriz violada
                        </Typography>
                        <RadioGroup
                            accessibilityLabel="Diretriz violada"
                            options={guidelines}
                            selected={guideline}
                            onSelect={onSelectGuideline}
                            disabled={sending}
                            errorText={guidelineError ?? undefined}
                        />
                    </View>
                ) : null}
                <TextField
                    floatingLabel
                    label={escolhida?.requiresGuideline ? "Mensagem para o dono" : "Mensagem para o dono (opcional)"}
                    value={message}
                    onChangeText={onChangeMessage}
                    maxLength={messageMaxLength}
                    multiline
                    editable={!sending}
                    supportingText={`${message.length}/${messageMaxLength}`}
                    errorText={messageError ?? undefined}
                    labelBackgroundColor={theme.colors.surfaceContainerHigh}
                />
            </View>
        </Dialog>
    );
};
