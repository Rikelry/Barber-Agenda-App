// Card de categoria de serviço para o carrossel de Inspirações do Início: foto em tela cheia
// com sobreposição animada (CarouselItemContent) mostrando contagem de imagens, nome da categoria
// e descrição curta.

import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { CarouselItemContent } from "@/view/components/carousel";
import { Icon } from "@/view/components/icon";
import { useDesignSystem } from "@/view/components/themeProvider";
import { Typography } from "@/view/components/typography";
import { overlay, withAlpha } from "@/view/theme";

export type InspirationCategoryCardProps = {
  label: string;
  description: string;
  imageUrl: string | null;
  photoCount: number;
};

export const InspirationCategoryCard = ({
  label,
  description,
  imageUrl,
  photoCount,
}: InspirationCategoryCardProps) => {
  const { theme } = useDesignSystem();
  const { colors, spacing, shapes } = theme;
  const [failed, setFailed] = useState(false);

  const eyebrow =
    photoCount > 0 ? `${photoCount} ${photoCount === 1 ? "IMAGEM" : "IMAGENS"}` : "VER INSPIRAÇÕES";

  return (
    <View
      style={{
        flex: 1,
        borderRadius: shapes.extraLarge,
        overflow: "hidden",
        backgroundColor: colors.primaryContainer,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name="scissors" size={spacing.xxxl} color={colors.onPrimaryContainer} />

      {imageUrl && !failed ? (
        <Image
          source={{ uri: imageUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={0}
          onError={() => setFailed(true)}
        />
      ) : null}

      <CarouselItemContent
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          padding: spacing.lg,
          gap: spacing.xs,
          backgroundColor: withAlpha(overlay.scrim, overlay.scrimOpacity),
        }}
      >
        <Typography variant="labelSmall" weight="700" style={{ color: overlay.onScrim }}>
          {eyebrow}
        </Typography>

        <Typography variant="titleLarge" weight="700" numberOfLines={1} style={{ color: overlay.onScrim }}>
          {label}
        </Typography>

        <Typography variant="bodySmall" numberOfLines={2} style={{ color: overlay.onScrim }}>
          {description}
        </Typography>
      </CarouselItemContent>
    </View>
  );
};
