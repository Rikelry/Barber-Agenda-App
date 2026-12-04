import type { ComponentProps } from "react";
import type { StyleProp, ViewStyle } from "react-native";

import type { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons";

/** Nome de um ícone do Material Design Icons (MaterialCommunityIcons). */
export type TabBarIconName = ComponentProps<typeof MaterialDesignIcons>["name"];

export type TabBarItem = {
    key: string;
    label: string;
    /** Ícone da aba inativa (versão contornada, ex.: "home-outline"). */
    icon: TabBarIconName;
    /** Ícone da aba ativa (versão preenchida, ex.: "home"). */
    activeIcon: TabBarIconName;
    selected?: boolean;
    disabled?: boolean;
    onPress?: () => void;
};

export type TabBarProps = {
    items: TabBarItem[];
    style?: StyleProp<ViewStyle>;
};
