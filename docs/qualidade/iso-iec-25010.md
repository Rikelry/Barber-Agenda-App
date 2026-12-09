# Qualidade de software segundo a ISO/IEC 25010 · Barber Agenda

> Documento do roteiro de testes (Passo 15). Descreve como o Barber Agenda endereça cada
> característica de qualidade da **ISO/IEC 25010** e aponta as evidências (código e testes)
> que sustentam cada afirmação. Grupo Perypery Solutions · IFPI Piripiri.

## 1. Objetivo

Registrar, de forma rastreável, o esforço de qualidade do projeto: o que já é verificado por
testes automatizados, quais características de qualidade estão cobertas e quais ainda são
limitações conhecidas.

## 2. Modelo adotado

Usamos a **ISO/IEC 25010** (modelo de qualidade de produto de software). A versão de 2011
define oito características: adequação funcional, eficiência de desempenho, compatibilidade,
usabilidade, confiabilidade, segurança, manutenibilidade e portabilidade. A revisão de 2023
acrescenta *segurança física* (safety) e renomeia a usabilidade para *interação*. Este
documento segue as oito características de 2011, mais difundidas em disciplinas de Engenharia
de Software.

## 3. Como a qualidade é verificada

Comandos do projeto:

```bash
npm test        # jest
npm run check   # node scripts/check-arquitetura.mjs && tsc --noEmit && expo lint
npm run e2e     # maestro test .maestro
```

- `npm run check` roda o verificador de arquitetura (`scripts/check-arquitetura.mjs`), a
  checagem de tipos (`tsc --noEmit`) e o lint (`expo lint`).
- `npm test` executa as suítes unitárias, de integração e de componentes (Jest, preset
  `jest-expo`).
- `npm run e2e` executa os fluxos de ponta a ponta no emulador (Maestro).

## 4. Panorama da suíte

| Métrica | Valor atual |
| --- | --- |
| Suítes de teste | 62 |
| Casos de teste | 896 |
| Cobertura — statements | 73,19% |
| Cobertura — branches | 51,51% |
| Cobertura — functions | 69,18% |
| Cobertura — lines | 72,96% |
| Meta configurada (`jest.config.js`) | 80% nas quatro métricas |

Camadas cobertas com **100% individual** (ou próximo): `src/infra/http` (controllers,
middlewares, rotas, schemas), `src/infra/errors`, `src/infra/utils`, `src/model`,
`src/infra/datasources`, `src/infra/services` e `src/usecase`.

## 5. Mapa das características

| Característica | Subcaracterísticas priorizadas | Como o projeto atende | Evidência principal |
| --- | --- | --- | --- |
| Adequação funcional | completude, correção | Use cases do núcleo + fluxos E2E | `src/usecase`, `.maestro/*.yaml` |
| Eficiência de desempenho | comportamento temporal, uso de recursos | Rate limiting, paginação/consultas | `src/infra/http/middlewares/rateLimiter.ts` |
| Compatibilidade | coexistência, interoperabilidade | React Native + Expo (Android/iOS/web) | `src/infra/http/httpClient.ts` |
| Usabilidade | reconhecimento, acessibilidade | Design system Material 3, estados de tela | `src/view/components`, `design-system` |
| Confiabilidade | tolerância a falhas, recuperação | Tratamento de erros HTTP e de domínio | `src/infra/http/httpClient.ts`, `src/model/errors` |
| Segurança | confidencialidade, autenticidade | JWT, bcrypt, zod, rate limiting, Google | `src/infra/http/middlewares`, `src/infra/utils/jwt.ts` |
| Manutenibilidade | modularidade, testabilidade | MVVM + verificador de arquitetura + cobertura | `scripts/check-arquitetura.mjs`, `jest.config.js` |
| Portabilidade | adaptabilidade, instalabilidade | Expo + contratos de dados plugáveis | `src/di/container.ts`, `src/infra/datasources` |

## 6. Detalhe por característica

### 6.1 Adequação funcional

A lógica de negócio fica em use cases puros, um por regra, em `src/usecase` (autenticação,
usuário, barbearia, profissional, serviço, horários/bloqueios, agendamento, agenda, portfólio,
notificações). Cada use case tem testes unitários com nomes em português que descrevem a regra
(ex.: "não cancela agendamento inexistente").

Fluxos de ponta a ponta cobrem as jornadas críticas:

- `/.maestro/login-cadastro.yaml` — entrar e assistente de criação de conta.
- `/.maestro/criar-agendamento.yaml` — barbearia → serviço → horário → revisão → pedido enviado.
- `/.maestro/cancelar-editar-agendamento.yaml` — reagendar e cancelar.

### 6.2 Eficiência de desempenho

O servidor aplica **rate limiting** com `express-rate-limit` em
`src/infra/http/middlewares/rateLimiter.ts` (`authLimiter` para autenticação e `apiLimiter`
para o restante), evitando abuso e preservando a responsividade. Consultas e paginação ficam
nos repositórios/datasources (`src/infra/datasources`), cobertos por testes.

Limitação: não há testes de carga/capacidade medindo latência sob concorrência.

### 6.3 Compatibilidade

