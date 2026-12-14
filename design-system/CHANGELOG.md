# Changelog

Versões no formato `MAIOR.MENOR.CORREÇÃO`. Mudança grande = versão nova (ex.: 2.4.1 → 3.0.0).

## 0.1.0 · 21/10/26

- Primeira versão do sistema, apresentada na aula de 21/10.
- **Responsáveis:** TODO
- **Mudanças:** TODO
- Ajustes feitos após o teste com IA: TODO

## 0.1.1 · 26/10/26

- Atualização do sistema de design apresentado na aula de 21/10.
- **Responsáveis:** @Rikelry
- **Mudanças:** Reformulação das cores primarias do app e reajuste para o Material Design 3 Expressive
- Ajustes feitos manualmete: Reajuste das cores primarias

## 0.1.2 · 28/10/26

- Auditoria e padronização completa de tokens, cores e acessibilidade.
- **Responsáveis:** @Rikelry e assistente de IA
- **Mudanças:**
  - Padronização canônica da nomenclatura de tokens em todos os documentos (substituição dos legados `color.action`/`color.on-action` por `color.primary`/`color.on-primary` e alinhamento dos tokens tipográficos com a escala M3).
  - Recuperação das 5 cores originais de marca da equipe (`orange-500` `#FF8500`, `amber-700` `#CC7D29`, `ochre-700` `#996D3D`, `brown-700` `#66523D`, `brown-900` `#332E29`) como valores primitivos documentados.
  - Distinção explícita entre primitivos brutos de curvatura (`radius-0` a `radius-full`) e papéis semânticos (`radius.none` a `radius.full`), adicionando `field.radius` e `card.radius` aos tokens de componente.
  - Correção da tabela de acessibilidade (`06-acessibilidade.md`) com cálculo reproduzível de luminância e contraste conforme WCAG 2.2 AA, diferenciando requisitos documentados de testes pendentes de homologação em dispositivos reais.
  - Validação e correção do exemplo JSON parcial (W3C DTCG) e eliminação de links quebrados em fluxos (`05-padroes.md`).

## 0.2.0 · 12/11/26

- Fixação do esquema de cor a partir da marca.
- **Responsáveis:** @jose2gabriel
- **Mudanças:**
  - `brand.source.primary` confirmado como `orange-500` (`#FF8500`).
  - Papéis semânticos de cor (claro e escuro) gerados com `SchemeFidelity` do Material e aplicados em `src/view/theme.ts`, substituindo o roxo padrão do M3.
  - Contraste dos pares texto/fundo principais medido e registrado no `02-tokens.md` (todos acima de 4,5:1).
  - `color.focus` continua pendente de definição.

## 0.2.1 · 15/11/2026

- Primeira versão do sistema de design do **Barber Agenda**, baseada no Material Design 3 e adaptada à identidade visual do aplicativo.
- **Responsáveis:** Equipe de desenvolvimento do Barber Agenda.
- **Mudanças:**
  - Definição dos princípios de design e da identidade visual.
  - Criação de tokens de cores, tipografia, espaçamento, formas, elevação e movimento.
  - Documentação dos fundamentos visuais e das regras de uso.
  - Definição dos padrões de autenticação e agendamento de serviços.
  - Documentação dos critérios de acessibilidade, incluindo contraste, áreas de toque, foco e leitores de tela.
- **Ajustes feitos após o teste com IA:** Revisão da consistência entre os arquivos, padronização dos nomes dos tokens e verificação das combinações de contraste nos modos claro e escuro. Foram documentadas melhorias para manter a navegação simples, os feedbacks claros e os fluxos de agendamento confiáveis.

## 0.3.0 · 24/11/26

