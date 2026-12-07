# Esqueleto de carregamento (Skeleton)

Origem no sistema base: Material 3, indicadores de progresso (estado de carregamento com placeholders). Situação: Novo. Motivo: um esqueleto único de três cards em todas as telas mostrava um layout que não era o da tela (issue #31, 07/12/26). Código em `src/view/components/skeleton/`, `src/view/components/home/HomeSkeleton.tsx` e na prop `loadingSkeleton` do `ScreenState`.

## Quando usar

- No primeiro carregamento de uma tela, quando o layout do conteúdo é conhecido.
- Escolha o esqueleto que imita a tela: as mesmas seções, na mesma ordem e com as mesmas medidas.

## Quando não usar

- Quando o conteúdo pode nem existir para a pessoa, ou não tem forma fixa (ex.: Meu portfólio e Meu perfil profissional): use `loadingVariant="spinner"` (indicador circular).
- Para ações curtas dentro da tela (salvar, enviar): use o rótulo do botão ("Salvando...").

## Anatomia

1. **Contêiner:** o `ScreenState` com `accessibilityRole="progressbar"`, o `accessibilityLabel` da tela e `accessibilityState={{ busy: true }}`.
2. **Blocos** (`SkeletonBlock`): retângulos em `colors.surfaceContainerHighest` no lugar de fotos, linhas de texto (`componentSizes.skeleton.line`, 16 dp, canto `shapes.extraSmall`), campos e botões.
3. **Cards** dos esqueletos: fundo `colors.surfaceContainerLow` e o mesmo raio do card real.

## Variantes

| Variante | Telas | Medidas (tokens) |
| --- | --- | --- |
| `HomeSkeleton` | Início | Próximo agendamento (foto `home.appointmentImage`), chips (`home.categoryChipHeight`, `shapes.full`), 3 cards de barbearia (`home.barbershopMinHeight`, foto em `home.barbershopImageWidth`) e carrossel de Inspirações (`carousel.defaultHeight`, `shapes.extraLarge`) |
| `ListSkeleton` (padrão) | Agendamentos, barbeiros, indisponibilidades, agendar, profissionais, serviços, agenda do dia | Cards com miniatura `thumbnail.card` e duas linhas (`skeleton.card`) |
| `FormSkeleton` | Dados pessoais, senha, editar barbearia, horários | Campos de `textField.height` (`shapes.extraSmall`) e botão em pílula (`shapes.full`) |
| `PhotoGridScreenSkeleton` | Inspirações | Subtítulo e grade de 3 colunas (`portfolio.gridHeight`, `shapes.small`) |
| `ProfileSkeleton` | Perfil (`below="menu"`), detalhe do barbeiro (`below="grid"`) | Foto `avatar.large`, nome, selo e menu (`profileMenu.itemHeight`) ou grade do portfólio |
| `HeroSkeleton` | Detalhe da barbearia | Capa `barbershopDetail.heroMinHeight`, nome e cards de serviço (`barbershopDetail.serviceImage`) |
| `PhotoSkeleton` | Foto do portfólio | Foto `portfolio.previewHeight` e duas linhas |
| `AgendaSkeleton` | Trabalho, Gestão | Faixa de 7 dias (`dayButton.height`) e lista |
| `loadingVariant="spinner"` | Meu portfólio, Meu perfil profissional | `ActivityIndicator` grande em `colors.primary` |

## Estados

| Estado | Aparência (tokens) | Comportamento | Acessibilidade |
| --- | --- | --- | --- |
| Padrão | Blocos `surfaceContainerHighest` sobre cards `surfaceContainerLow` | Some quando os dados chegam; a tela troca pelo conteúdo no mesmo lugar | Anuncia o rótulo da tela como progressbar ocupado |
| Hover | Não se aplica em toque | — | — |
| Pressionado | Não se aplica: nada é tocável | — | — |
| Foco | Não recebe foco; só o contêiner é lido | — | Os blocos são `accessible={false}` |
| Desabilitado | Não se aplica | — | — |

## Acessibilidade

- O leitor de tela lê só o contêiner ("Carregando o início", ocupado). Os blocos são decorativos e não têm papel nem rótulo.
- Nenhum bloco é tocável: o esqueleto não tem botões.
- Contraste: os blocos não carregam informação. `surfaceContainerHighest` sobre `surfaceContainerLow` só sugere a forma.

## Faça e evite

- **Faça:** use as medidas do componente real (`componentSizes`) para a troca não "pular".
- **Faça:** crie um esqueleto novo quando surgir um layout diferente, em `src/view/components/skeleton/` ou junto dos componentes da tela (como `HomeSkeleton`).
- **Evite:** o esqueleto de lista em telas que não são lista (formulários, detalhes, grades).
- **Evite:** cores ou medidas soltas: só tokens de `src/view/theme.ts` (`STYLE-01`).

## Código

```tsx
<ScreenState
  status={state.status}
  loadingLabel="Carregando o início"
  loadingSkeleton={<HomeSkeleton />}
  errorMessage={state.errorMessage}
  onRetry={actions.retry}
  emptyTitle=""
/>
```
