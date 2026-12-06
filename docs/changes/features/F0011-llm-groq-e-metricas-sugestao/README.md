# F0011 — LLM da sugestão de categoria passa para o Groq e métricas de acerto da sugestão

| | |
| :--- | :--- |
| **Tipo** | Feature — [issue #53](https://github.com/DiogoMMP/Poupa-me/issues/53) "[Feat/Bug] Treinar a IA para a categorização automática" (fases 3 e 4 da issue) |
| **Branch** | `feature/categorizacao-modelo-proprio` (base: `develop`), a mesma do F0009, que ainda não foi integrado |
| **Estado** | Aprovado |
| **Âmbito** | A camada 3 da sugestão (LLM) deixa o Hugging Face Inference e passa a chamar o Groq por uma API compatível com a da OpenAI, configurada por variáveis de ambiente e sem dependências npm novas; a dependência `@huggingface/inference` sai. Novo endpoint `GET /ia-categorizacao/metricas` com a taxa de acerto da sugestão (total, por origem e por mês) e um cartão novo na página de Estatísticas. |
| **Verificação** | `backend`: `npm run build`, `npm run lint`, `npm test`. `frontend`: `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`. Passos manuais (chave Groq real, Postgres, browser) listados em §4. |

## 1. Situação

O F0009 (mesma branch, [`docs/changes/features/F0009-categorizacao-modelo-proprio/`](../F0009-categorizacao-modelo-proprio/README.md)) pôs a sugestão de categoria em 3 camadas: histórico do utilizador → modelo próprio num Hugging Face Space (cliente pronto, desligado até ao F0010) → LLM no Hugging Face Inference. Desde então:

- A conta Hugging Face do utilizador é free e está com **Credits $0.00 / Inference Usage $0.00**. Todas as chamadas da camada 3 falham com `InferenceClientProviderApiError: Failed to perform inference: Purchase pre-paid credits to continue using Inference Providers. Alternatively, subscribe to PRO to get monthly included credits.` (log do backend local, 2026-11-15). Antes disso, em produção, falhavam com `model_not_supported` para `Qwen/Qwen2.5-7B-Instruct`. A camada 3 está, na prática, sempre desligada.
- O utilizador decidiu substituir o HF Inference pelo **Groq**, só o Groq (sem Gemini, por privacidade: no free tier do Gemini os dados enviados podem ser usados pela Google). O Groq tem free tier sem cartão e uma API compatível com a da OpenAI (`https://api.groq.com/openai/v1/chat/completions`). As fontes públicas não concordam sobre que modelos estão no free tier nem sobre os limites exatos (uma diz que o `llama-3.1-8b-instant` passou a Enterprise em agosto de 2026), por isso o modelo tem de ser configurável e o utilizador confirma-o na consola do Groq.
- As colunas `categoria_sugerida_id` e `origem_sugestao` (F0009) passam a ser preenchidas em cada transação criada com sugestão, mas não há forma de ver o acerto da sugestão (fase 4 da issue).

**Evidência:**

- [`backend/src/services/IACategorizacao/IACategorizacaoService.ts`](../../../../backend/src/services/IACategorizacao/IACategorizacaoService.ts): `import { InferenceClient } from "@huggingface/inference"`; o construtor cria `new InferenceClient(config.ai.hfToken)`; `sugerirPeloLlm(description, candidatas, tipo)` chama o método protegido `pedirAoLlm(description, labels, tipo)`, que faz `this.client.chatCompletion({ model: config.ai.model, messages: [system, user], max_tokens: 15 })` e devolve `choices[0]?.message?.content`. O prompt usa `nomeDoMovimento(tipo)` (exportado do mesmo ficheiro). O resto (candidatas, histórico, Space, fallback para o modelo abaixo do limiar, `Result.ok(null)` quando ninguém sugere) não muda nesta change.
- [`backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts`](../../../../backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts): substitui o LLM com uma subclasse `ServicoTeste` que redefine `pedirAoLlm`; o Space com `jest.spyOn(CategorizadorSpaceClient.prototype, 'predict')`; escreve `config.ai.*` antes de construir o service.
- [`backend/src/services/IACategorizacao/CategorizadorSpaceClient.ts`](../../../../backend/src/services/IACategorizacao/CategorizadorSpaceClient.ts): padrão a seguir para um cliente externo isolado (timeout por `Promise.race`, erros → `null` com `logger.error`, validação da resposta).
- [`backend/src/config/index.ts`](../../../../backend/src/config/index.ts) `ai`: `hfToken: process.env.HF_TOKEN` (usado pelo LLM e pelo Space), `model: process.env.HF_MODEL ?? 'Qwen/Qwen2.5-7B-Instruct'`, `spaceId`, `spaceTimeoutMs`, `limiarConfianca`, `categoriasExcluidas`.
- [`backend/package.json`](../../../../backend/package.json): dependência `@huggingface/inference`, usada só em `IACategorizacaoService.ts` (verificado com grep em `backend/src`). O backend corre em Node 22 (Dockerfile `node:22-alpine`), que tem `fetch` e `AbortController` globais.
- [`backend/.env.example`](../../../../backend/.env.example): secção "Categorização automática (IA)" com `HF_TOKEN`, `HF_MODEL`, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS`, `IA_LIMIAR_CONFIANCA`, `IA_CATEGORIAS_EXCLUIDAS`.
- [`CLAUDE.md`](../../../../CLAUDE.md): a linha "Category suggestion" descreve a camada 3 como "LLM on HF Inference (`HF_TOKEN`, model `HF_MODEL`, …)"; a secção Config exige uma linha no `.env.example` por cada variável nova.
- [`backend/src/persistence/entities/TransacaoEntity.ts`](../../../../backend/src/persistence/entities/TransacaoEntity.ts): colunas `categoria_id`, `categoria_sugerida_id` (nullable, FK `ON DELETE SET NULL`), `origem_sugestao` (`historico` | `modelo` | `llm`, nullable), `user_domain_id`, `is_pagamento_cartao`, `created_at`.
- [`backend/src/repos/Transacao/TransacaoRepo.ts`](../../../../backend/src/repos/Transacao/TransacaoRepo.ts) `findHistoricoDescricoes`: exemplo de query agregada com `createQueryBuilder` + `getRawMany`, a seguir para a query das métricas. Interface em [`backend/src/repos/Transacao/IRepos/ITransacaoRepo.ts`](../../../../backend/src/repos/Transacao/IRepos/ITransacaoRepo.ts).
- [`backend/src/api/middlewares/isAuth.ts:134-139`](../../../../backend/src/api/middlewares/isAuth.ts): `getEffectiveUserId(req)` devolve `undefined` para Admin (todos os utilizadores) ou o id do próprio utilizador.
- [`backend/src/controllers/IACategorizacao/IACategorizacaoController.ts`](../../../../backend/src/controllers/IACategorizacao/IACategorizacaoController.ts) e [`backend/src/api/routes/IACategorizacaoRoute.ts`](../../../../backend/src/api/routes/IACategorizacaoRoute.ts): `GET /ia-categorizacao/sugerir` com `isAuth` e OpenAPI inline; a rota de estatísticas ([`backend/src/api/routes/EstatisticasRoute.ts`](../../../../backend/src/api/routes/EstatisticasRoute.ts)) também só usa `isAuth`.
- Frontend: [`frontend/src/app/features/ia-categorizacao/ia-categorizacao.service.ts`](../../../../frontend/src/app/features/ia-categorizacao/ia-categorizacao.service.ts) (`sugerir`) e [`frontend/src/app/features/ia-categorizacao/dto/ia-categorizacao.dto.ts`](../../../../frontend/src/app/features/ia-categorizacao/dto/ia-categorizacao.dto.ts). Página de Estatísticas em `frontend/src/app/features/estatisticas/components/estatisticas.{component.ts,component.html,component.css,view-model.ts}`: filtros de mês/ano, conteúdo dentro de `<ng-container *ngIf="(hasBancoSelected$ | async); else noBancoTemplate">`, cartões `.card` e `.chart-card` com `ngx-charts` (`@swimlane/ngx-charts` já instalado), view-model com `BehaviorSubject`s e `NotificationService`. Rota `/estatisticas` para `Admin` e `User`.
- Não há hooks de commit no repo.

**Inventário:**

- **A. Cliente LLM compatível com a API da OpenAI (backend)**: novo `LlmClient` com `fetch`, timeout e validação.
- **B. Camada 3 passa a usar o `LlmClient`**: `IACategorizacaoService`, config, remoção do HF Inference e da dependência `@huggingface/inference`.
- **C. Query das métricas (backend)**: método novo no `ITransacaoRepo`/`TransacaoRepo`.
- **D. Métricas no service, controller e rota (backend)**: DTO, agregação, `GET /ia-categorizacao/metricas`.
- **E. Cartão "Sugestão automática de categorias" (frontend)**: DTO, serviço, view-model e template da página de Estatísticas.
- **F. Documentação e configuração**: `backend/.env.example`, `CLAUDE.md`.

**Escala:** 1 cliente novo (~1 ficheiro), 1 dependência npm removida, 0 dependências novas, 1 método de repo, 1 endpoint novo, 1 DTO novo no backend e 1 no frontend, 1 cartão novo numa página existente, 2 ficheiros de teste Jest novos ou alterados.

## 2. Resultado pretendido

**Camada 3.** Quando o histórico e o modelo próprio não dão uma sugestão aceite, o backend pede ao Groq a categoria, com o mesmo prompt de hoje e só com as categorias candidatas. Se o Groq responder uma candidata, a sugestão vem com origem `llm`. Se o Groq falhar (sem chave, limite atingido, timeout, erro HTTP, resposta vazia ou fora das candidatas), o fluxo segue como hoje: modelo abaixo do limiar, se houver, senão 204. Trocar de modelo ou de fornecedor compatível com a API da OpenAI faz-se só nas variáveis de ambiente. O Hugging Face continua a ser usado para o Space (camada 2, `HF_TOKEN` + `HF_SPACE_ID`), mas já não para o LLM.

**Métricas.** Na página de Estatísticas aparece um cartão novo, **"Sugestão automática de categorias"**, com o acerto da sugestão nos últimos 12 meses, em todas as contas do utilizador (ou de todos os utilizadores, para Admin):

- três números: sugestões feitas, sugestões aceites e taxa de acerto;
- uma tabela por origem (Histórico, Modelo próprio, LLM) com sugestões, aceites e taxa;
- um gráfico de barras com a taxa de acerto por mês.

Uma sugestão é **aceite** quando a categoria gravada na transação é igual à sugerida (`categoria_id = categoria_sugerida_id`). Sem transações com sugestão no período, o cartão mostra "Ainda não há transações criadas com sugestão automática." em vez dos números.

**Decisões:**

- **Fornecedor:** só o Groq. Sem Gemini (os dados do free tier podem ser usados pela Google) nem outros fornecedores na cadeia. O cliente é genérico para a API da OpenAI, para se poder trocar de fornecedor sem código, mas a configuração por omissão é a do Groq.
- **Configuração** em `config.ai.llm` (substitui `config.ai.model`):
  - `baseUrl: process.env.LLM_BASE_URL ?? 'https://api.groq.com/openai/v1'`;
  - `apiKey: process.env.LLM_API_KEY` (chave do Groq; sem ela a camada 3 é saltada, como o Space sem `HF_SPACE_ID`);
  - `model: process.env.LLM_MODEL ?? 'llama-3.1-8b-instant'`;
  - `timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000)`.
  `HF_MODEL` deixa de existir. `HF_TOKEN` fica, só para o Space. Os nomes são genéricos (`LLM_*`) e não `GROQ_*` porque o cliente serve qualquer fornecedor compatível; o `.env.example` explica que, por omissão, é o Groq.
- **`LlmClient`** (`backend/src/services/IACategorizacao/LlmClient.ts`), no estilo do `CategorizadorSpaceClient`:
  - construído com `{ baseUrl, apiKey, model, timeoutMs }` e o logger;
  - `completar(messages: Array<{ role: 'system' | 'user'; content: string }>, maxTokens: number): Promise<string | null>`;
  - faz `POST ${baseUrl}/chat/completions` com `fetch`, headers `Authorization: Bearer <apiKey>` e `Content-Type: application/json`, body `{ model, messages, max_tokens: maxTokens, temperature: 0 }`, e um `AbortController` com `timeoutMs`;
  - resposta não-2xx → `null` com `logger.error` do status e de no máximo 300 caracteres do corpo; timeout, erro de rede, JSON inválido ou `choices[0].message.content` que não seja string não vazia → `null` com `logger.error`;
  - **nunca** regista a chave nem os headers.
- **No `IACategorizacaoService`:** sai o `InferenceClient`. O construtor cria `this.llmClient = config.ai.llm.apiKey ? new LlmClient(...) : null`. `pedirAoLlm(description, labels, tipo)` mantém a assinatura e o prompt de hoje (incluindo `nomeDoMovimento`) e passa a devolver `await this.llmClient.completar(messages, 15) ?? undefined`. Sem `llmClient`, `sugerirPeloLlm` devolve `null` sem chamar `pedirAoLlm` nem registar erro. `temperature: 0` torna a resposta estável para o mesmo pedido.
- **Dependência `@huggingface/inference`** removida do `backend/package.json` (e do lock com `npm uninstall`), porque mais nada a usa.
- **Query das métricas:** novo método `findMetricasSugestao(userDomainId: string | undefined, desde: Date): Promise<IMetricaSugestaoLinha[]>` no `ITransacaoRepo`, com o tipo `IMetricaSugestaoLinha = { origem: string; ano: number; mes: number; sugestoes: number; aceites: number }` exportado do mesmo ficheiro. SQL equivalente: `SELECT origem_sugestao, EXTRACT(YEAR FROM created_at), EXTRACT(MONTH FROM created_at), COUNT(*), SUM(CASE WHEN categoria_id = categoria_sugerida_id THEN 1 ELSE 0 END) FROM transacao WHERE categoria_sugerida_id IS NOT NULL AND origem_sugestao IS NOT NULL AND is_pagamento_cartao = false AND created_at >= :desde [AND user_domain_id = :userDomainId] GROUP BY 1, 2, 3`. Sem `userDomainId` (Admin) não filtra por utilizador. Os números vindos do `pg` (strings) são convertidos com `Number()`.
- **Período:** os últimos 12 meses de calendário, incluindo o atual. `desde` = dia 1, 00:00, do mês 11 meses antes do atual, na hora do servidor.
- **DTO** `backend/src/dto/IMetricasSugestaoDTO.ts`:
  - `IContagemSugestaoDTO = { sugestoes: number; aceites: number; taxaAcerto: number | null }` (`taxaAcerto` entre 0 e 1, `null` quando `sugestoes` é 0);
  - `IMetricasSugestaoDTO = { desde: string /* AAAA-MM-DD */; total: IContagemSugestaoDTO; porOrigem: Array<{ origem: 'historico' | 'modelo' | 'llm' } & IContagemSugestaoDTO>; porMes: Array<{ ano: number; mes: number } & IContagemSugestaoDTO> }`;
  - `porOrigem` tem sempre as 3 origens, por esta ordem, com zeros quando não há dados; `porMes` tem sempre os 12 meses, do mais antigo ao atual, com zeros. Linhas com uma origem desconhecida são ignoradas.
- **Service:** `IIACategorizacaoService.obterMetricas(userId: string | undefined): Promise<Result<IMetricasSugestaoDTO>>`, implementado no `IACategorizacaoService` (o repo de transações já está injetado). Erro do repo → `Result.fail('Erro ao calcular as métricas da sugestão')` com `logger.error`. A agregação (zeros, ordem, taxa) fica numa função pura exportada (p.ex. `agregarMetricas(linhas, agora)`) para ser testada sem BD.
- **Endpoint:** `GET /ia-categorizacao/metricas` com `isAuth`, como `/estatisticas`. O controller usa `getEffectiveUserId(req)`; responde 200 com o DTO e 500 em falha. Documentação OpenAPI inline como as outras rotas.
- **Frontend:**
  - DTO `MetricasSugestaoDTO` (e os tipos auxiliares) em `features/ia-categorizacao/dto/ia-categorizacao.dto.ts`; `IaCategorizacaoService.getMetricas(): Observable<MetricasSugestaoDTO>` com `withCredentials: true`.
  - A página de Estatísticas carrega as métricas uma vez ao abrir, num observable próprio do view-model (`metricasSugestao$` e `isLoadingMetricas$`). Uma falha mostra uma notificação de erro e esconde o cartão, sem afetar o resto da página.
  - O cartão fica **depois** do `ng-container` do banco, por isso aparece também sem banco selecionado. Não usa os filtros de mês/ano nem o banco. O título indica "últimos 12 meses, todas as contas".
  - Conteúdo: 3 números (taxa em % com 0 casas decimais, "—" quando `null`); tabela com as 3 origens, rótulos "Histórico", "Modelo próprio" e "LLM"; gráfico `ngx-charts-bar-vertical` com a taxa por mês em %, eixo X "AAAA-MM" ou "Mmm AA" (a escolha fica com quem implementa, seguindo os rótulos da página), meses sem sugestões a 0. Estilos com as classes e tokens já usados na página (`.card`, `.chart-card`, `.chart-title`).

**Alternativas rejeitadas:**

- **Manter o HF Inference e comprar créditos:** o objetivo da issue é não depender de créditos.
- **Gemini como segundo fornecedor:** decisão do utilizador, por privacidade.
- **Cerebras:** já não tem free tier permanente, só um trial com cartão.
- **SDK oficial do Groq (`groq-sdk`) ou o SDK `openai`:** uma dependência nova só para um `POST`; com `fetch` o cliente fica com algumas dezenas de linhas e serve qualquer fornecedor compatível.
- **Variáveis `GROQ_*`:** amarravam a configuração a um fornecedor.
- **Métricas dentro dos filtros de banco/mês da página:** a sugestão não é por banco, e um mês tem poucas transações com sugestão para a taxa ter significado. Fica um cartão próprio, com período fixo de 12 meses.
- **Contar "sem sugestão" (transações criadas sem nenhuma sugestão):** as transações antigas, de antes do F0009, também não têm sugestão, e a contagem misturaria as duas coisas.

## 3. Implementação

Cada fase compila e verifica sozinha.

**Fase 1 — `LlmClient` (A).**

- `backend/src/services/IACategorizacao/LlmClient.ts` conforme §2.
- Teste Jest `backend/src/services/IACategorizacao/tests/LlmClient.spec.ts`, com `global.fetch` simulado: resposta 200 válida devolve o conteúdo e envia o `model`, `max_tokens`, `temperature: 0` e o header `Authorization`; 429 e 500 → `null`; corpo sem `choices` → `null`; timeout (fetch que só termina com o `abort`) → `null`; erro de rede → `null`; a chave nunca aparece nos argumentos de `logger.error`.

**Fase 2 — Camada 3 com o `LlmClient` (B).**

- `config.ai`: sai `model`, entra `llm` (§2).
- `IACategorizacaoService`: troca o `InferenceClient` pelo `LlmClient` conforme §2, e remove o import.
- `npm uninstall @huggingface/inference` em `backend/`.
- `IACategorizacaoService.spec.ts`: os testes atuais continuam a substituir `pedirAoLlm`. Para isso, `criarServico` passa a definir `config.ai.llm.apiKey` com um valor falso. Acrescentar um caso: sem `config.ai.llm.apiKey`, o LLM não é chamado e, sem histórico nem modelo, o resultado é ok com `null`.

**Fase 3 — Query das métricas (C).**

- `IMetricaSugestaoLinha` e `findMetricasSugestao` no `ITransacaoRepo` e no `TransacaoRepo`, conforme §2, com `createQueryBuilder` como o `findHistoricoDescricoes`.
- Acrescentar `findMetricasSugestao: jest.fn()` aos mocks tipados de `ITransacaoRepo` que deixem de compilar (p.ex. em `backend/src/services/Transacao/tests/TransacaoService.spec.ts`).

**Fase 4 — Métricas no service, controller e rota (D).**

- `backend/src/dto/IMetricasSugestaoDTO.ts`.
- `agregarMetricas` e `obterMetricas` no `IACategorizacaoService`; a assinatura em `IIACategorizacaoService`.
- Método `obterMetricas` no `IACategorizacaoController` (e na interface `IIACategorizacaoController`), com `getEffectiveUserId`.
- `route.get('/metricas', isAuth, ...)` em `IACategorizacaoRoute.ts`, com OpenAPI. Registar a rota **antes** de qualquer rota com parâmetro, se existir.
- Testes Jest de `agregarMetricas`: 3 origens sempre presentes e por ordem; 12 meses do mais antigo ao atual, incluindo a passagem de ano; taxa `null` com 0 sugestões; totais iguais à soma das linhas; origem desconhecida ignorada; `desde` correto.

**Fase 5 — Frontend (E).**

- DTO e `getMetricas` no `IaCategorizacaoService`.
- `EstatisticasViewModel`: `metricasSugestao$`, `isLoadingMetricas$` e o carregamento ao iniciar, seguindo o padrão de carregamento e erro que o view-model já usa.
- `estatisticas.component.{html,ts,css}`: o cartão conforme §2, com os dados do gráfico preparados no view-model ou no componente (como o `lineChartData$` existente).

**Fase 6 — Documentação e configuração (F).**

- `backend/.env.example`: sai `HF_MODEL`; `HF_TOKEN` passa a dizer "só para o Space"; entram `LLM_BASE_URL` (com o valor do Groq), `LLM_API_KEY` (vazio, com um comentário a dizer que a chave se cria na consola do Groq), `LLM_MODEL` (`llama-3.1-8b-instant`, com um comentário a dizer para confirmar na consola que o modelo está no plano) e `LLM_TIMEOUT_MS` (8000).
- `CLAUDE.md`: na linha "Category suggestion", a camada 3 passa a "LLM through an OpenAI-compatible API, Groq by default (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_TIMEOUT_MS`; skipped without `LLM_API_KEY`)" e menciona `GET /ia-categorizacao/metricas`; retirar `HF_MODEL`.

