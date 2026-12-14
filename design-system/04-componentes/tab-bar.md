# Barra de navegação (TabBar / MainTabBar)

Origem no sistema base: Material 3 Expressive, *flexible navigation bar*. Situação: Adaptado. Motivo da adaptação: as abas visíveis dependem do papel de quem entrou (Início, Agendas, Trabalho, Perfil), e as cores seguem a paleta marrom do app. Código em `src/view/components/tabBar/` e `src/view/components/mainTabBar/`.

## Implementação por plataforma (desde 14/12/26)

| Plataforma | Arquivo | Componente |
| --- | --- | --- |
| Android | `mainTabBar/MainTabBar.android.tsx` | `NavigationBar` e `NavigationBarItem` nativos do Material 3 (Jetpack Compose, `@expo/ui/jetpack-compose`) dentro de um `Host` |
| iOS e web | `mainTabBar/MainTabBar.tsx` | `TabBar` em React Native (descrito abaixo), porque o Jetpack Compose só existe no Android |

No Android, o indicador, a animação de seleção, o efeito de toque (ripple), a semântica de acessibilidade e a margem da barra de navegação do sistema vêm do componente nativo; não são desenhados à mão. As duas versões recebem as mesmas props (`active`, `tabs`, `onNavigate`) e os mesmos rótulos (`MainTabBar.types.ts`), então a aba ativa continua vindo da tela atual (`useTabBarViewModel`) e a navegação continua no Expo Router.

**Android, tokens aplicados:** fundo `color.surface-container`; indicador `color.primary`; ícone ativo `color.on-primary`; rótulo ativo `color.primary` em negrito; ícone e rótulo inativos `color.on-surface-variant`; ícones de 24 dp. Os ícones são os mesmos do Material Design Icons, em vector drawable XML (`assets/images/navigation/`), extraídos da fonte do `@react-native-vector-icons/material-design-icons`. Situação: Adaptado.

## Quando usar

- Como navegação principal entre as áreas do app, com 3 a 5 destinos.

## Quando não usar

- Em fluxos de sub-telas (ex.: durante o agendamento) e nas telas de autenticação.

## Anatomia

1. **Contêiner:** barra plana, sem cantos arredondados nem sombra. Fundo `color.surface-container`, altura de 64 dp (`componentSizes.tabBar.height`) mais a área segura inferior.
2. **Indicador ativo:** pílula preenchida em `color.primary`, raio `shapes.full`.
3. **Ícone:** 24 dp, do Material Design Icons (MaterialCommunityIcons, pacote `@react-native-vector-icons/material-design-icons`). Usa a versão contornada quando inativo (`home-outline`, `calendar-month-outline`, `clock-outline`, `account-outline`) e a preenchida quando ativo (`home`, `calendar-month`, `clock`, `account`).
4. **Rótulo:** `labelMedium`, em peso 700 quando ativo e 500 quando inativo.

## Variantes

| Variante | Quando | Medidas | Origem |
| --- | --- | --- | --- |
| Vertical | Largura da janela menor que 600 dp (celular) | Indicador de 56 × 32 dp atrás do ícone; rótulo embaixo, a 4 dp; itens dividem a largura | Herdado |
| Horizontal | Largura da janela de 600 dp ou mais (tablet) | Indicador de 40 dp de altura com 16 dp de padding lateral; ícone e rótulo lado a lado, a 8 dp; itens centralizados, a 24 dp um do outro | Herdado |

## Estados

| Estado | Aparência (tokens) | Comportamento | Acessibilidade |
| --- | --- | --- | --- |
| Padrão (inativo) | Ícone e rótulo em `color.on-surface-variant`, sem indicador | Toque navega para a área | `accessibilityRole="tab"` com o rótulo |
| Ativo | Indicador preenchido em `color.primary`; ícone preenchido em `color.on-primary`; rótulo em `color.primary` 700 (vertical) ou `color.on-primary` dentro da pílula (horizontal) | Indica a área atual | `accessibilityState={{ selected: true }}` |
| Hover | Não se aplica em toque | — | — |
| Pressionado | Inativo: o indicador aparece em `on-surface-variant` com a opacidade `state.pressed` (12 %) | — | — |
| Foco | Anel de foco do sistema sobre o item | — | Ordem de foco da esquerda para a direita |
| Desabilitado | Item com `state.disabledContent` (38 %) | Sem toque | `accessibilityState.disabled` |

## Acessibilidade

- Cada item tem pelo menos 48 dp de largura e 64 dp de altura.
- Contraste do modo claro:
  - Rótulo ativo `primary` (`#39200F`) sobre `surface-container` (`#F8E9DC`): 12,7:1.
  - `on-surface-variant` (`#79583F`) sobre `surface-container`: 5,4:1.
  - Ícone ativo `on-primary` (`#FFFFFF`) sobre o indicador `primary`: 15,1:1. O indicador sobre a barra: 12,7:1.
- O estado ativo não depende só da cor: tem o indicador e o rótulo em negrito.

## Limitações

- A barra usa só ícones do Material Design Icons (licença Apache 2.0), que têm o par contornado e preenchido exigido pelo M3. O resto do app continua com o `expo-symbols` (componente `Icon`). Situação: Adaptado.
- O indicador usa `primary` em vez do `secondary-container` padrão do M3, a pedido (30/11/26), para destacar mais a aba ativa. Situação: Adaptado.
- O app trava em retrato, então a variante horizontal só aparece em telas com 600 dp ou mais de largura, como tablets.
- **Android (NavigationBar nativa):** a altura é a do componente do Material 3 (80 dp mais a área segura), e não os 64 dp da *flexible navigation bar* do M3 Expressive, que o `@expo/ui` ainda não oferece. Pelo mesmo motivo, não há a variante horizontal: em tablets os itens ficam empilhados (ícone sobre o rótulo). O peso do rótulo inativo segue o padrão do componente. Situação: Adaptado.

## Faça e evite

- **Faça:** use rótulos curtos, de uma palavra.
- **Evite:** mais de 5 abas, ou uma barra que muda de lugar entre as telas.

## Código

```tsx
<MainTabBar active={tabs[0].active} tabs={tabs[0].tabs} onNavigate={tabs[1].navigate} />
```
