# F0012 — Resultado: LLM da sugestão passa ao `openai/gpt-oss-20b` do Groq, com modelo e parâmetros por uso

| | |
| :--- | :--- |
| **Tipo** | Feature — [issue #99](https://github.com/DiogoMMP/Poupa-me/issues/99) "Trocar o modelo do LLM para o gpt-oss-20b (Llama fora do plano gratuito do Groq)" |
| **Branch** | `feature/categorizacao-modelo-proprio` (base: `develop`), a mesma do F0009, do F0011 e do F0010; PR 1 de 1 (o PR único da branch, aberto no fim) |
| **Estado** | Implementado — sem chave Groq real nesta sessão, os passos manuais 1–4 do README §4 não foram corridos (ver §4) |
| **Build** | Backend `npm run build` ✅ (baseline ✅) |
| **Lint** | Backend `npm run lint`: 58 problemas (51 erros, 7 warnings), **igual ao baseline**; `npx eslint src/config/index.ts src/services/IACategorizacao/` sai com 0 problemas, por isso nenhum ficheiro tocado por esta change está entre os 58 |
| **Testes** | Backend 143/143 em 18 suites (baseline 137/137 em 18 suites): **6 testes novos** — 5 em `LlmClient.spec.ts` e 1 em `IACategorizacaoService.spec.ts`; os testes existentes do `LlmClient` foram adaptados à nova assinatura de `completar` (§3 do README) |
| **Commits** | Nenhum (por instrução: sem commit, push nem PR). A ordem do README §6 aplica-se tal como está: commit 1 com os 6 ficheiros de código, configuração e testes; commit 2 com `CLAUDE.md` e os registos |

## 1. O que foi fechado

- **A. Configuração** — ✅ `backend/src/config/index.ts`: funções locais `textoOpcional` (`undefined` para `undefined` ou só espaços, senão `trim()`) e `booleanoOpcional` (`'true'`/`'false'` depois de `trim()` e minúsculas, o resto `undefined`) antes do `export default`; `config.ai.llm` passa a `{ baseUrl, apiKey, timeoutMs, categorizacao: { model, maxTokens, reasoningEffort, includeReasoning } }` com os valores por omissão do README §2 (`openai/gpt-oss-20b`, 400, `low`, `false`); `model` saiu do nível de cima e `LLM_MODEL` deixou de ser lida (grep em `backend/src` sem usos); o comentário da l. 101 foi substituído pelo do README. `backend/.env.example`: novo comentário de `LLM_BASE_URL`, sai `LLM_MODEL` e o seu comentário, entram as 9 linhas `LLM_CATEGORIZACAO_*` (com comentários e o exemplo sem raciocínio) depois de `LLM_TIMEOUT_MS`, pela ordem do README; as variáveis do Space e `IA_*` ficam como estavam.
- **B. `LlmClient`** — ✅ `ILlmClientOpcoes` sem `model`; novo `ILlmPedidoOpcoes` exportado; `completar(messages, pedido)`; corpo `{ model, messages, max_completion_tokens, temperature: 0 }` mais `reasoning_effort` e `include_reasoning` só quando não são `undefined`; `max_tokens` e `reasoning_format` nunca são enviados. Numa resposta sem conteúdo, o novo `extrairFinishReason` (privado, estático, mesmas defesas de `extrairConteudo`) dá o `finish_reason`, e o registo é o do README §2: com `length`, modelo e limite de tokens; noutros casos, modelo e `finish_reason` (ou `desconhecido`). Continua a devolver `null`. Comentário do `completar` atualizado com o texto do README §3.
- **C. `IACategorizacaoService`** — ✅ o construtor cria o `LlmClient` só com `{ baseUrl, apiKey, timeoutMs }`; `pedirAoLlm` passa `config.ai.llm.categorizacao`, lido no momento da chamada, em vez de `15`. O prompt não mudou.
- **D. Testes** — ✅ `LlmClient.spec.ts`: `OPCOES` sem `model`, `PEDIDO` (`openai/gpt-oss-20b`, 15), todas as chamadas com `PEDIDO`; o teste do pedido válido espera `max_completion_tokens: 15` e confirma a ausência de `max_tokens`, `reasoning_effort`, `include_reasoning` e `reasoning_format`; 5 testes novos (parâmetros de raciocínio enviados quando presentes; modelo vem do pedido em duas chamadas no mesmo cliente; `finish_reason: length` com modelo e limite; `finish_reason: stop`; sem `finish_reason` → `desconhecido`), os três que registam com `esperarChaveForaDosLogs()`. `IACategorizacaoService.spec.ts`: teste novo "pede ao LLM o modelo e os parâmetros da categorização (F0012)" com o `AICategorizationService` real, `jest.spyOn(LlmClient.prototype, 'completar')`, origem `llm` e `completar` chamado uma vez com o bloco `categorizacao` do teste; repõe o spy e o `config.ai.llm.categorizacao` original num `finally`.
- **E. Documentação** — ✅ `CLAUDE.md`: o troço da camada 3 na linha "Category suggestion" substituído pelo texto do README §2; o resto da linha não mudou.

## 2. Pontos que precisam de decisão

- **Os parâmetros novos nunca foram enviados ao Groq real.** Sem chave nesta sessão, não está confirmado que o `openai/gpt-oss-20b` aceita `temperature: 0`, `max_completion_tokens`, `reasoning_effort: "low"` e `include_reasoning: false` juntos, nem que 400 tokens chegam ao raciocínio `low`, nem o tempo de resposta face aos 8 s. **Consequência:** se o Groq rejeitar algum parâmetro, todas as chamadas da camada 3 ficam com um `logger.error` com o status e o corpo, e a sugestão fica só com o histórico (sem resposta → 204); se 400 tokens não chegarem, o log diz `finish_reason: length` e o limite; se passar dos 8 s, o log diz `timeout de 8000 ms`. Em qualquer dos casos não há sugestões com origem `llm` até o utilizador correr os passos 1–4 do README §4 e, se preciso, ajustar `LLM_CATEGORIZACAO_*` ou `LLM_TIMEOUT_MS`.
- **`LLM_MODEL` ainda definida num `.env` local ou no Render é ignorada em silêncio.** **Consequência:** vale o `openai/gpt-oss-20b` sem aviso; quem a tiver posto noutro modelo não vê esse modelo a ser usado. No deploy, apagar `LLM_MODEL` (e `HF_MODEL`) no Render e pôr `LLM_API_KEY` (README §7).
- **(Resolvido a 2026-12-06: `LLM_CATEGORIZACAO_MAX_TOKENS` e `LLM_TIMEOUT_MS` vazias ou inválidas caem agora nos valores por omissão, 400 e 8000, com `inteiroOpcional` em `config/index.ts`; o que se segue já não acontece.)** **`LLM_CATEGORIZACAO_MAX_TOKENS` definida vazia dava `maxTokens: 0`** (`Number('')`), tal como já acontece com `LLM_TIMEOUT_MS` e `IA_SPACE_TIMEOUT_MS`; o README só prevê vazio para as duas variáveis de raciocínio. **Consequência:** com a linha vazia, cada pedido leva `max_completion_tokens: 0` e o Groq deve recusá-lo com um erro HTTP registado, e a camada 3 não sugere nada até a linha ser apagada ou preenchida. Não foi alterado (fora do §3).

## 3. Desvios do plano aprovado

- **`criarServico` no `IACategorizacaoService.spec.ts` passa a devolver também `categoriaRepo` e `grupoCategoriaRepo`**, além de `service`, `transacaoRepo` e `logger`. O README pede que o teste novo construa o serviço real "com os mesmos repos e logger de `criarServico`"; a função só devolvia dois deles. O teste novo chama `criarServico(false)` (que também põe a chave falsa e tira o Space) e constrói o `AICategorizationService` com o que ela devolve. Os outros testes não mudam.
- **A reposição do spy e do `config.ai.llm.categorizacao` é feita num `try/finally`**, para acontecer mesmo que uma asserção falhe.
- **O `fetch` simulado do teste "o modelo vem do pedido" usa `mockImplementation`** (uma `Response` nova por chamada), porque o corpo de uma `Response` só pode ser lido uma vez e `mockResolvedValue` devolveria a mesma nas duas chamadas.
- **Sem teste de fumo contra o Groq real.** O F0011 chamou o cliente compilado com uma chave inválida; aqui isso só mostraria o 401 da autenticação, sem dizer nada sobre os parâmetros novos, por isso não foi repetido.

## 4. Por verificar

- **Passo manual 1 (chave real de uma conta gratuita, valores por omissão): não corrido.** Não há conta nem chave Groq nesta sessão. Precisa de `LLM_API_KEY` real no `backend/.env`, sem `LLM_MODEL` nem `LLM_CATEGORIZACAO_*`, e o backend reiniciado (`docker compose restart poupame_backend`).
- **Passo manual 2 (descrição nova → categoria com origem `llm`, sem erros do `LlmClient`): não corrido.** Mesmo motivo; precisa também do frontend, de um browser e da Postgres para ver `origem_sugestao = 'llm'`.
- **Passo manual 3 (tempo da sugestão abaixo dos 8 s): não corrido, sem valor medido.** O README pedia o valor neste RESULT; fica por registar.
- **Passo manual 4 (`LLM_CATEGORIZACAO_MAX_TOKENS=5` → 204 e log com `finish_reason: length`): não corrido.** O formato do log está coberto pelo teste unitário com uma resposta simulada; não está confirmado que o Groq devolve `content` vazio com `finish_reason: "length"` neste caso.
- **Passo 5 (testes automáticos):** corrido, ver §5.

- **Passos 2 e 4 do README §4 depois do F0010 (nota de 2026-12-06, review do PR #110):** com a camada do histórico parecido, uma descrição nova pode ser respondida pelo histórico (p.ex. "Pingo Doce Porto" depois de gravar "Pingo Doce Matosinhos") antes de chegar ao LLM. Para estes passos testarem o LLM, usar um utilizador sem descrições parecidas no histórico (o README aprovado não é editado).

## 5. Como correr a verificação

- `cd backend && npm run build` — compila o backend com a configuração, o cliente e o service novos (prova que `config.ai.llm.categorizacao` encaixa em `ILlmPedidoOpcoes` e que mais nada lia `config.ai.llm.model`). Visto: passa.
- `cd backend && npm test` — corre as 143 specs em 18 suites. As desta change estão em `src/services/IACategorizacao/tests/LlmClient.spec.ts` (corpo com `max_completion_tokens` e sem parâmetros de raciocínio por omissão; parâmetros de raciocínio quando presentes; modelo por chamada; os três registos de resposta sem conteúdo; chave fora dos logs) e em `src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts` (o service real passa `config.ai.llm.categorizacao` ao `completar`). Visto: 143/143 (137 antes + 6 novos).
- `cd backend && npm run lint` — já falha antes desta change; tem de ficar nos 58 problemas (51 erros, 7 warnings). Visto: 58, igual; `npx eslint src/config/index.ts src/services/IACategorizacao/` sem problemas.
- **Como testar (README §4):** só o passo 5 foi corrido (acima); os passos 1–4 precisam de uma chave real do Groq e ficam em §4.

## 6. Inventário de alterações

- `backend/src/config/index.ts` — alterado (`textoOpcional`, `booleanoOpcional`, `config.ai.llm.categorizacao`, sai `model`, comentário novo)
- `backend/.env.example` — alterado (sai `LLM_MODEL`, entram as `LLM_CATEGORIZACAO_*`)
- `backend/src/services/IACategorizacao/LlmClient.ts` — alterado (`ILlmPedidoOpcoes`, `completar(messages, pedido)`, corpo do pedido, `extrairFinishReason`, registos)
- `backend/src/services/IACategorizacao/IACategorizacaoService.ts` — alterado (construtor e `pedirAoLlm`)
- `backend/src/services/IACategorizacao/tests/LlmClient.spec.ts` — alterado (`PEDIDO`, corpo esperado, 5 testes novos)
- `backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts` — alterado (import do `LlmClient`, retorno de `criarServico`, 1 teste novo)
- `CLAUDE.md` — alterado (camada 3 da linha "Category suggestion")
- `docs/changes/features/F0012-llm-gpt-oss-20b-groq/README.md` — novo (spec aprovada, não alterada)
- `docs/changes/features/F0012-llm-gpt-oss-20b-groq/RESULT.md` — novo
- `docs/changes/features/README.md` — alterado (linha da F0012)