O app é feito em **React Native + Expo**, com foco em Android, mas preparado para iOS e web. O
cliente HTTP `src/infra/http/httpClient.ts` tem caminhos distintos por plataforma — no
navegador, o upload lê a imagem como `Blob`; no aparelho, converte para bytes. Esses caminhos
são exercitados em `__tests__/integration/httpClientErros.test.ts`, alternando `Platform.OS`.

### 6.4 Usabilidade

A interface segue o design system Material 3 (`design-system/` e `src/view/components`),
com tokens centralizados e estados padronizados de tela (carregando, vazio, erro) via
componentes reutilizáveis. Os testes de componente usam `@testing-library/react-native`
priorizando `getByRole`/`getByText`/`getByLabelText`, o que reforça rótulos e papéis
acessíveis.

Limitação: não há testes automatizados com leitor de tela real nem verificação de contraste
em pipeline.

### 6.5 Confiabilidade

Erros de domínio são modelados em `src/model/errors` (`DomainError`) e traduzidos
consistentemente pelo cliente HTTP (`src/infra/http/httpClient.ts`) a partir do status da
resposta: 400/409/429 → dados inválidos, 401 → sessão/credenciais, 403 → não autorizado,
404 → não encontrado, 503 → servidor indisponível. Cada um desses ramos tem teste dedicado
(`__tests__/integration/httpClientErros.test.ts`), além do `errorHandler`
(`src/infra/http/middlewares/errorHandler.ts`) no servidor.

Os use cases cobrem casos de borda (identificadores inexistentes, conflitos de horário,
permissões) com testes nomeados pela regra. Os fluxos E2E validam a recuperação em jornadas
reais.

### 6.6 Segurança

- **Senhas:** hash com **bcrypt** (`SALT_ROUNDS`) no cadastro e na redefinição
  (`src/usecase/CadastrarUsuarioUseCase.ts`, `AutenticarUsuarioUseCase.ts`,
  `RedefinirSenhaUseCase.ts`, `AtualizarUsuarioUseCase.ts`).
- **Sessão:** tokens **JWT** assinados em `src/infra/utils/jwt.ts` e validados pelos
  middlewares `autenticar` e `autorizar` (`src/infra/http/middlewares/autenticar.ts`), que
  aplicam controle por perfil (papéis).
- **Entrada:** esquemas **zod** (`src/infra/http/schemas`) validados pelo middleware
  `validate` (`src/infra/http/middlewares/validate.ts`), retornando 400 com detalhes.
- **Login social:** verificação de ID token do Google em
  `src/infra/services/GoogleTokenVerifier.ts`, com teste dedicado.
- **Força bruta:** `authLimiter` limita tentativas de autenticação.

Cobertura inclui controllers, middlewares, rotas e schemas a 100%; verificação do token
Google e autenticação de usuário têm suíte própria.

### 6.7 Manutenibilidade

A arquitetura é **MVVM em camadas** (`src/usecase`, `src/viewmodel`, `src/view`, `src/model`,
`src/infra`, `src/di`), com regras de dependência verificadas automaticamente por
`scripts/check-arquitetura.mjs` dentro de `npm run check`, junto de `tsc --noEmit` e
`expo lint`. A meta de **80% de cobertura** está versionada em `jest.config.js`, e os arquivos
sem código executável (barrels, tipos, contratos e bootstrap) são excluídos para não distorcer
as métricas. As convenções do projeto ficam em `AGENTS.md`.

### 6.8 Portabilidade

O projeto usa **Expo**, permitindo empacotar para Android, iOS e web. O acesso a dados é
definido por contratos (`src/model/datasources`, `src/model/services`) com implementações
plugáveis — HTTP, demonstração (`src/infra/datasources/demoDataSources.ts`) e Supabase —
selecionadas no container de injeção de dependências (`src/di/container.ts`). Os testes rodam
sob `jest-expo` sem depender de serviços externos reais, graças a mocks das dependências
externas.

## 7. Limitações e próximos passos

- **Cobertura global abaixo da meta.** Hoje em 73,19% (statements) contra o limiar de 80%. A
  lacuna está concentrada em `src/view` (telas) e `src/viewmodel`; os componentes
  (`src/view/components`) já são cobertos por outra frente do grupo. O fechamento depende da
  cobertura das telas.
- **Sem testes de desempenho/carga** e **sem testes de acessibilidade com leitor de tela
  real**.
- **E2E exige emulador:** `npm run e2e` precisa de Metro em modo demonstração
  (`EXPO_PUBLIC_USE_MOCK=1`) e `adb reverse tcp:8081 tcp:8081`.

## 8. Referências

- ISO/IEC 25010:2011 — *Systems and software Quality Requirements and Evaluation (SQuaRE) —
  System and software quality models*.
- ISO/IEC 25010:2023 — revisão do modelo de qualidade de produto.
- Documentação interna: `docs/harness/01-arquitetura-mvvm.md`,
  `docs/architecture/mvvm-sofisticado.md`.
- `AGENTS.md` e `jest.config.js` (regras e meta de cobertura).

## 9. Uso de IA

Este documento foi redigido com apoio de assistente de IA e revisado pelo grupo, seguindo a
mesma prática registrada no `README.md`. As decisões finais são de responsabilidade dos
integrantes.
