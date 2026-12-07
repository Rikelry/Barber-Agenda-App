# Trocar de conta (AccountSwitcherSheet)

Origem no sistema base: Material 3, bottom sheet modal com lista, no padrão do menu de contas do Google. Situação: Novo. Motivo: trocar entre contas no mesmo aparelho sem sair e entrar de novo (issue #33, 07/12/26). Código em `src/view/components/accountSwitcher/`, aberto pelo Perfil (Conta › Trocar de conta).

## Quando usar

- Para alternar entre contas salvas no aparelho (ex.: conta de cliente e conta de dono), adicionar outra ou tirar uma da lista.

## Quando não usar

- Para sair da conta em uso: use "Sair da conta" no fim do Perfil (com outra conta salva, o app passa para ela).

## Anatomia

1. `BottomSheet` com o título "Trocar de conta".
2. Linhas de conta com `componentSizes.listItem.twoLine` de altura mínima: `Avatar` pequeno, nome em `titleSmall` 700 e e-mail em `bodySmall` `onSurfaceVariant`.
3. Conta em uso: fundo `secondaryContainer`, raio `shapes.large` e ícone `checkCircle` em `primary`. Fica sempre em primeiro.
4. Conta com sessão vencida: linha extra "Sessão expirada · toque para entrar de novo" em `labelSmall` `error`.
5. Remover (`IconButton` com `close`) nas contas que não estão em uso.
6. Rodapé: botão contornado em pílula "Adicionar outra conta" com o ícone `plus`.
7. Nota em `bodySmall`: as contas ficam só neste aparelho.

## Variantes

| Variante | Uso | Tokens |
| --- | --- | --- |
| Conta em uso | A conta aberta agora | `secondaryContainer`, `checkCircle` em `primary` |
| Conta salva | Toque troca na hora | Fundo transparente, ripple `onSurface` |
| Sessão expirada | Toque abre a entrada com o e-mail preenchido | Texto `error` |

## Estados

| Estado | Aparência (tokens) | Comportamento | Acessibilidade |
| --- | --- | --- | --- |
| Padrão | Como na anatomia | Toque na conta troca; na em uso, só fecha | Linha é botão: "nome, e-mail, em uso / toque para usar / precisa entrar de novo" |
| Hover | Não se aplica em toque | — | — |
| Pressionado | Ripple `onSurface` | — | — |
| Foco | Camada de foco do Pressable e do IconButton | — | Ordem: contas, remover, adicionar |
| Desabilitado | Linhas e botões desabilitados enquanto troca ou remove; indicador circular na linha | Evita toque duplo | `accessibilityState.disabled` |
| Erro | Mensagem em `error` abaixo da lista | A conta atual continua | `accessibilityLiveRegion="polite"` |

## Acessibilidade

- Alvos de toque de pelo menos 48 dp: linhas de 64 dp e `IconButton` de 48 dp.
- A conta em uso é anunciada como selecionada (`accessibilityState.selected`).
- O botão de remover diz qual conta: "Remover {nome} deste aparelho".

## Segurança

- Cada conta fica numa chave própria do `expo-secure-store` (`barberagenda.conta.<id>`), e a lista guarda só nome, e-mail e foto. Isso respeita o limite de ~2 KB por chave.
- No máximo 5 contas. Passando disso, sai a usada há mais tempo.
- Sair ou excluir a conta tira só ela da lista.
- Ao trocar, os lembretes da conta anterior são apagados e as abas remontam com os dados da nova conta.

## Faça e evite

- **Faça:** mantenha a conta em uso no topo e marcada.
- **Evite:** permitir remover a conta em uso por aqui (use "Sair da conta").

## Código

```tsx
<AccountSwitcherSheet
  visible={state.accountsOpen}
  accounts={state.accounts}
  busyAccountId={state.busyAccountId}
  error={state.accountsError}
  onClose={actions.closeAccounts}
  onSelect={actions.selectAccount}
  onAdd={actions.addAccount}
  onRemove={actions.removeAccount}
/>
```
