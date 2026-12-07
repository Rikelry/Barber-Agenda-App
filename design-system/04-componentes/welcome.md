# Tela de entrada (WelcomeLayout)

Origem no sistema base: Material 3, bottom sheet (fixo e retrátil), botões e campos de texto. Situação: Novo. Motivo: a entrada do app deixou de ser um formulário de página inteira e virou uma tela de boas-vindas com um sheet retrátil animado no tema claro com as opções de entrar (30/11/26). Código em `src/view/components/welcome/` e na tela `src/view/(auth)/login.tsx`.

## Quando usar

- Na entrada do app, quando não há sessão.

## Quando não usar

- Em telas de dentro do app. Para ações sobre um item, use o BottomSheet modal (`bottom-sheet.md`).

## Anatomia

1. **Fundo:** foto de barbearia em tela cheia (`assets/images/login/fundo.jpg`, `contentFit="cover"`) sobre `color.primary` como cor de apoio, coberta pelo véu `overlay.scrim` (`#000000`) a `overlay.scrimOpacity` (55 %) para garantir leitura sobre áreas claras da foto.
2. **Topo:** só o nome "Barber Agenda", em `headlineMedium` 700 e `overlay.onScrim` (`#FFFFFF`), sem logo.
3. **Boas-vindas:** "Sua barbearia, sua agenda, seu tempo." em `displaySmall` 700 e a descrição em `bodyLarge`, as duas em `overlay.onScrim`.
4. **Sheet retrátil, no tema claro:** segue o tema claro fixo do app. Tem fundo `surface` (`#FFF8F1`), cantos superiores `shapes.extraLargeTop` (28 dp), alça de 32 × 4 dp em `onSurfaceVariant` a `state.disabledContent` com área de toque de 48 dp e padding de 24 dp. Ao expandir, recolher ou trocar para o formulário, a altura do sheet anima suavemente (`motion.duration.medium3`, easing `emphasizedDecelerate`) e a alça acompanha o gesto de arrasto com retorno elástico (`motion.spring.snappy`).
5. **Recolhido (estado inicial):** o sheet fica invisível (sem fundo `surface` nem alça) e só o botão preenchido **Entrar** aparece sobre a foto, com margens laterais de 16 dp (`spacing.lg`). Mudança de 04/12/26.
6. **Expandido, exatamente duas opções:**
   - **Continuar com Google:** botão contornado, com o "G" oficial do Google com 20 dp (`assets/images/login/google-g.svg`).
   - **Entrar com e-mail:** botão preenchido com o ícone `mail`.
7. **Formulário (estado e-mail):** voltar e título, campos de e-mail e senha com rótulo flutuante (a senha com mostrar/esconder), "Esqueci minha senha", Entrar e "Não tem conta? Criar conta".
8. **Botões:** forma de pílula do Material 3 (`shapes.full`) e 56 dp de altura.
9. **Snackbar** no topo, logo abaixo da área segura, para erros gerais (credenciais, rede, Google).
10. **Barra de status** com ícones claros enquanto a tela está aberta.

## Estados

| Estado | Aparência (tokens) | Comportamento | Acessibilidade |
| --- | --- | --- | --- |
| Padrão (recolhido) | Sem fundo nem alça: só "Entrar" sobre a foto | Ao abrir, a frase aparece (opacidade e 16 dp de subida) e o sheet sobe 160 dp (`motion.duration.long4`, easing `emphasizedDecelerate`) | "Entrar" com dica "Mostra as opções de entrar" |
| Expandido | Título, descrição e as duas opções | Tocar em "Entrar" expande com transição suave de altura (`motion.duration.medium3`); arrastar acompanha o dedo e retorna com `motion.spring.snappy`; arrastar para baixo (mais de 48 dp), tocar na alça ou tocar fora do sheet recolhe | Alça é botão ("Mostrar as opções de entrar" / "Recolher") |
| Hover | Não se aplica em toque | — | — |
| Pressionado | Ripple dos botões | — | — |
| Foco | Camada de foco dos botões; borda de foco do campo de texto | — | Ordem: topo, alça, opções, campos |
| Desabilitado | Botões e campos desabilitados enquanto entra ("Entrando...", "Conectando...") | Evita toque duplo | `accessibilityState.disabled` |
| Erro | Campo com borda e texto em `error`; erro geral no Snackbar | Some ao editar o campo ou em 4 s | Snackbar com `accessibilityRole="alert"` |
| E-mail | A frase de boas-vindas sai e o sheet cresce com o formulário; o conteúdo entra com fade e 8 dp de subida (`motion.duration.medium2`) | Voltar retorna às opções e limpa os erros | — |

Com "reduzir movimento" ativo no aparelho, nenhuma animação roda.

## Acessibilidade

- Alvos de toque de pelo menos 48 dp. Os botões principais têm 56 dp.
- Texto `overlay.onScrim` (`#FFFFFF`) sobre o véu `overlay.scrim` (`#000000` a 55 %): no mínimo 4,76:1 mesmo sobre áreas totalmente brancas da foto, igual nos modos claro e escuro.
- O texto do sheet segue o contraste do tema claro (ver `02-tokens.md`).
- A foto de fundo e o véu são decorativos (`accessible={false}`).

## Faça e evite

- **Faça:** mantenha exatamente duas opções de entrar.
- **Faça:** aplique o véu `overlay.scrim` a `overlay.scrimOpacity` sempre que houver texto sobre a foto de fundo.
- **Evite:** outros provedores, entrar como convidado ou login por telefone.
- **Evite:** texto diretamente sobre a foto sem véu de contraste.

## Código

```tsx
<WelcomeLayout
  sheetKey={state.mode}
  compact={state.mode === "email"}
  collapsed={state.mode === "recolhido"}
  onExpand={actions.expand}
  onCollapse={actions.collapse}
>
  {/* opções ou formulário */}
</WelcomeLayout>
```