- Redesign da tela Início com nova paleta marrom, bege e creme.
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - Primitivos novos `brown-950`, `brown-800`, `brown-900`, `beige-100/200/300`, `cream-50`, `taupe-500` e `green-600`; o modo claro de `src/view/theme.ts` passa a usá-los em todo o app.
  - `green-600` vira o verde semântico de "Confirmado" (substitui o `#2E7D32` pendente).
  - Tokens novos `color.container`, `color.secondary-container`, `color.success` e de sobreposição (`overlay.scrim`, `overlay.status-tint`).
  - Barra inferior com fundo bege, cantos superiores arredondados e traço sob a aba ativa.
  - Conflitos de contraste do `taupe-500` e do texto verde registrados em `02-tokens.md`.
  - Cabeçalho do Início com arcos decorativos (`overlay.header-pattern`) e categorias com ilustrações SVG próprias (Cabelo, Barba, Combo, Sobrancelha), no lugar dos ícones genéricos.
  - Categorias do Início trocadas por chips em cápsula (Tudo, Cabelo, Barba, Combo, Sobrancelha), sem ícones; as ilustrações SVG das categorias foram removidas.
  - Detalhe da barbearia redesenhado: foto em largura total com informações sobre degradê, voltar sobre a foto, galeria de trabalhos, abas preenchidas (`Tabs` variante `filled`), cards de serviço com foto e cards de profissional com "Escolher". Token novo `overlay.control-scrim`.
  - Cabeçalho do Início com o nome do app ("Barber Agenda") no lugar de "Encontre seu estilo" e barra de busca que filtra as barbearias por nome ou endereço.
  - Logo do app (calendário com pente e tesoura, `assets/images/logo.svg`) aplicado ao ícone do app (Android adaptativo com fundo `#27100A`, iOS e web), à splash (fundo `cream-50`) e à marca do login (112 dp).
  - Agenda com pedidos de horário: status "Aguardando aprovação" e "Recusado", cards de solicitação com Aprovar/Recusar/Sugerir outro horário, agenda da barbearia para o dono e tela Remarcar (`design-system/04-componentes/agenda.md`).
  - Dono que também atende: card "Você também atende aqui?" na tela Profissionais; ao entrar na equipe ganha a aba Trabalho com a própria agenda e os pedidos dele.
  - Segmented button do Material 3 (`segmented-button.md`, tokens oficiais: 40 dp, pontas arredondadas, contorno de 1 dp, selecionado em `secondary-container` com ✓) em Próximos | Histórico, Serviços | Profissionais e Recorrente | Pontual; as variantes "segmentada" e "preenchida" das Tabs saíram.
  - Texto secundário (`color.on-surface-variant`) passa a `brown-700` `#79583F`, mais suave, com contraste acima de 4,5:1 nos fundos claros e bege.
  - Perfil reorganizado como central da conta (`perfil-menu.md`): Identificação, CONTA, TRABALHO e MINHA BARBEARIA por papel, com itens de duas linhas no estilo do menu da conta Google; saiu "Trocar senha"; Sair da conta com confirmação.
  - Editar e Nova barbearia: identificação com foto, nome e botão de câmera; seções INFORMAÇÕES GERAIS e ENDEREÇO; outlined text fields com rótulo flutuante do Material 3 (`floatingLabel`); Número ao lado do Complemento/Bairro e Cidade ao lado do Estado.
  - Aba Gestão do dono passa a ser a "Agenda e solicitações" da barbearia (chips para trocar entre barbearias); a lista "Minhas barbearias" saiu (edição pelo Perfil).
  - Aba do dono renomeada para "Trabalho" (ícone de relógio, igual à do barbeiro); o dono que também atende tem uma aba só, e os pedidos dele aparecem na agenda da barbearia.

## 0.4.0 · 27/11/26

- Aba Trabalho redesenhada (barbeiro e dono).
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - **Telas:** seletor compacto de barbearia (menu M3), calendário semanal com ponto nos dias com horários, solicitações do dia em cards compactos e agenda do dia em linha do tempo enxuta.
  - **Indicadores:** os quatro cards de indicadores saíram da tela.
  - **Componentes novos:** Bottom sheet (detalhes e sugerir outro horário), Dialog (recusar com motivo) e Snackbar (avisos das ações). As specs estão em `04-componentes/`.
  - **Status:** oito, sempre com texto (Pendente, Aguardando cliente, Confirmado, Em andamento, Concluído, Não compareceu, Recusado, Cancelado), com o token novo `color.pending` (`amber-200` com `amber-900`, 9,1:1).
  - **Tamanhos:** `componentSizes.agenda` (ponto do dia, coluna da hora, trilho, alça e limites do sheet).
  - **Telas removidas:** "Remarcar horário" e "Agenda da barbearia" (substituídas pelos bottom sheets da aba Trabalho).

## 0.5.0 · 30/11/26

