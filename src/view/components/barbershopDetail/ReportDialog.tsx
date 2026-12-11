// Denunciar barbearia (issue #47): diálogo do Material 3 com o motivo em opções de escolha única.
// Com "Outro", aparece o campo para contar o que aconteceu. Enviar fica em vermelho e só libera
// com um motivo escolhido.

import { View } from "react-native";

import { Button } from "@/view/components/button";
import { Dialog } from "@/view/components/dialog";
import { RadioGroup, type RadioOption } from "@/view/components/radioGroup";
import { TextField } from "@/view/components/textField";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";

export type ReportDialogProps<K extends string> = {
    visible: boolean;
    barbershopName: string;
    reasons: RadioOption<K>[];
    reason: K | null;
    reasonError: string | null;
    /** Mostra o campo de relato (motivo "Outro"). */
    showDescription: boolean;
    description: string;
    descriptionError: string | null;
    descriptionMaxLength: number;
    sending: boolean;
    onSelectReason: (reason: K) => void;
    onChangeDescription: (text: string) => void;
    onDismiss: () => void;
    onSubmit: () => void;
};

export const ReportDialog = <K extends string>({
    visible,
    barbershopName,
    reasons,
    reason,
    reasonError,
    showDescription,
    description,
    descriptionError,
    descriptionMaxLength,
    sending,
    onSelectReason,
    onChangeDescription,
    onDismiss,
    onSubmit,
}: ReportDialogProps<K>) => {
    const { theme } = useDesignSystem();
    const bloqueado = sending || reason === null;

    return (
        <Dialog
            visible={visible}
            title="Denunciar barbearia"
            supportingText={`Por que você quer denunciar ${barbershopName}? A equipe do Barber Agenda vai analisar.`}
            onDismiss={onDismiss}
            actions={
                <>
                    <Button variant="text" size="small" onPress={onDismiss} disabled={sending}>
                        Cancelar
                    </Button>
                    <Button variant="text" size="small" onPress={onSubmit} disabled={bloqueado} accessibilityLabel="Enviar denúncia">
                        <Typography variant="labelLarge" color={bloqueado ? "onSurfaceVariant" : "error"}>
                            {sending ? "Enviando..." : "Enviar denúncia"}
                        </Typography>
                    </Button>
                </>
            }
        >
            <View style={{ gap: theme.spacing.md }}>
                <RadioGroup
                    accessibilityLabel="Motivo da denúncia"
                    options={reasons}
                    selected={reason}
                    onSelect={onSelectReason}
                    disabled={sending}
                    errorText={reasonError ?? undefined}
                />
                {showDescription ? (
                    <TextField
                        floatingLabel
                        label="Conte o que aconteceu"
                        value={description}
                        onChangeText={onChangeDescription}
                        maxLength={descriptionMaxLength}
                        multiline
                        editable={!sending}
                        supportingText={`${description.length}/${descriptionMaxLength}`}
                        errorText={descriptionError ?? undefined}
                        labelBackgroundColor={theme.colors.surfaceContainerHigh}
                    />
                ) : null}
            </View>
        </Dialog>
    );
};