## 4. Verificação

**Comandos (baseline a registar antes da Fase 1):**

- `backend/`: `npm run build`, `npm run lint` (já falha antes desta change: o número de problemas não pode subir), `npm test`.
- `frontend/`: `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless`.

Passa quando build e testes passam, incluindo os novos (`LlmClient`, agregação das métricas, LLM saltado sem chave), e o lint não tem problemas novos.

**Manuais (precisam de ambiente; se não puderem ser corridos, vão para RESULT §4):**

1. Com `LLM_API_KEY` de uma conta Groq real no `backend/.env` e o backend reiniciado, uma descrição sem histórico num form de Saída recebe uma sugestão com origem `llm`; os logs não mostram a chave.
2. Com uma `LLM_API_KEY` inválida, a sugestão falha sem erro no form (204) e o log mostra o status 401 do Groq.
3. Sem `LLM_API_KEY`, nenhum pedido sai para o Groq e não há erros no log da camada 3.
4. `GET /ia-categorizacao/metricas` contra a Postgres local: como User só conta as transações do próprio; como Admin conta as de todos; os 12 meses e as 3 origens aparecem mesmo sem dados.
5. Página de Estatísticas no browser: o cartão aparece com e sem banco selecionado, com o estado vazio quando não há sugestões, e com números e gráfico depois de criar algumas transações com sugestão (aceitando umas e mudando a categoria noutras).

