# Carrossel (Carousel)

Origem no sistema base: Material Design 3 Expressive, Carousel (`multi-browse`, `uncontained`, `hero`, `full-screen`). Situação: Adaptado. Motivo da adaptação: usar exclusivamente os tokens do Barber Agenda, respeitar alvos de toque de 48 dp, redução de movimento e ícones Material Symbols / SF Symbols. Código em `src/view/components/carousel/`.

## Quando usar

- Para explorar coleções visuais horizontais na tela Início (como categorias de serviços em **Inspirações**) onde o item em foco se expande e os próximos aparecem parcialmente como convite à rolagem.

## Quando não usar

- Para listar barbearias (mantenha lista vertical conforme `cards-inicio.md`).
- Para coleções que exigem comparação detalhada de todos os itens ao mesmo tempo (use lista ou `PortfolioGrid`).

## Anatomia

1. **Faixa rolável (`Animated.ScrollView`):** rola na horizontal com snap por item (`snapToOffsets`), largura adaptativa ao contêiner e `contentPaddingHorizontal` alinhado a `space.md` (16 dp).
2. **Item (`CarouselItem`):** contêiner com cantos `shapes.extraLarge` (28 dp no card) e largura interpolada no layout `multi-browse` (62 % expandido, 28 % recolhido) com espaçamento `spacing.md` (12 dp) entre itens.
3. **Conteúdo sobreposto (`CarouselItemContent`):** faixa na base da foto com véu `overlay.scrim` a `overlay.scrimOpacity` (55 %), texto em `overlay.onScrim` (`#FFFFFF`), surgindo suavemente conforme o item entra em foco (sem deslocamento vertical quando redução de movimento está ativa).
4. **Rodapé opcional:** indicadores de página (`CarouselIndicators`) à esquerda e botões anterior/próximo (`CarouselControls`) à direita.

## Variantes

| Variante | Uso | Tokens |
| --- | --- | --- |
| `multi-browse` | Destaque na Home (um item expandido e próximos recolhidos) | `spacing.md`, `shapes.extraLarge`, `overlay.scrim` |
| `uncontained` | Cartões largos com prévia do próximo | `spacing.md`, `shapes.extraLarge` |
| `hero` | Um cartão principal centralizado | `spacing.md`, `shapes.extraLarge` |
| `full-screen` | Largura total do contêiner | `shapes.none` ou `shapes.large` |

## Estados

| Estado | Aparência (tokens) | Comportamento | Acessibilidade |
| --- | --- | --- | --- |
| Padrão | indicador inativo `color.outline` (45 %); indicador ativo `color.action`; controles em `surfaceContainerHigh` com ícone `color.on-surface` | rolagem com snap, toque no item abre o destino, toque nos indicadores/controles move o foco | `accessibilityRole="button"`, `accessibilityLabel` e `accessibilityState` em itens, indicadores e controles |
| Hover | não se aplica em toque | — | — |
| Pressionado | opacidade `1 - state.pressed` (88 %) e ripple `color.action` a 12 % no Android | feedback visual imediato | — |
| Foco | anel de foco `color.focus` (2 dp) | navegável por teclado externo | ordem lógica: itens, indicadores, controles |
| Desabilitado | controles anterior/próximo com opacidade `state.disabledContent` (38 %) nos extremos quando `loop=false` | não dispara ação | `accessibilityState={{ disabled: true }}` |

## Acessibilidade

- Alvo de toque mínimo: 48 dp (Material) ou 44 pt (HIG) via `getHitSlop` nos indicadores e nos botões de controle; os cards do carrossel já excedem 48 × 48 dp.
- Contraste: texto branco (`overlay.onScrim`) sobre véu escuro (`overlay.scrim` a 55 %) garante leitura acima de 4,5:1 sobre fotos; ícones dos controles usam `color.on-surface` sobre `surfaceContainerHigh` (> 10:1).
- Leitor de tela: cada item anuncia categoria, quantidade de imagens e dica de ação; indicadores anunciam `"Ir para o item N"` e `selected`; controles anunciam `"Item anterior"` e `"Próximo item"`.
- Movimento reduzido: respeita `useReducedMotion()` desativando rolagem animada e deslocamento vertical do texto.

## Faça e evite

- **Faça:** use títulos curtos e imagens reais do serviço/portfólio com fallback (`Thumbnail`).
- **Evite:** colocar texto longo nos cartões ou usar carrossel para listar barbearias.

## Código

```tsx
<Carousel
  data={categories}
  layout="multi-browse"
  keyExtractor={(item) => item.category}
  contentPaddingHorizontal={spacing.lg}
  showIndicators
  showControls
  onItemPress={(item) => onOpenCategory(item.category)}
  renderItem={(item) => (
    <InspirationCategoryCard
      label={item.label}
      description={item.description}
      imageUrl={item.coverImageUrl}
      photoCount={item.photoCount}
    />
  )}
/>
```
