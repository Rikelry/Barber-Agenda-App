# Aviso de moderação (ModerationNotice)

Origem no sistema base: Material 3, card preenchido com mensagem de status. Situação: Novo. Motivo: a barbearia nova passa por análise antes de aparecer para os clientes (issue #30, 07/12/26), e o dono precisa saber em que ponto está. Código em `src/view/components/moderationNotice/`.

## Quando usar

- Na aba Trabalho do dono (Gestão) e em Editar barbearia, quando a barbearia está **em análise** ou **não aprovada**.

## Quando não usar

- Barbearia aprovada: não mostre nada.
- Para avisos passageiros (ex.: "Alterações salvas"): use o texto de apoio do formulário ou o Snackbar.

## Anatomia

1. Contêiner com `padding` `spacing.lg` e raio `shapes.large`.
2. Linha de título: ícone (`clock` em análise, `error` não aprovada) de `spacing.xl` e título `titleSmall` 700.
3. Motivo da recusa em `bodyMedium` 700 (só não aprovada).
4. Descrição em `bodyMedium`.
5. Ação opcional "Editar barbearia" (botão de texto), na Gestão.

## Variantes

| Variante | Uso | Tokens |
| --- | --- | --- |
| Em análise | Barbearia recém-criada ou reenviada | Fundo `statusColors.pending.container` (`#FFDF99`), texto `statusColors.pending.content` (`#4D3300`), as mesmas cores do selo "Pendente" |
| Não aprovada | O administrador recusou, com motivo | Fundo `colors.errorContainer`, texto `colors.onErrorContainer` |

## Estados

| Estado | Aparência (tokens) | Comportamento | Acessibilidade |
| --- | --- | --- | --- |
| Padrão | Como nas variantes | Some quando a barbearia é aprovada | Lido como um bloco: título, motivo e descrição |
| Hover | Não se aplica em toque | — | — |
| Pressionado | Ripple do botão "Editar barbearia" | Abre Editar barbearia | — |
| Foco | Anel de foco do botão | — | — |
| Desabilitado | Não se aplica | — | — |

## Acessibilidade

- Contraste: `#4D3300` sobre `#FFDF99` dá 9,1:1 (o mesmo par do selo Pendente). `onErrorContainer` sobre `errorContainer` segue o par do tema (ver `06-acessibilidade.md`).
- Leitor de tela: o bloco tem `accessibilityRole="summary"` e um rótulo com título, motivo e descrição. O botão fica fora do rótulo e é lido à parte.
- O status nunca depende só da cor: o título diz "em análise" ou "não aprovada".

## Faça e evite

- **Faça:** mostre o motivo exatamente como o administrador escreveu.
- **Faça:** diga o que fazer em seguida ("Corrija os dados e salve").
- **Evite:** esconder a gestão da barbearia em análise: o dono pode configurar serviços, horários e equipe enquanto espera.

## Código

```tsx
{state.moderation ? (
  <ModerationNotice
    status={state.moderation.status}
    reason={state.moderation.reason}
    onEdit={actions.editSelectedBarbershop}
  />
) : null}
```