## 5. Riscos

- **O modelo por omissão não estar no free tier do Groq** (as fontes não concordam) → todas as chamadas falham. Mitigação: `LLM_MODEL` configurável; o `.env.example` manda confirmar na consola do Groq. Validação: passo manual 1.
- **Limites do free tier (429)** → a camada 3 falha nesses momentos. Mitigação: o histórico e o modelo próprio vêm primeiro e o 429 só faz cair para o fallback. Validação: teste do `LlmClient` com 429.
- **A chave do Groq aparecer em logs.** Validação: teste do `LlmClient` que verifica os argumentos do `logger.error`; revisão do diff.
- **As descrições das transações passam a ir para o Groq.** Aceite pelo utilizador (escolheu o Groq e recusou o Gemini por privacidade). Só vai a descrição e a lista de nomes de categorias, sem valores nem contas.
- **Remover `@huggingface/inference` partir alguma coisa.** Validação: grep sem usos em `backend/src`; build e testes.
- **A query das métricas nunca correu contra Postgres** (a mesma situação do F0009 com o histórico). Validação: passo manual 4; conversão explícita dos números do `pg`.
- **Fusos horários no agrupamento por mês** (o `created_at` é `timestamp` sem fuso e o `desde` é calculado no servidor). Uma transação criada perto da meia-noite do último dia do mês pode cair no mês vizinho. Aceite: é uma métrica agregada, e um desvio de uma transação não muda a leitura.
- **O cartão aumentar o tempo de carregamento da página.** Mitigação: pedido independente, com loading próprio; uma falha não afeta o resto.

