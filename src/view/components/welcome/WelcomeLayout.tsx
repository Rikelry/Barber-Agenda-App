// Tela de entrada (welcome.md): foto de fundo da barbearia com véu escuro para leitura, o nome
// Barber Agenda no topo, a frase de boas-vindas e um sheet retrátil animado no tema claro.
// Recolhido, o sheet some (sem fundo nem alça) e só o botão "Entrar" fica sobre a foto; expandido,
// as opções de entrar. Arrastar a alça acompanha o gesto e recolhe com transição suave de altura e
// conteúdo. Com "reduzir movimento", nenhuma animação roda.

import { Image } from "expo-image";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
    AccessibilityInfo,
    Animated,
    Easing,
    KeyboardAvoidingView,
    PanResponder,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
    type LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/view/components/icon";
import { IconButton } from "@/view/components/iconButton";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { componentSizes, motion, overlay } from "@/view/theme";

const FUNDO = require("@/assets/images/login/fundo.jpg");

const desacelerar = Easing.bezier(...motion.easing.emphasizedDecelerate);

export type WelcomeLayoutProps = {
    /** Muda quando o sheet troca de conteúdo; dispara a transição. */
    sheetKey: string;
    /** Esconde a frase de boas-vindas para o sheet ganhar espaço (formulário com teclado). */
    compact?: boolean;
    /** O sheet está recolhido (só "Entrar"). */
    collapsed: boolean;
    onExpand: () => void;
    onCollapse: () => void;
    /** Mostra o botão Fechar no topo (ex.: adicionando outra conta, issue #33). */
    onClose?: () => void;
    children: ReactNode;
};

type SheetProps = Pick<WelcomeLayoutProps, "collapsed" | "onExpand" | "onCollapse" | "children"> & {
    conteudo: Animated.Value;
    subida: Animated.AnimatedInterpolation<number>;
    semMovimento: boolean;
};

/** Sheet retrátil animado no tema claro: acompanha o arrasto e anima a altura ao expandir/recolher. */
const SheetRetratil = ({ collapsed, onExpand, onCollapse, children, conteudo, subida, semMovimento }: SheetProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    const insets = useSafeAreaInsets();
    const limite = componentSizes.agenda.sheetDismissDrag / 2;
    const [arrasto] = useState(() => new Animated.Value(0));
    const [alturaAnimada] = useState(() => new Animated.Value(0));
    const [alturaPronta, setAlturaPronta] = useState(false);
    const ultimaAlturaRef = useRef<number | null>(null);
    const deslocamento = useMemo(() => Animated.add(subida, arrasto), [subida, arrasto]);

    const soltarArrasto = useCallback(() => {
        if (semMovimento) {
            arrasto.setValue(0);
            return;
        }
        Animated.spring(arrasto, {
            toValue: 0,
            ...motion.spring.snappy,
            useNativeDriver: true,
        }).start();
    }, [arrasto, semMovimento]);

    const aoMedirConteudo = useCallback(
        (event: LayoutChangeEvent) => {
            const novaAltura = Math.ceil(event.nativeEvent.layout.height);
            if (novaAltura <= 0) return;

            const anterior = ultimaAlturaRef.current;
            if (anterior === null) {
                ultimaAlturaRef.current = novaAltura;
                alturaAnimada.setValue(novaAltura);
                setAlturaPronta(true);
                return;
            }

            if (Math.abs(novaAltura - anterior) <= 1) return;
            ultimaAlturaRef.current = novaAltura;

            if (semMovimento) {
                alturaAnimada.setValue(novaAltura);
                return;
            }

            Animated.timing(alturaAnimada, {
                toValue: novaAltura,
                duration: motion.duration.medium3,
                easing: desacelerar,
                useNativeDriver: false,
            }).start();
        },
        [alturaAnimada, semMovimento],
    );

    // Arrastar a alça: acompanha o dedo em tempo real; para baixo recolhe, para cima expande.
    const gesto = useMemo(
        () =>
            PanResponder.create({
                // Assume o toque só quando o dedo arrasta na vertical; o toque simples fica com a alça.
                onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > spacing.xs && Math.abs(g.dy) > Math.abs(g.dx),
                onPanResponderMove: (_, g) => {
                    if (semMovimento) return;
                    if (collapsed) {
                        const dy = g.dy < 0 ? Math.max(-spacing.xxl, g.dy / 2) : Math.min(spacing.md, g.dy / 4);
                        arrasto.setValue(dy);
                    } else {
                        const dy = g.dy > 0 ? g.dy : Math.max(-spacing.lg, g.dy / 4);
                        arrasto.setValue(dy);
                    }
                },
                onPanResponderRelease: (_, g) => {
                    if (g.dy > limite) onCollapse();
                    else if (g.dy < -limite) onExpand();
                    soltarArrasto();
                },
                onPanResponderTerminate: () => {
                    soltarArrasto();
                },
            }),
        [arrasto, collapsed, limite, onCollapse, onExpand, semMovimento, soltarArrasto, spacing.lg, spacing.md, spacing.xs, spacing.xxl],
    );

    return (
        <Animated.View
            style={{
                paddingBottom: insets.bottom + spacing.xxl,
                borderTopLeftRadius: theme.shapes.extraLargeTop,
                borderTopRightRadius: theme.shapes.extraLargeTop,
                // Recolhido, só o botão "Entrar" aparece sobre a foto, sem o fundo do sheet.
                backgroundColor: collapsed ? "transparent" : colors.surface,
                transform: [{ translateY: deslocamento }],
                // Com o teclado aberto o painel encolhe e o conteúdo rola, sem esconder os campos.
                flexShrink: 1,
            }}
        >
            {collapsed ? null : (
                <View {...gesto.panHandlers}>
                    <Pressable
                        onPress={onCollapse}
                        accessibilityRole="button"
                        accessibilityLabel="Recolher"
                        style={{ alignItems: "center", justifyContent: "center", minHeight: componentSizes.touchTarget }}
                    >
                        <View
                            style={{
                                width: componentSizes.agenda.sheetHandleWidth,
                                height: componentSizes.agenda.sheetHandleHeight,
                                borderRadius: theme.shapes.full,
                                backgroundColor: colors.onSurfaceVariant,
                                opacity: theme.state.disabledContent,
                            }}
                        />
                    </Pressable>
                </View>
            )}
            <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" bounces={false}>
                <Animated.View style={{ height: alturaPronta ? alturaAnimada : undefined, overflow: "hidden" }}>
                    <Animated.View
                        onLayout={aoMedirConteudo}
                        style={{
                            position: alturaPronta ? "absolute" : "relative",
                            top: 0,
                            left: 0,
                            right: 0,
                            paddingHorizontal: collapsed ? spacing.lg : spacing.xxl,
                            paddingTop: collapsed ? 0 : spacing.xs,
                            gap: spacing.lg,
                            opacity: conteudo,
                            transform: [{ translateY: conteudo.interpolate({ inputRange: [0, 1], outputRange: [spacing.md, 0] }) }],
                        }}
                    >
                        {children}
                    </Animated.View>
                </Animated.View>
            </ScrollView>
        </Animated.View>
    );
};

