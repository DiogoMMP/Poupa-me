# F0010 — Resultado: sai o modelo próprio (Space), entra o histórico de descrições parecidas

| | |
| :--- | :--- |
| **Tipo** | Feature — [issue #53](https://github.com/DiogoMMP/Poupa-me/issues/53); substitui o F0010 que o F0009 planeou (modelo Python num Hugging Face Space) e retira a camada 2 do F0009 |
| **Branch** | `feature/sugestao-categoria` (base: `develop`), a mesma do F0009, F0011, F0012 e F0013; PR 1 de 1 (o PR único da branch, aberto no fim) |
| **Estado** | Implementado — os passos manuais 1–8 do README §4 não foram corridos (sem backend, frontend e BD a correr; ver §4) (ver §4); a pasta `categorizador/` da raiz já não existe (ver §2) |
| **Build** | Backend `npm run build` ✅ (baseline ✅), depois das fases 1 e 4 e no fim. Frontend `npm run build` ✅ (baseline ✅), sem warnings nem erros no output |
| **Lint** | Backend `npm run lint`: 58 problemas (51 erros, 7 warnings), **igual ao baseline**; nos ficheiros tocados só os 2 `no-explicit-any` anteriores de `src/loaders/index.ts` (`dataSource as any`, linhas 244 e 294); `src/services/IACategorizacao/`, `src/utils/` e `src/config/` sem problemas |
| **Testes** | Backend 166/166 em 19 suites (baseline 165/165 em 19; 150/150 em 18 depois da fase 1): saem 15 (6 testes do modelo em `IACategorizacaoService.spec.ts` e a suite `CategorizadorSpaceClient.spec.ts`, com 9), entram **16 novos** (8 em `backend/tests/semelhancaDescricao.spec.ts`, suite nova, e 8 em `IACategorizacaoService.spec.ts`). Frontend `npm test` 26/26 (baseline 26/26). Todos os números com `npm test -- --maxWorkers=4` no backend (ver §3) |
| **Commits** | Nenhum na implementação (por instrução); depois, a pedido do utilizador, `bb061a8`, `4c5a4e7` e `2487d04`, e as correções da análise de código antes do PR (ver §3, 2026-12-06) |

## 1. O que foi fechado

- **A. Remoção da camada do modelo no backend** — ✅ apagados `backend/src/infra/categorizador/CategorizadorSpaceClient.ts`, `ICategorizadorSpaceClient.ts` e `tests/CategorizadorSpaceClient.spec.ts`, e a pasta, que ficou vazia. `npm uninstall @gradio/client`: no `package.json` sai a linha da dependência; no `package-lock.json` saem só `node_modules/@gradio/client` e `node_modules/fetch-event-stream` (dependência só dele), 19 linhas. `grep -rn "@gradio" backend/src` sem resultados. `config/index.ts`: sai `infra.categorizadorSpaceClient`, `ai.hfToken`, `ai.spaceId`, `ai.spaceTimeoutMs`, `ai.limiarConfianca` e os comentários; entra `ai.limiarSemelhanca` com `limiarOpcional` (o código do README §3, junto de `textoOpcional`/`booleanoOpcional`). `loaders/index.ts`: sai o bloco `categorizadorSpaceClient`, fica `infra: [llmClient]`. `IACategorizacaoService`: sai o import, o `@Inject('CategorizadorSpaceClient')`, a camada 2, `modeloAbaixo`/`modeloUltimo` e `confianca: null`.
- **B. Origem `modelo` → `semelhante` e sai `confianca`** — ✅ `OrigemSugestao.ts` (tipo, `ORIGENS_SUGESTAO` e comentário do README), `ISugestaoCategoriaDTO` sem `confianca`, os dois comentários de `ITransacaoDTO.ts`; OpenAPI de `/ia-categorizacao/sugerir` (descrição do README, `enum: [historico, semelhante, llm]`, sem a propriedade `confianca` nem `confianca: null` no exemplo) e de `/metricas` (`enum` e exemplo com `origem: "semelhante"`). Frontend: `OrigemSugestao` com o comentário do README, `SugestaoCategoriaDTO` sem `confianca`, comentário de `porOrigem`, `rotuloOrigem` com `semelhante: 'Descrição parecida'` e os dois comentários de `transacoes.dto.ts`.
- **C. Semelhança de descrições** — ✅ `backend/src/utils/semelhancaDescricao.ts` novo, com `MINIMO_DOCUMENTOS_FILTRO_FREQUENTES = 20`, `FRACAO_MAXIMA_FREQUENTE = 0.1`, `palavrasDaDescricao` e `calcularSemelhancas` pelos passos 1–9 do README §3, fase 3; o JSDoc explica numa frase cada as regras 4, 6 e 7. `backend/tests/semelhancaDescricao.spec.ts` novo com os 8 casos da tabela do README.
- **D. Camada do histórico parecido no serviço** — ✅ interface `IVencedoras` (não exportada); `sugerirPeloHistorico` devolve `{ exato, semelhante }` a partir de uma só leitura de `findHistoricoDescricoes`, com as linhas filtradas pelas candidatas e sem as que normalizam para `''`; os documentos para o IDF são as descrições normalizadas distintas, incluindo a igual à consulta; nas parecidas, `pontuacao += semelhanca * total` para `semelhanca >= config.ai.limiarSemelhanca`; a escolha passa ao método privado `escolherVencedoras` (maior pontuação, empate pela mais recente, normal e último recurso separados); um erro regista `histórico indisponível` e devolve as duas camadas vazias. `suggestCategory`: exato → parecido → LLM → recursos `llmUltimo` → `semelhanteUltimo` → `historicoUltimo` → `null`. JSDoc da classe, de `sugerirPeloHistorico` e de `sugerirPeloLlm` atualizados. `IACategorizacaoService.spec.ts`: alterações da fase 1 (sem `predict`/`spaceClient`, `criarServico(comLlm = true)`, os 6 testes do modelo removidos, nomes renomeados, `agregarMetricas` com `semelhante`) e os 8 testes novos da tabela do README, com `config.ai.limiarSemelhanca = 0.6` em `criarServico`. Os testes antigos do histórico passaram sem mudanças além das da fase 1.
- **E. Documentação** — ✅ `CLAUDE.md`: `infra/<Service>/` passa a "(LLM)"; a linha **Category suggestion** descreve as 3 camadas com `semelhancaDescricao.ts`, sem o Space, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS`, `IA_LIMIAR_CONFIANCA` e `HF_TOKEN`, "for metrics" e sem a frase do categorizador Python; "19 spec suites". `backend/.env.example`: saem `HF_TOKEN`, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS`, `IA_LIMIAR_CONFIANCA` e os comentários; entra `IA_LIMIAR_SEMELHANCA=0.6` com o comentário do README. Comentários de `IIACategorizacaoService.ts`, `normalizarDescricao.ts` e `tests/normalizarDescricao.spec.ts` com os textos do README. `docs/domain_model.puml` linha 52 → `historico | semelhante | llm` (o `.svg` não tinha este texto, ver §3). **Esta change altera a descrição de uma convenção do projeto no `CLAUDE.md`** (a linha Category suggestion, a árvore `infra/` e a contagem das suites).
- **F. Apagar a pasta `categorizador/`** — ⚠️ parcial: confirmado com `git status --short categorizador` que aparecia só como `?? categorizador/` (e `git ls-files categorizador` vazio); `rm -rf categorizador` apagou todo o conteúdo (incluindo o `.venv/`), mas a pasta vazia não sai: "Device or resource busy" no Git Bash e "being used by another process" no PowerShell. Ver §2.
- **G. Registo** — ✅ este `RESULT.md` e a linha F0010 no índice `docs/changes/features/README.md`, entre a F0009 e a F0011. O README aprovado não foi alterado.

## 2. Pontos que precisam de decisão

- **(Resolvido a 2026-12-06: a pasta já não existe na raiz.)** **A pasta `categorizador/` vazia continua na raiz do repo.** Algum processo do utilizador (muito provavelmente um terminal ou o editor com a pasta, ou o `.venv` dela, como diretório de trabalho) tem-na aberta; não foi terminado nenhum processo do utilizador. **Consequência:** `ls categorizador` ainda funciona (o passo do README §4 "falha" não passa); o git não a mostra (pasta vazia não aparece no `git status`), por isso não entra em nenhum commit, mas fica no disco até o utilizador fechar esse processo e correr `rmdir categorizador` na raiz.
- **`npm test` sem argumentos rebenta por falta de memória nesta máquina** (baseline incluída): com 16 processadores lógicos o Jest lança 15 workers ts-jest e, com cerca de 3.6 GB de memória virtual livre, 10 das 19 suites falham com "Jest worker ran out of memory and crashed". Com `npm test -- --maxWorkers=4` as 19 passam. **Consequência:** quem correr `npm test` nesta máquina com pouca memória livre vê suites vermelhas que não são falhas de código; o CI não corre os testes, por isso não protege. Decidir se o `jest.config.js` deve ter `maxWorkers` (fora do âmbito desta change).
- **`.env` local e Render ainda com `HF_TOKEN`, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS` e `IA_LIMIAR_CONFIANCA`** (README §7). **Consequência:** ficam ignoradas em silêncio; sem `IA_LIMIAR_SEMELHANCA` definida, o limiar é 0.6. O `backend/.env` local não foi lido nem editado.
- **A camada nova nunca correu contra dados reais.** **Consequência:** a taxa de falsos positivos da origem `semelhante` (p.ex. "MB WAY Ana" a herdar de "MB WAY João" com menos de 20 descrições) só se vê nas métricas depois de uso real; se for alta, sobe-se `IA_LIMIAR_SEMELHANCA`.

## 3. Desvios do plano aprovado

- **`docs/domain_model.svg` não foi alterado.** O README manda substituir `historico | modelo | llm` no `.svg`, mas esse texto não existe lá: a linha 52 do `.puml` é um comentário PlantUML (começa por `'`) e não é desenhada. Só o `.puml` mudou.
- **Pasta `categorizador/` não apagada por inteiro**: ver §1 F e §2.
- **Testes do backend corridos com `npm test -- --maxWorkers=4`**, o script do projeto com um argumento do Jest, porque o `npm test` sem argumentos rebenta por memória nesta máquina antes e depois da change (ver §2). O resultado de `npm test` sem argumentos no fim foi "10 failed, 9 passed, 19 total" com 59 testes passados e só erros de memória, o mesmo padrão da baseline (10 failed, 60 passed).
- **A descrição OpenAPI de `/sugerir` mantém o bloco dobrado (`>`) em várias linhas**, como estava; o texto resultante é o do README.
- **A branch mudou de nome** depois da implementação, a pedido do utilizador: `feature/categorizacao-modelo-proprio` → `feature/sugestao-categoria` (local e no GitHub; a antiga foi apagada do remoto, sem PR aberto). O README aprovado mantém o nome antigo.
- **Os comentários numerados de `suggestCategory` foram renumerados** ("3. Layers 1 and 2…", "4. Layer 3: the LLM", "5. Fallbacks…"), porque o passo 4 (Space) saiu; o README não os detalha.
- **Correções da análise de código antes do PR (2026-12-06)**, fora do plano aprovado: (1) os enums `origemSugestao` do OpenAPI de `TransacaoRoute.ts` ainda diziam `modelo` e passam a `historico | semelhante | llm`; (2) `GET /ia-categorizacao/sugerir` responde 400 a uma descrição que não seja texto ou com mais de 500 caracteres (`MAX_DESCRICAO` no controller), para não mandar textos enormes ao LLM; (3) o `TransacaoService` valida o par `categoriaSugeridaId`/`origemSugestao` com mais cuidado (tipo, erro do repo apanhado, categoria com `papel` ignorada) e os logs da sugestão deixam de incluir a descrição inteira (`paraLog`, 60 caracteres, em JSON contra log forging); o `IACategorizacaoService` regista só os primeiros 100 caracteres da resposta do LLM; (4) `LLM_TIMEOUT_MS` e `LLM_CATEGORIZACAO_MAX_TOKENS` vazias ou inválidas caem no valor por omissão (`inteiroOpcional`) em vez de dar 0 ou `NaN`; (5) no frontend, os 4 forms de criação usam `SugestaoNoForm` (`features/ia-categorizacao/sugestao-no-form.ts`): um pedido novo cancela o anterior (`switchMap`) e a sugestão só vai com a transação se a descrição não mudou; (6) testes novos: `IACategorizacaoController.spec.ts`, `domain/Transacao/tests/SugestaoTransacao.spec.ts` e `TransacaoService.sugestao.spec.ts`. Resultado: backend 204/204 em 22 suites (`--maxWorkers=2`), build ✅, lint 58 (igual); frontend build ✅ e 26/26.

## 4. Por verificar

- **Passos manuais 1–7 do README §4 (Continente Bom Dia / Matosinhos no form, `origem_sugestao` na BD, LLM para "Leroy Merlin", cartão das Estatísticas, `/api-docs`): não corridos.** Precisam do backend, do frontend e da Postgres a correr (`docker compose up` ou `npm run dev` + `npm start`), de um utilizador com transações e de um browser. A lógica dos passos 2, 4 e 5 está coberta pelos testes do serviço; o passo 7 só pelo diff do JSDoc OpenAPI.
- **Passo manual 8 (arrancar com o `.env` antigo, ainda com `HF_SPACE_ID`): não corrido.** Precisa do `backend/.env` local e da Postgres. O `npm run build` passa e nada no código lê as variáveis antigas (grep do README §4), mas o arranque do DI sem `CategorizadorSpaceClient` não foi exercitado.
- **`ls categorizador` falha: passa** desde 2026-12-06 ("No such file or directory"; ver §2).
- **`backend/dist/`** pode ainda ter os `.js` compilados de `infra/categorizador/` de builds antigos (o `tsc` não limpa); o `loaders/index.ts` já não os referencia. Não verificado nem limpo.

## 5. Como correr a verificação

- `cd backend && npm run build` — prova que nada fica a referir o cliente, a config removida ou `confianca`. Visto: passa.
- `cd backend && npm run lint` — tem de ficar nos 58 problemas da baseline. Visto: 58 (51 erros, 7 warnings).
- `cd backend && npm test -- --maxWorkers=4` — 19 suites; as desta change são `tests/semelhancaDescricao.spec.ts` (função de semelhança: palavras de 1 letra, palavras nunca vistas, IDF, filtro das palavras frequentes a partir de 20 documentos) e `src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts` (ordem exato → parecido → LLM → recursos, limiar da config). Visto: 165/165 (baseline) → 150/150 em 18 suites depois da fase 1 → 166/166 em 19 no fim.
- `cd frontend && npm run build` e `cd frontend && npm test` — o tipo `OrigemSugestao` e o `Record` de `rotuloOrigem` compilam com `semelhante`. Visto: build ✅ e 26/26, iguais à baseline.
- `grep -rn -i "spaceClient\|CategorizadorSpace\|HF_SPACE\|IA_SPACE\|IA_LIMIAR_CONFIANCA\|limiarConfianca\|gradio\|hfToken\|'modelo'\|confianca" backend/src backend/tests backend/.env.example frontend/src CLAUDE.md` — visto: só o comentário da migration `1796000000000-SugestaoCategoriaTransacao.ts` linha 7, como o README prevê.
- **Como testar (README §4):** só os passos automáticos acima foram corridos; os passos 1–8 ficam em §4.

## 6. Inventário de alterações

- `backend/src/utils/semelhancaDescricao.ts` — novo
- `backend/tests/semelhancaDescricao.spec.ts` — novo
- `backend/src/services/IACategorizacao/IACategorizacaoService.ts` — alterado (sem o Space; camada `semelhante`, `IVencedoras`, `escolherVencedoras`)
- `backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts` — alterado (sem o Space, 6 testes removidos, 8 novos)
- `backend/src/infra/categorizador/CategorizadorSpaceClient.ts` — apagado
- `backend/src/infra/categorizador/ICategorizadorSpaceClient.ts` — apagado
- `backend/src/infra/categorizador/tests/CategorizadorSpaceClient.spec.ts` — apagado
- `backend/src/config/index.ts` — alterado (`limiarOpcional`, `limiarSemelhanca`; sem o Space e `hfToken`)
- `backend/src/loaders/index.ts` — alterado (`infra: [llmClient]`)
- `backend/package.json` — alterado (sem `@gradio/client`)
- `backend/package-lock.json` — alterado (sem `@gradio/client` e `fetch-event-stream`)
- `backend/.env.example` — alterado (sem as 4 variáveis do Space; `IA_LIMIAR_SEMELHANCA`)
- `backend/src/domain/Transacao/ValueObjects/OrigemSugestao.ts` — alterado (`semelhante`)
- `backend/src/dto/ISugestaoCategoriaDTO.ts` — alterado (sem `confianca`)
- `backend/src/dto/ITransacaoDTO.ts` — alterado (comentários)
- `backend/src/api/routes/IACategorizacaoRoute.ts` — alterado (OpenAPI)
- `backend/src/services/IACategorizacao/IIACategorizacaoService.ts` — alterado (comentário)
- `backend/src/utils/normalizarDescricao.ts` — alterado (comentário)
- `backend/tests/normalizarDescricao.spec.ts` — alterado (comentário)
- `frontend/src/app/features/ia-categorizacao/dto/ia-categorizacao.dto.ts` — alterado (`semelhante`, sem `confianca`)
- `frontend/src/app/features/estatisticas/components/estatisticas.component.ts` — alterado (`rotuloOrigem`)
- `frontend/src/app/features/transacoes/dto/transacoes.dto.ts` — alterado (comentários)
- `CLAUDE.md` — alterado (Category suggestion, `infra/`, 19 suites)
- `docs/domain_model.puml` — alterado (linha 52)
- `categorizador/` (raiz, fora do git) — conteúdo apagado; a pasta vazia continua (§2)
- `docs/changes/features/F0010-historico-semelhante-sem-modelo-proprio/README.md` — novo (spec aprovada, não alterada)
- `docs/changes/features/F0010-historico-semelhante-sem-modelo-proprio/RESULT.md` — novo
- `docs/changes/features/README.md` — alterado (linha da F0010)