## 6. Ordem dos commits

| # | Unidade | Ficheiros principais | Inventário |
| :--- | :--- | :--- | :--- |
| 1 | Cliente LLM compatível com a API da OpenAI | `LlmClient.ts`, `tests/LlmClient.spec.ts` | A |
| 2 | Camada 3 passa ao Groq e sai o HF Inference | `config/index.ts`, `IACategorizacaoService.ts`, `IACategorizacaoService.spec.ts`, `package.json`, `package-lock.json` | B |
| 3 | Query das métricas | `ITransacaoRepo.ts`, `TransacaoRepo.ts`, mocks de specs | C |
| 4 | Endpoint das métricas | `IMetricasSugestaoDTO.ts`, `IIACategorizacaoService.ts`, `IACategorizacaoService.ts`, controller e interface, `IACategorizacaoRoute.ts`, testes | D |
| 5 | Cartão de métricas nas Estatísticas | DTO e serviço `ia-categorizacao`, `estatisticas.view-model.ts`, `estatisticas.component.{ts,html,css}` | E |
| 6 | Configuração e documentação | `backend/.env.example`, `CLAUDE.md` | F |

## 7. Fora de âmbito / passagem

- **F0010 — modelo Python, Space e deploy:** o utilizador, com apoio, numa branch própria depois do merge desta.
- **Criar a conta e a chave no Groq, e confirmar o modelo no plano gratuito:** o utilizador, na consola do Groq. Depois, `LLM_API_KEY` (e `LLM_MODEL`, se mudar) no `backend/.env` local e no Render.
- **Variáveis a limpar no Render:** `HF_MODEL` deixa de ser lida e pode ser apagada. `HF_TOKEN` só é preciso quando o Space (F0010) existir.
- **Uma cadeia com vários fornecedores** (fallback do Groq para outro): o cliente genérico permite-a mais tarde, mas fica fora, por decisão do utilizador.
- **Métricas por categoria, por utilizador, ou com filtros de período escolhidos pelo utilizador:** change futura, se fizerem falta.
- **Expor `categoriaSugerida`/`origemSugestao` no `ITransacaoDTO`** (por exemplo, para mostrar na lista de transações): fora de âmbito.
- **`docs/wiki/`:** atualizado pelo fluxo da knowledge base (`compile-wiki`), não por esta change.