- Navegação e entrada no app no Material 3 Expressive; tema único claro.
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - **Barra de navegação:** barra flexível do M3 com 64 dp. A aba ativa tem pílula preenchida em `color.primary` e ícone em `color.on-primary`, com indicador de 56 × 32 dp (40 dp de altura no layout horizontal, a partir de 600 dp). Os ícones vêm só do MaterialCommunityIcons, contornado quando inativo e preenchido quando ativo. Há tokens novos em `tabBar` (`tab-bar.md`).
  - **Entrada (login):** só o nome do app, sem logo nem imagens de terceiros, sobre foto de fundo própria. Embaixo fica um painel claro que se recolhe e se expande com o botão "Entrar" ou arrastando a alça, com duas opções: Google e e-mail. Componente novo `welcome.md`; o Snackbar ganha `topOffset` para não ficar sob o painel.
  - **Tema:** o modo escuro saiu do app, que passa a usar só o esquema claro (`userInterfaceStyle: "light"`).
  - **Meus agendamentos:**
    - No card, Cancelar fica contornado em `color.error` à esquerda e Reagendar preenchido à direita.
    - A confirmação mostra Voltar contornado em `color.error` e "Sim, cancelar" preenchido em `color.error`.
    - "Quer agendar outro?" leva ao Início.
  - **Revisão do agendamento:** sai o botão "Alterar profissional ou horário".
  - **Lembretes:** notificação nativa 1 hora antes de cada horário confirmado. A permissão é pedida ao abrir o app.

## 0.5.1 · 01/12/26

- Botões em pílula, cadastro completo no login com Google e ajustes finos de telas.
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - **Botões em pílula:** o botão comum do M3 usa cantos totalmente arredondados (`radius.full`) em Criar conta, Nova barbearia e Complete seu cadastro.
  - **Componente novo `AccountTypeOption`:** cartão de escolha do tipo de conta (Quero agendar / Tenho uma barbearia), com ícone, título, descrição e estado selecionado, que é compartilhado pelo cadastro e pela tela de completar cadastro.
  - **Tela nova "Complete seu cadastro":**
    - Aparece no primeiro login com Google e pede o tipo de conta e o celular.
    - Também tem "Usar outra conta".
    - Barbeiros continuam sendo adicionados pelo dono.
  - **Meus agendamentos:** na confirmação de cancelamento, Voltar passa a contornado na cor padrão, sem vermelho. Só "Sim, cancelar" continua em `color.error`.
  - **Perfil:** em "Sair da conta?", o Cancelar passa de botão de texto a contornado, ao lado de Sair preenchido em `color.error`.
  - **Cabeçalho do Início:** sem os cantos inferiores arredondados, por decisão do produto (`cards-inicio.md`).
  - **Portfólio:** a foto do portfólio e os trabalhos da equipe perdem o botão "Quero este corte".
  - **Cards das barbearias no Início:** sai o selo "Aberto agora"/"Fechado agora" (`OpenNowBadge` removido).
  - **Detalhe da barbearia:** o endereço fica sublinhado e, ao tocar, abre no app de mapas (Android escolhe o app; iOS abre o Apple Maps; sem app, Google Maps no navegador).

## 0.5.2 · 04/12/26

- Moderação do portfólio e ajustes de telas para a versão 3 do teste fechado.
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - **Foto do portfólio:**
    - quem publicou e o **dono da barbearia** veem **Excluir foto**, contornado em `color.error`;
    - os demais veem **Denunciar foto**, um botão de texto.
    - As duas ações pedem confirmação no rodapé: "Voltar" contornado e a ação preenchida em `color.error`.
    - Depois de denunciar, aparece o agradecimento no lugar do botão.
  - **Nome da barbearia:** no máximo **20 caracteres**. O campo não deixa passar e mostra o contador (ex.: `12/20`) como texto de apoio.
  - **Detalhe da barbearia sem foto:** o ícone de loja sai do centro, onde ficava por baixo do nome, e vai para o alto, alinhado com o botão voltar, em 32 dp.
  - **Calendário da aba Trabalho:** o título mostra o mês do **dia escolhido**, e não o da segunda-feira da semana.
  - **Tela de entrada recolhida:** o sheet claro e a alça saem; só o botão **Entrar** fica sobre a foto, com margens de 16 dp (`spacing.lg`). Expandido, o sheet continua igual.
  - **Sessão expirada:** o app volta para a entrada e mostra o aviso "Sua sessão expirou. Entre de novo."

## 0.5.3 · 07/12/26

