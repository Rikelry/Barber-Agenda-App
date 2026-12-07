// Aviso de moderação da barbearia (aviso-moderacao.md, issue #30), sempre com texto:
// Em análise em âmbar (como "Pendente") e Não aprovada em errorContainer, com o motivo.

import { View } from "react-native";

import { Button } from "@/view/components/button";
import { Icon } from "@/view/components/icon";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { statusColors } from "@/view/theme";

export type ModerationNoticeProps = {
    status: "pendente" | "rejeitada";
    /** Motivo da recusa (só "rejeitada"). */
    reason?: string | null;
    /** Mostra "Editar barbearia" (ex.: na Gestão). */
    onEdit?: () => void;
};

export const ModerationNotice = ({ status, reason, onEdit }: ModerationNoticeProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    const recusada = status === "rejeitada";
    const fundo = recusada ? colors.errorContainer : statusColors.pending.container;
    const texto = recusada ? colors.onErrorContainer : statusColors.pending.content;
    const titulo = recusada ? "Barbearia não aprovada" : "Barbearia em análise";
    const descricao = recusada
        ? "Corrija os dados e salve: ela volta para análise."
        : "Ela ainda não aparece para os clientes. Enquanto isso, configure serviços, horários e equipe.";

    return (
        <View
            accessible
            accessibilityRole="summary"
            accessibilityLabel={`${titulo}. ${recusada && reason ? `Motivo: ${reason}. ` : ""}${descricao}`}
            style={{ gap: spacing.sm, padding: spacing.lg, borderRadius: theme.shapes.large, backgroundColor: fundo }}
        >
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Icon name={recusada ? "error" : "clock"} size={spacing.xl} color={texto} />
                <Typography variant="titleSmall" weight="700" style={{ color: texto, flex: 1 }}>
                    {titulo}
                </Typography>
            </View>
            {recusada && reason ? (
                <Typography variant="bodyMedium" weight="700" style={{ color: texto }}>
                    {`Motivo: ${reason}`}
                </Typography>
            ) : null}
            <Typography variant="bodyMedium" style={{ color: texto }}>
                {descricao}
            </Typography>
            {onEdit ? (
                <Button variant="text" size="small" onPress={onEdit} style={{ alignSelf: "flex-start" }}>
                    <Typography variant="labelLarge" style={{ color: texto }}>
                        Editar barbearia
                    </Typography>
                </Button>
            ) : null}
        </View>
    );
};
