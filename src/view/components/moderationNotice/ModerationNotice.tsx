// Aviso de moderação da barbearia (aviso-moderacao.md, issues #30 e #47), sempre com texto:
// Em análise e Aviso da equipe em âmbar (como "Pendente"); Não aprovada, Bloqueada e Banida em
// errorContainer, com o motivo.

import { View } from "react-native";

import { Button } from "@/view/components/button";
import { Icon } from "@/view/components/icon";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { statusColors } from "@/view/theme";

export type ModerationNoticeProps = {
    status: "pendente" | "rejeitada" | "bloqueada" | "banida" | "aviso";
    /** Motivo da recusa, do bloqueio ou do banimento, ou a diretriz e a mensagem do aviso. */
    reason?: string | null;
    /** Mostra "Editar barbearia" (ex.: na Gestão). Banida não mostra: não dá mais para editar. */
    onEdit?: () => void;
    /** Troca a descrição padrão (escrita para o dono), ex.: o que o administrador vê. */
    description?: string;
};

const TEXTOS: Record<ModerationNoticeProps["status"], { titulo: string; descricao: string; icone: string }> = {
    pendente: {
        titulo: "Barbearia em análise",
        descricao: "Ela ainda não aparece para os clientes. Enquanto isso, configure serviços, horários e equipe.",
        icone: "clock",
    },
    rejeitada: {
        titulo: "Barbearia não aprovada",
        descricao: "Corrija os dados e salve: ela volta para análise.",
        icone: "error",
    },
    bloqueada: {
        titulo: "Barbearia bloqueada",
        descricao:
            "Ela não aparece para os clientes nem recebe agendamentos. Corrija o problema e responda o e-mail da equipe para pedir a reativação.",
        icone: "block",
    },
    banida: {
        titulo: "Barbearia banida",
        descricao: "Ela saiu do Barber Agenda de vez por violar as diretrizes e não pode mais ser editada.",
        icone: "block",
    },
    aviso: {
        titulo: "Aviso da equipe",
        descricao: "A barbearia continua no app, mas novas violações das diretrizes podem levar ao bloqueio.",
        icone: "warning",
    },
};

export const ModerationNotice = ({ status, reason, onEdit, description }: ModerationNoticeProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    const ambar = status === "pendente" || status === "aviso";
    const fundo = ambar ? statusColors.pending.container : colors.errorContainer;
    const texto = ambar ? statusColors.pending.content : colors.onErrorContainer;
    const { titulo, icone } = TEXTOS[status];
    const descricao = description ?? TEXTOS[status].descricao;
    const motivo = status !== "pendente" && reason ? reason : null;
    const rotuloMotivo = status === "aviso" ? "Diretriz" : "Motivo";

    return (
        <View
            accessible
            accessibilityRole="summary"
            accessibilityLabel={`${titulo}. ${motivo ? `${rotuloMotivo}: ${motivo}. ` : ""}${descricao}`}
            style={{ gap: spacing.sm, padding: spacing.lg, borderRadius: theme.shapes.large, backgroundColor: fundo }}
        >
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Icon name={icone} size={spacing.xl} color={texto} />
                <Typography variant="titleSmall" weight="700" style={{ color: texto, flex: 1 }}>
                    {titulo}
                </Typography>
            </View>
            {motivo ? (
                <Typography variant="bodyMedium" weight="700" style={{ color: texto }}>
                    {`${rotuloMotivo}: ${motivo}`}
                </Typography>
            ) : null}
            <Typography variant="bodyMedium" style={{ color: texto }}>
                {descricao}
            </Typography>
            {onEdit && status !== "banida" ? (
                <Button variant="text" size="small" onPress={onEdit} style={{ alignSelf: "flex-start" }}>
                    <Typography variant="labelLarge" style={{ color: texto }}>
                        Editar barbearia
                    </Typography>
                </Button>
            ) : null}
        </View>
    );
};