export const WelcomeLayout = ({ sheetKey, compact = false, collapsed, onExpand, onCollapse, onClose, children }: WelcomeLayoutProps) => {
    const { theme } = useDesignSystem();
    const { colors, spacing } = theme;
    const insets = useSafeAreaInsets();
    const [entrada] = useState(() => new Animated.Value(0));
    const [conteudo] = useState(() => new Animated.Value(1));
    const [semMovimento, setSemMovimento] = useState(false);

    useEffect(() => {
        let ativo = true;
        AccessibilityInfo.isReduceMotionEnabled().then((reduzir) => {
            if (!ativo) return;
            if (reduzir) {
                setSemMovimento(true);
                entrada.setValue(1);
                return;
            }
            Animated.timing(entrada, {
                toValue: 1,
                duration: motion.duration.long4,
                easing: desacelerar,
                useNativeDriver: true,
            }).start();
        });
        return () => {
            ativo = false;
        };
    }, [entrada]);

    useEffect(() => {
        if (semMovimento) return;
        conteudo.setValue(0);
        Animated.timing(conteudo, {
            toValue: 1,
            duration: motion.duration.medium2,
            easing: desacelerar,
            useNativeDriver: true,
        }).start();
    }, [sheetKey, conteudo, semMovimento]);

    const subir = (distancia: number) => entrada.interpolate({ inputRange: [0, 1], outputRange: [distancia, 0] });

    return (
        <View style={{ flex: 1, backgroundColor: colors.primary }}>
            <Image
                source={FUNDO}
                contentFit="cover"
                contentPosition="center"
                accessible={false}
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
            />
            <View
                accessible={false}
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: overlay.scrim, opacity: overlay.scrimOpacity }]}
            />
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                {/* Tocar fora do sheet recolhe as opções. */}
                <Pressable
                    onPress={collapsed ? undefined : onCollapse}
                    accessible={false}
                    style={{ flex: 1, paddingTop: insets.top + spacing.xxl, paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxl }}
                >
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <Typography variant="headlineMedium" weight="700" style={{ color: overlay.onScrim }} accessibilityRole="header">
                            Barber Agenda
                        </Typography>
                        {onClose ? (
                            <IconButton
                                accessibilityLabel="Fechar e voltar para a conta atual"
                                onPress={onClose}
                                icon={() => <Icon name="close" color={overlay.onScrim} />}
                            />
                        ) : null}
                    </View>
                    <View style={{ flex: 1 }} />
                    {compact ? null : (
                        <Animated.View style={{ gap: spacing.md, opacity: entrada, transform: [{ translateY: subir(spacing.lg) }] }}>
                            <Typography variant="displaySmall" weight="700" style={{ color: overlay.onScrim }}>
                                Sua barbearia, sua agenda, seu tempo.
                            </Typography>
                            <Typography variant="bodyLarge" style={{ color: overlay.onScrim }}>
                                Organize seus horários e acompanhe seus atendimentos em um só lugar.
                            </Typography>
                        </Animated.View>
                    )}
                </Pressable>

                <SheetRetratil
                    collapsed={collapsed}
                    onExpand={onExpand}
                    onCollapse={onCollapse}
                    conteudo={conteudo}
                    subida={subir(componentSizes.welcome.sheetEntrance)}
                    semMovimento={semMovimento}
                >
                    {children}
                </SheetRetratil>
            </KeyboardAvoidingView>
        </View>
    );
};