- Esqueletos de carregamento fiéis ao layout de cada tela (issue #31).
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - Novo componente **Esqueleto de carregamento** (`skeleton.md`): `SkeletonBlock` e as variantes Início, lista, formulário, grade de fotos, perfil, detalhe com capa, foto e agenda.
  - `ScreenState` ganhou `loadingSkeleton` (esqueleto da tela) e `loadingVariant="spinner"` (Meu portfólio e Meu perfil profissional, issue #32).
  - **FAB:** fica a `insets.bottom + spacing.lg` da borda de baixo e a lista reserva espaço para ele (issue #29, `fab.md`).

## 0.5.4 · 07/12/26

- Moderação de barbearias novas (issue #30).
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - Novo componente **Aviso de moderação** (`aviso-moderacao.md`): "Barbearia em análise", em âmbar como o selo Pendente, e "Barbearia não aprovada", em `errorContainer` com o motivo. Aparece na aba Trabalho do dono e em Editar barbearia.
  - Nova tela **Barbearias em análise** (administrador): cards com foto, nome, endereço, telefone e dono, com Recusar (pede o motivo num `Dialog`) e Aprovar. Fica no Perfil, na seção **Administração**.
  - **Nova barbearia:** texto de apoio avisando que ela passa por análise antes de aparecer para os clientes.
  - **Perfil:** etiqueta "Administrador" (ícone `lock`) nas funções.

## 0.5.5 · 07/12/26

- Trocar de conta sem sair (issue #33).
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - Novo componente **Trocar de conta** (`troca-de-conta.md`): folha com as contas salvas, a em uso marcada em `secondaryContainer`, aviso de sessão expirada, remover conta e "Adicionar outra conta".
  - **Perfil:** item "Trocar de conta" na seção Conta. "Sair da conta" passa para outra conta salva, se houver.
  - **Entrada:** no modo "Adicionar outra conta", botão Fechar no topo e textos próprios. Cancelar volta para a conta atual sem mudar nada.

## 0.5.6 · 11/12/26

- Máscara de CEP (issue #46), denúncia de barbearia e sanções do administrador (issue #47).
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - **CEP:** máscara `XXXXX-XXX` enquanto digita, só números e no máximo 8 dígitos, em Nova e Editar barbearia.
  - Novo componente **Opções de escolha única** (`radio.md`, Material 3 Radio button): linha de 48 dp, círculo `primary` quando marcado.
  - **Detalhe da barbearia:** botão redondo no canto direito da foto: **Denunciar barbearia** (`flag`) para quem não é o dono e **Moderar barbearia** (`shield`) para o administrador.
  - **Diálogos** Denunciar barbearia (motivo e, com "Outro", o relato) e Moderar barbearia (ação Dar aviso, Bloquear, Banir ou Reativar e diretriz violada, as duas em opções de escolha única, e mensagem ao dono; a ação não usa Segmented button porque três rótulos com o ✓ não cabem na largura do diálogo). O conteúdo do `Dialog` passa a rolar quando não cabe na tela.
  - **Moderação** (antes "Barbearias em análise"): abas Novas, Denúncias e Bloqueadas. No Perfil, o item vira "Moderação" com o ícone `shield`.
  - **Aviso de moderação:** novas variantes Aviso da equipe (âmbar), Bloqueada e Banida (`errorContainer`).
  - Novos ícones: `flag`, `shield`, `warning`, `block`, `radioOn`, `radioOff`.
  - **Detalhe da barbearia:** quando ela não está aprovada (só o dono e o administrador chegam nela), o Aviso de moderação aparece abaixo da foto; o administrador vê um texto próprio (`description`).
  - **Editar barbearia banida:** só leitura, com campos e foto desabilitados e sem "Salvar alterações".

## 0.5.7 · 14/12/26

- Barra de navegação nativa no Android.
- **Responsáveis:** @jose2gabriel e assistente de IA
- **Mudanças:**
  - **Android:** a barra inferior passa a ser a `NavigationBar` nativa do Material 3 (Jetpack Compose, `@expo/ui/jetpack-compose`), com as cores do tema atual (indicador `primary`, fundo `surface-container`). Indicador, animação, ripple, acessibilidade e área segura vêm do componente nativo.
  - **iOS e web:** sem mudança; continuam com a `TabBar` em React Native.
  - Ícones da barra no Android em vector drawable XML (`assets/images/navigation/`), os mesmos do Material Design Icons.
  - Limitações registradas em `tab-bar.md`: altura de 80 dp do componente nativo e sem a variante horizontal em tablets.

