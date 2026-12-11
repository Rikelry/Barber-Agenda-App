# Opções de escolha única (RadioGroup)

Origem no sistema base: Material 3, Radio button. Situação: Herdado. Motivo: a denúncia de barbearia e a moderação pedem um motivo entre poucas opções, todas visíveis (issue #47, 11/12/26). Código em `src/view/components/radioGroup/`.

## Quando usar

- Escolher **uma** opção entre 3 e 7, quando vale a pena ler todas antes de decidir (ex.: motivo da denúncia, diretriz violada).

## Quando não usar

- Duas ou três opções curtas que trocam o conteúdo da tela: use o Segmented button.
- Várias opções ao mesmo tempo: use Checkbox ou Chips.
- Ligar ou desligar algo: use o Switch.

## Anatomia

1. Linha com altura mínima `componentSizes.touchTarget` (48 dp), `paddingHorizontal` `spacing.xs` e raio `shapes.small` (para a camada de estado).
2. Círculo: ícone `radioOn`/`radioOff` de `spacing.xl` (20 dp). Marcado em `colors.primary`; desmarcado em `colors.onSurfaceVariant`.
3. Rótulo `bodyLarge` em `colors.onSurface`, com `gap` `spacing.md` do círculo.
4. Mensagem de erro opcional abaixo das opções, `bodySmall` em `colors.error`.

## Variantes

| Variante | Uso | Tokens |
| --- | --- | --- |
| Padrão | Lista vertical de opções | Como na anatomia |

## Estados

| Estado | Aparência (tokens) | Comportamento | Acessibilidade |
| --- | --- | --- | --- |
| Padrão | Como na anatomia | Toque na linha inteira escolhe a opção | Grupo `radiogroup` com rótulo; cada linha `radio` com `checked` |
| Hover | Não se aplica em toque | — | — |
| Pressionado | Camada `colors.onSurface` a `state.pressed` na linha | Escolhe ao soltar | — |
| Foco | Camada `colors.onSurface` a `state.focus` na linha | Teclado ou leitor de tela | O foco anuncia rótulo e estado |
| Desabilitado | Círculo e rótulo em `colors.onSurface` a `state.disabledContent` | Não responde (ex.: durante o envio) | `accessibilityState.disabled` |

## Acessibilidade

- Alvo de toque: a linha inteira, com pelo menos 48 dp de altura.
- Contraste: `primary` e `onSurfaceVariant` sobre `surfaceContainerHigh` seguem os pares do tema (ver [06-acessibilidade.md](../06-acessibilidade.md)).
- Leitor de tela: o grupo é lido com o rótulo (ex.: "Motivo da denúncia"); cada opção diz o rótulo, "botão de opção" e se está marcada. O estado não depende só da cor: o círculo muda de vazio para preenchido.

## Faça e evite

- **Faça:** escreva rótulos curtos e claros, e deixe "Outro" por último.
- **Faça:** só mostre o campo de texto extra quando a opção que o pede (ex.: "Outro") estiver marcada.
- **Evite:** deixar uma opção marcada de antemão quando a escolha precisa ser consciente (ex.: motivo de denúncia).

## Código

```tsx
<RadioGroup
  accessibilityLabel="Motivo da denúncia"
  options={state.report.reasons}
  selected={state.report.reason}
  onSelect={actions.selectReportReason}
  errorText={state.report.reasonError ?? undefined}
/>
```
