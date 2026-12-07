import { Tabs } from "expo-router";

import { useDesignSystem } from "@/view/components/themeProvider";
import { useContaAtualViewModel } from "@/viewmodel/useContaAtualViewModel";

// Áreas principais do app. Cada tela desenha a própria MainTabBar, que mostra as abas do papel
// de quem entrou (useTabBarViewModel); por isso a barra padrão do navegador fica escondida.
// A key é a conta em uso: ao trocar de conta, as abas remontam com os dados da conta nova.
const TabsLayout = () => {
  const { theme } = useDesignSystem();
  const [conta] = useContaAtualViewModel();
  return (
    <Tabs
      key={conta.accountKey}
      tabBar={() => null}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.colors.background } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="agendamentos" />
      <Tabs.Screen name="agenda" />
      <Tabs.Screen name="gestao" />
      <Tabs.Screen name="perfil" />
    </Tabs>
  );
};

export default TabsLayout;
