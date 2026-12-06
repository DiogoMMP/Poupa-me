# F0011 — Resultado: LLM da sugestão de categoria passa para o Groq e métricas de acerto da sugestão

| | |
| :--- | :--- |
| **Tipo** | Feature — [issue #53](https://github.com/DiogoMMP/Poupa-me/issues/53) "[Feat/Bug] Treinar a IA para a categorização automática" (fases 3 e 4 da issue) |
| **Branch** | `feature/categorizacao-modelo-proprio` (base: `develop`), a mesma do F0009 |
| **Estado** | Implementado — sem chave Groq real, sem Postgres e sem browser nesta sessão (ver §4) |
| **Build** | Backend `npm run build` ✅ (baseline ✅). Frontend `npm run build` ✅ sem warnings (baseline ✅, sem warnings) |
| **Lint** | Backend `npm run lint`: 58 problemas (51 erros, 7 warnings), **igual ao baseline** e nos mesmos 18 ficheiros; nenhum ficheiro novo ou alterado por esta change aparece. O frontend não tem script de lint |
| **Testes** | Backend 137/137 em 18 suites (baseline 118/118 em 17 suites): **19 testes novos** — 11 em `LlmClient.spec.ts` (ficheiro novo) e 8 em `IACategorizacaoService.spec.ts` (1 do LLM saltado sem chave, 5 de `agregarMetricas`, 2 de `obterMetricas`). Frontend 26/26 (baseline 26/26), sem testes novos (o §3 não os pedia) |
| **Commits** | Nenhum (por instrução: sem commit, push nem PR). A ordem do README §6 aplica-se tal como está, com a ressalva do §3 abaixo sobre `IACategorizacaoService.ts` e o seu spec (fases 2 e 4 nos mesmos ficheiros) |

## 1. O que foi fechado

- **A. Cliente LLM compatível com a API da OpenAI** — ✅ `backend/src/services/IACategorizacao/LlmClient.ts`: construído com `{ baseUrl, apiKey, model, timeoutMs }` e o logger; `completar(messages, maxTokens)` faz `POST ${baseUrl}/chat/completions` com `fetch` global, `Authorization: Bearer …`, `Content-Type: application/json`, body `{ model, messages, max_tokens, temperature: 0 }` e um `AbortController` com `timeoutMs`. Não-2xx → `null` com `logger.error` do status e de no máximo 300 caracteres do corpo; timeout, erro de rede, JSON inválido e `choices[0].message.content` que não seja string não vazia → `null` com `logger.error`. A chave e os headers nunca são registados (nos erros de rede só vai `e.message`). Sem dependências npm novas.
- **B. Camada 3 passa a usar o `LlmClient`** — ✅ `config.ai.model` saiu e entrou `config.ai.llm` (`baseUrl` = `LLM_BASE_URL` ?? `https://api.groq.com/openai/v1`, `apiKey` = `LLM_API_KEY`, `model` = `LLM_MODEL` ?? `llama-3.1-8b-instant`, `timeoutMs` = `LLM_TIMEOUT_MS` ?? 8000). `IACategorizacaoService`: sai o `InferenceClient` e o import; o construtor cria `this.llmClient` só com `apiKey`; `sugerirPeloLlm` devolve `null` sem chamar `pedirAoLlm` nem registar erro quando não há cliente; `pedirAoLlm` mantém a assinatura e o prompt (texto igual ao anterior, incluindo `nomeDoMovimento`) e devolve `completar(messages, 15) ?? undefined`. `npm uninstall @huggingface/inference` (sai do `package.json` e 29 linhas do lock); grep sem usos em `backend/src`. `HF_TOKEN` fica só para o Space. No spec, `criarServico` define `config.ai.llm.apiKey` com um valor falso e há o caso novo "sem `LLM_API_KEY`".
- **C. Query das métricas** — ✅ `IMetricaSugestaoLinha` e `findMetricasSugestao(userDomainId | undefined, desde)` em `ITransacaoRepo.ts`; `TransacaoRepo` com `createQueryBuilder` (`origemSugestao`, `EXTRACT(YEAR/MONTH FROM createdAt)`, `COUNT(*)`, `SUM(CASE WHEN categoriaId = categoriaSugeridaId …)`, filtros `categoriaSugeridaId IS NOT NULL`, `origemSugestao IS NOT NULL`, `isPagamentoCartao = false`, `createdAt >= :desde` e, só com `userDomainId`, `userDomainId = :userDomainId`), agrupado pelas 3 expressões; os números do `pg` passam por `Number()`. `findMetricasSugestao: jest.fn()` acrescentado ao único mock tipado (`TransacaoService.spec.ts`).
- **D. Métricas no service, controller e rota** — ✅ `backend/src/dto/IMetricasSugestaoDTO.ts` (`IContagemSugestaoDTO`, `IMetricasSugestaoDTO`, com `origem` tipada por `OrigemSugestaoType`). Funções puras exportadas do `IACategorizacaoService.ts`: `inicioDasMetricas(agora)` (dia 1, 00:00, do mês 11 meses antes, hora do servidor) e `agregarMetricas(linhas, agora)` (3 origens sempre e por ordem, 12 meses do mais antigo ao atual, zeros, `taxaAcerto` `null` com 0 sugestões, origem desconhecida ignorada, `desde` em `AAAA-MM-DD`). `obterMetricas(userId)` no service e em `IIACategorizacaoService`; erro do repo → `Result.fail('Erro ao calcular as métricas da sugestão')` com `logger.error`. Controller `obterMetricas` com `getEffectiveUserId` (200 / 500) e na interface. `route.get('/metricas', isAuth, …)` com OpenAPI inline (schema `ContagemSugestao` em `components`, exemplo); a rota não tem rotas com parâmetro, por isso a ordem não importa. O bloco OpenAPI foi validado com `swagger-jsdoc` (gera `/ia-categorizacao/metricas` e o schema).
- **E. Cartão "Sugestão automática de categorias"** — ✅ Frontend: `ContagemSugestaoDTO`, `MetricaOrigemDTO`, `MetricaMesDTO`, `MetricasSugestaoDTO` no DTO de `ia-categorizacao`; `IaCategorizacaoService.getMetricas()` com `withCredentials: true`. `EstatisticasViewModel`: `metricasSugestao$`, `isLoadingMetricas$` e `loadMetricasSugestao()` (mesmo padrão de `loadBancos`: notificação de erro exceto em 401, e `null` em falha), chamado uma vez no `ngOnInit`. Componente: `rotuloOrigem` ("Histórico", "Modelo próprio", "LLM") e `metricasChartData$` (taxa por mês em %, arredondada, meses sem sugestões a 0, eixo X "Mmm AA", p.ex. "Dez 25"). Template: o cartão fica depois do `ng-container` do banco (aparece com e sem banco), só visível enquanto carrega ou com dados (uma falha esconde-o); título com "últimos 12 meses, todas as contas"; estado vazio "Ainda não há transações criadas com sugestão automática."; 3 números (taxa com 0 casas, "—" quando `null`), tabela por origem e `ngx-charts-bar-vertical` com `yScaleMax` 100. CSS com `.chart-card`, `.chart-title`, `.resumo-label`/`.resumo-value` e `.grupo-detalhe-tabela` já existentes, mais 5 classes novas de layout.
- **F. Documentação e configuração** — ✅ `backend/.env.example`: sai `HF_MODEL`; `HF_TOKEN` diz "só para o Space"; entram `LLM_BASE_URL` (Groq), `LLM_API_KEY` (vazio, chave criada na consola do Groq), `LLM_MODEL` (`llama-3.1-8b-instant`, confirmar na consola que está no plano) e `LLM_TIMEOUT_MS` (8000). `CLAUDE.md`: a camada 3 da linha "Category suggestion" passa a "LLM through an OpenAI-compatible API, Groq by default (`LlmClient`; `LLM_*`; skipped without `LLM_API_KEY`)", sem `HF_MODEL`, com `HF_TOKEN` só para o Space e com `GET /ia-categorizacao/metricas`.

## 2. Pontos que precisam de decisão

- **O modelo por omissão (`llama-3.1-8b-instant`) pode não estar no free tier do Groq.** Não foi confirmado nesta sessão (sem conta). **Consequência:** se não estiver, todas as chamadas da camada 3 recebem um erro do Groq, ficam registadas com `logger.error` (status e corpo) e a sugestão fica só com o histórico (e, depois do F0010, com o modelo próprio); sem resposta, o endpoint dá 204. Até o utilizador confirmar na consola do Groq e, se preciso, definir `LLM_MODEL`.
- **Sem `LLM_API_KEY` definida no `backend/.env` local e no Render, a camada 3 fica desligada.** **Consequência:** desde o deploy desta change até a chave ser posta no Render, nenhuma sugestão vem com origem `llm`, sem erros no log (é o comportamento pretendido para "sem chave"). `HF_MODEL` deixa de ser lida e pode ser apagada do Render.
- **`npm audit` no backend continua com 37 vulnerabilidades (7 low, 21 moderate, 7 high, 2 critical)**, as mesmas que o F0009 registou; remover `@huggingface/inference` não mudou a contagem. **Consequência:** ficam como estavam até uma `chore/` própria.

## 3. Desvios do plano aprovado

- **Fases 2 e 4 nos mesmos ficheiros.** `IACategorizacaoService.ts` e `IACategorizacaoService.spec.ts` têm alterações da fase 2 (LLM) e da fase 4 (métricas). Para os commits 2 e 4 do README §6 separados é preciso staging parcial desses dois ficheiros (`git add -p`); os restantes ficheiros de cada fase estão separados.
- **`inicioDasMetricas(agora)` exportada à parte de `agregarMetricas`.** O `desde` é preciso antes da query (para o repo) e depois (no DTO); a função evita calcular a data em dois sítios. Também é testada.
- **Linhas fora dos 12 meses também são ignoradas** em `agregarMetricas` (a query não as devolve, mas assim os totais são sempre a soma de `porOrigem` e de `porMes`).
- **`pedirAoLlm` tem também uma guarda `if (!this.llmClient) return undefined`**, além da de `sugerirPeloLlm` pedida no README, para o TypeScript saber que o cliente existe; nunca é atingida pelo fluxo normal.
- **Erros de rede no `LlmClient` registam só `e.message`**, não o objeto de erro inteiro, para garantir que nada do pedido (headers) chega ao log. Um JSON inválido numa resposta 2xx cai no mesmo ramo ("chamada ao LLM falhou").
- **O loading do cartão é o próprio cartão**: enquanto carrega, o cartão aparece com "A carregar dados..." (classe `.loading-spinner` da página); depois de uma falha, `metricasSugestao$` fica `null` e o cartão desaparece.
- **Testes de `obterMetricas` (2) além dos de `agregarMetricas`** pedidos no README: pedido ao repo com o `userId` e o `desde`, e a falha com a mensagem do README.
- **Comentários que esta change tornou falsos**, fora da lista do §3 do README: `OrigemSugestao.ts` dizia `"llm" (HF Inference)` e passou a `"llm" (the LLM)`; a nota de cobertura do `CLAUDE.md` passou de 17 para 18 suites; o comentário de `ServicoTeste` no spec deixou de falar em HF Inference.
- **Teste de fumo extra** (ver §4): o `LlmClient` compilado contra o endpoint real do Groq com uma chave inválida.

- **Tooltip do gráfico mensal (2026-12-06, review do PR #110):** os meses sem sugestões continuam a 0 no gráfico, como o README §3 pede, e o tooltip passa a dizer "X% (a de b)". Como o ngx-charts 23.1.0 não desenha as barras a 0 (nem lhes dá tooltip), os meses sem sugestões são listados por baixo do gráfico ("Meses sem sugestões (não contam como 0%): …"), para um mês sem medição não se confundir com 0% de acerto; um mês sem barra que não está nessa lista teve 0%. A mensagem sem dados passa a "Não há transações com sugestão automática nos últimos 12 meses.", porque o endpoint só olha para esse período.

## 4. Por verificar

- **Passo manual 1 (chave Groq real → sugestão com origem `llm`, logs sem chave): não corrido.** Não há conta nem chave Groq nesta sessão. Precisa de `LLM_API_KEY` real no `backend/.env`, backend reiniciado e um form de Saída com uma descrição sem histórico.
- **Passo manual 2 (chave inválida): parcialmente verificado.** O `LlmClient` compilado (`dist/`) chamado diretamente contra `https://api.groq.com/openai/v1` com uma chave inválida devolveu `null` em ~170 ms e registou `LlmClient: o LLM respondeu 401: {"error":{"message":"Invalid API Key",…}}`, sem a chave no log. Falta o passo completo com o backend a correr e o form a receber 204.
- **Passo manual 3 (sem `LLM_API_KEY`): só coberto pelo teste unitário** (LLM não chamado, sem `logger.error`); não foi visto com o backend a correr.
- **Passo manual 4 (`GET /ia-categorizacao/metricas` contra Postgres): não corrido.** A query nunca correu numa BD — em especial o `EXTRACT` sobre `t.createdAt` traduzido pelo TypeORM, o `GROUP BY` das expressões e o tipo devolvido pelo `pg` (string para `COUNT`/`SUM`/`EXTRACT`, convertido com `Number()`). Precisa da Postgres local e de um utilizador User e um Admin.
- **Passo manual 5 (cartão no browser): não corrido.** Sem backend nem browser nesta sessão; o template só está validado pelo build (AOT) do Angular.
- **Cypress (`npm run test:ci`)** — não corrido; precisa do backend e do frontend a correr.

## 5. Como correr a verificação

- `cd backend && npm run build` — compila o backend (cliente LLM, config, repo, service, controller, rota).
- `cd backend && npm test` — corre as 137 specs em 18 suites; as desta change são `src/services/IACategorizacao/tests/LlmClient.spec.ts` (pedido enviado, 429/500, corpo cortado a 300, respostas sem conteúdo, JSON inválido, timeout por `abort`, erro de rede, chave fora dos logs) e os casos novos de `src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts` (LLM saltado sem chave, `agregarMetricas`, `obterMetricas`).
- `cd backend && npm run lint` — já falha antes desta change: tem de ficar nos 58 problemas pré-existentes, nos mesmos 18 ficheiros.
- `cd frontend && npm run build && npm test -- --watch=false --browsers=ChromeHeadless` — compila o cartão novo (template AOT incluído) e corre as 26 specs.
- **Manual:** os passos 1–5 do README §4 (ver §4 acima); para o passo 2 sem backend, instanciar `dist/services/IACategorizacao/LlmClient.js` com uma chave inválida e chamar `completar` mostra o 401 e o log sem a chave. *(Atualizado a 2026-12-06: desde o F0013 o cliente compila para `dist/infra/llm/LlmClient.js`; o construtor recebe só o logger, a chave vem do `config` (`LLM_API_KEY`) e `completar(mensagens, { model, maxTokens, ... })` recebe as opções do pedido desde o F0012.)*

## 6. Inventário de alterações

- `backend/src/services/IACategorizacao/LlmClient.ts` — novo
- `backend/src/services/IACategorizacao/tests/LlmClient.spec.ts` — novo
- `backend/src/config/index.ts` — alterado (`config.ai.llm` em vez de `config.ai.model`)
- `backend/src/services/IACategorizacao/IACategorizacaoService.ts` — alterado (camada 3 com `LlmClient`; `inicioDasMetricas`, `agregarMetricas`, `obterMetricas`)
- `backend/src/services/IACategorizacao/IIACategorizacaoService.ts` — alterado (`obterMetricas`)
- `backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts` — alterado (chave falsa, caso sem chave, testes das métricas)
- `backend/package.json` — alterado (sai `@huggingface/inference`)
- `backend/package-lock.json` — alterado
- `backend/src/repos/Transacao/IRepos/ITransacaoRepo.ts` — alterado (`IMetricaSugestaoLinha`, `findMetricasSugestao`)
- `backend/src/repos/Transacao/TransacaoRepo.ts` — alterado (`findMetricasSugestao`)
- `backend/src/services/Transacao/tests/TransacaoService.spec.ts` — alterado (mock)
- `backend/src/dto/IMetricasSugestaoDTO.ts` — novo
- `backend/src/controllers/IACategorizacao/IACategorizacaoController.ts` — alterado (`obterMetricas`)
- `backend/src/controllers/IACategorizacao/IIACategorizacaoController.ts` — alterado
- `backend/src/api/routes/IACategorizacaoRoute.ts` — alterado (`GET /metricas` com OpenAPI)
- `backend/src/domain/Transacao/ValueObjects/OrigemSugestao.ts` — alterado (só o comentário)
- `frontend/src/app/features/ia-categorizacao/dto/ia-categorizacao.dto.ts` — alterado
- `frontend/src/app/features/ia-categorizacao/ia-categorizacao.service.ts` — alterado (`getMetricas`)
- `frontend/src/app/features/estatisticas/components/estatisticas.view-model.ts` — alterado
- `frontend/src/app/features/estatisticas/components/estatisticas.component.ts` — alterado
- `frontend/src/app/features/estatisticas/components/estatisticas.component.html` — alterado
- `frontend/src/app/features/estatisticas/components/estatisticas.component.css` — alterado
- `backend/.env.example` — alterado
- `CLAUDE.md` — alterado (camada 3, endpoint das métricas, 18 suites)
- `docs/changes/features/F0011-llm-groq-e-metricas-sugestao/README.md` — novo (spec aprovada, não alterada)
- `docs/changes/features/F0011-llm-groq-e-metricas-sugestao/RESULT.md` — novo
- `docs/changes/features/README.md` — alterado (linha da F0011)
