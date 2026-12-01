# F0012 — LLM da sugestão passa ao `openai/gpt-oss-20b` do Groq, com modelo e parâmetros por uso

| | |
| :--- | :--- |
| **Tipo** | Feature — [issue #99](https://github.com/DiogoMMP/Poupa-me/issues/99) "Trocar o modelo do LLM para o gpt-oss-20b (Llama fora do plano gratuito do Groq)"; corrige o modelo por omissão do [F0011](../F0011-llm-groq-e-metricas-sugestao/README.md) (issue #53) e prepara o `LlmClient` para vários modelos (o bot do Telegram, issue #98, vai usar mais do que um) |
| **Branch** | `feature/categorizacao-modelo-proprio` (base: `develop`), a mesma do F0009, do F0011 e do F0010; um só PR no fim, com as quatro features (§6) |
| **Estado** | Aprovado |
| **Âmbito** | O `LlmClient` passa a guardar só a ligação (URL, chave, timeout) e recebe o modelo e os parâmetros em cada chamada; a configuração separa a ligação partilhada (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_TIMEOUT_MS`) dos parâmetros por uso (`LLM_CATEGORIZACAO_*`). A categorização passa a usar o `openai/gpt-oss-20b` com `max_completion_tokens` configurável (400) em vez dos 15 fixos, `reasoning_effort` (`low`) e `include_reasoning` (`false`), estes dois omitidos quando vazios; uma resposta sem conteúdo passa a registar o `finish_reason`. |
| **Verificação** | `backend`: `npm run build`, `npm run lint`, `npm test`. Teste manual com uma chave real do Groq (§4) |

## 1. Situação

A camada 3 da sugestão de categoria (F0011) chama o Groq pelo `LlmClient`, com o modelo por omissão `llama-3.1-8b-instant`. Na consola do Groq (2026-12-01), os Llama (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`) passaram a **Enterprise** ("Contact Sales") e já não estão no plano gratuito. Com uma conta gratuita, todas as chamadas da camada 3 falham. Os modelos de chat do plano gratuito, em Production, são o `openai/gpt-oss-20b` e o `openai/gpt-oss-120b` (ambos com 30 pedidos/min, 1 000 pedidos/dia, 8 000 tokens/min e 200 000 tokens/dia).

Os gpt-oss são modelos de raciocínio. A [documentação do Groq sobre raciocínio](https://console.groq.com/docs/reasoning) diz:

- por omissão, o raciocínio vem num campo à parte da resposta, `choices[0].message.reasoning`, e o `content` só tem a resposta final; com `include_reasoning: false`, o campo `reasoning` não vem;
- "With `openai/gpt-oss-20b` and `openai/gpt-oss-120b`, the `reasoning_format` parameter is not supported"; `include_reasoning` e `reasoning_format` são mutuamente exclusivos;
- `reasoning_effort` só existe nos gpt-oss e aceita `low`, `medium` e `high`;
- o limite por omissão `max_completion_tokens` é 1024 e "may be too low for complex reasoning".

A documentação não diz se os tokens de raciocínio contam para o limite. O pedido de hoje pede **15 tokens**: se contarem, o modelo esgota-os a raciocinar e devolve o `content` vazio. O `LlmClient` regista então `LlmClient: resposta do LLM sem conteúdo`, sem dizer porquê, e a camada 3 não sugere nada.

Além disso, o `LlmClient` recebe o modelo no construtor, por isso cada instância serve um só modelo. O bot do Telegram (issue #98) vai usar mais do que um modelo do mesmo fornecedor (p.ex. `openai/gpt-oss-20b` para registar movimentos e `openai/gpt-oss-120b` para responder a perguntas), com a mesma chave. Esta change separa a ligação (partilhada) dos parâmetros do pedido (por uso), para o bot só acrescentar configuração.

**Evidência:**

- [`backend/src/config/index.ts:101-107`](../../../../backend/src/config/index.ts): comentário da l. 101 "LLM (camada 3, F0011): API compatível com a da OpenAI, Groq por omissão; sem LLM_API_KEY a camada é saltada." e `llm: { baseUrl: process.env.LLM_BASE_URL ?? 'https://api.groq.com/openai/v1', apiKey: process.env.LLM_API_KEY, model: process.env.LLM_MODEL ?? 'llama-3.1-8b-instant', timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000) }`.
- [`backend/src/services/IACategorizacao/LlmClient.ts`](../../../../backend/src/services/IACategorizacao/LlmClient.ts):
  - `ILlmMensagem` (l. 1-4): `{ role: 'system' | 'user'; content: string }`;
  - `ILlmClientOpcoes` (l. 6-12): `{ baseUrl: string; apiKey: string; model: string; timeoutMs: number }`;
  - construtor (l. 23-26): `(opcoes: ILlmClientOpcoes, logger: { error: (...args: unknown[]) => void })`;
  - `completar(messages: ILlmMensagem[], maxTokens: number): Promise<string | null>` (l. 32); o corpo do pedido (l. 42) é `JSON.stringify({ model: this.opcoes.model, messages, max_tokens: maxTokens, temperature: 0 })`;
  - resposta sem conteúdo (l. 52-57): `const conteudo = LlmClient.extrairConteudo(dados); if (conteudo === null) { this.logger.error('LlmClient: resposta do LLM sem conteúdo'); } return conteudo;`;
  - `extrairConteudo(dados: unknown): string | null` (l. 71-77) devolve `choices[0].message.content` quando é uma string não vazia.
- [`backend/src/services/IACategorizacao/IACategorizacaoService.ts`](../../../../backend/src/services/IACategorizacao/IACategorizacaoService.ts):
  - import `LlmClient` (l. 17) e o campo `private llmClient: LlmClient | null` (l. 88);
  - construtor (l. 97-99): `const { apiKey, baseUrl, model, timeoutMs } = config.ai.llm; this.llmClient = apiKey ? new LlmClient({ baseUrl, apiKey, model, timeoutMs }, logger) : null;`;
  - `pedirAoLlm(description, labels, tipo)` (l. 271-290): monta as mensagens e chama `this.llmClient.completar([...], 15)`.
- [`backend/src/services/IACategorizacao/tests/LlmClient.spec.ts`](../../../../backend/src/services/IACategorizacao/tests/LlmClient.spec.ts): `OPCOES` (l. 5) com `model: 'llama-3.1-8b-instant'`; todos os testes chamam `cliente.completar(MENSAGENS, 15)`; o teste "uma resposta 200 válida devolve o conteúdo e envia o pedido esperado" (l. 41-54) confirma o corpo `{ model: 'llama-3.1-8b-instant', messages: MENSAGENS, max_tokens: 15, temperature: 0 }`; os casos de resposta sem conteúdo estão em l. 75-86; `fetch` simulado com `global.fetch = fetchMock` e `respostaJson(corpo, status)`; `esperarChaveForaDosLogs()` (l. 35-39).
- [`backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts`](../../../../backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts): `criarServico(comSpace, comLlm = true)` (l. 81-104) escreve `config.ai.*` (incluindo `config.ai.llm.apiKey`) e constrói `ServicoTeste`, a subclasse que substitui `pedirAoLlm`; o Space é simulado com `jest.spyOn(CategorizadorSpaceClient.prototype, 'predict')` (l. 108).
- [`backend/.env.example:24-42`](../../../../backend/.env.example): a secção "Categorização automática (IA)" com `HF_TOKEN`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL=llama-3.1-8b-instant` (comentário "Modelo do LLM; confirmar na consola do Groq que está incluído no plano da conta"), `LLM_TIMEOUT_MS=8000`, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS`, `IA_LIMIAR_CONFIANCA` e `IA_CATEGORIAS_EXCLUIDAS`. `HF_SPACE_ID`, `HF_TOKEN` e `IA_SPACE_TIMEOUT_MS` continuam a ser precisas (camada 2, o modelo próprio do F0010, ainda por fazer). O `.env.example` da raiz só tem `NGROK_AUTHTOKEN`.
- [`CLAUDE.md`](../../../../CLAUDE.md), linha "Category suggestion": "LLM through an OpenAI-compatible API, Groq by default (`LlmClient`; `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_TIMEOUT_MS`; skipped without `LLM_API_KEY`)".
- `LLM_MODEL` só é lida em `config/index.ts` (grep em `backend/src`). O F0011 ainda não foi para o Render, por isso renomeá-la não parte nenhum ambiente em uso.
- O logger do `LlmClient` só tem `error` (o tipo do construtor), por isso todos os registos desta change usam `error`.
- Não há hooks de commit no repo.

**Inventário:**

- **A. Configuração:** ligação partilhada e parâmetros por uso em `config.ai.llm`; `backend/.env.example`.
- **B. `LlmClient`:** opções do construtor só com a ligação; modelo e parâmetros por chamada; corpo do pedido (`max_completion_tokens`, parâmetros de raciocínio opcionais); registo do `finish_reason` numa resposta sem conteúdo.
- **C. `IACategorizacaoService`:** constrói o `LlmClient` só com a ligação e pede com os parâmetros de `config.ai.llm.categorizacao`.
- **D. Testes:** `LlmClient.spec.ts` e `IACategorizacaoService.spec.ts`.
- **E. Documentação:** `CLAUDE.md`.

**Escala:** ~180 linhas revisáveis (código ~60, testes ~120), 6 ficheiros de código e documentação alterados, 0 ficheiros novos de código, 0 dependências novas.

## 2. Resultado pretendido

Com uma conta gratuita do Groq e só `LLM_API_KEY` definida, a camada 3 chama o `openai/gpt-oss-20b` com raciocínio `low`, sem o raciocínio na resposta e com até 400 tokens. Uma descrição sem histórico nem resposta do modelo próprio recebe uma categoria com origem `llm`. Se o modelo devolver o `content` vazio, o log diz o modelo e o `finish_reason`; com `length`, diz também que o limite se esgotou e qual era o valor. Para usar um modelo sem raciocínio, basta deixar vazias `LLM_CATEGORIZACAO_REASONING_EFFORT` e `LLM_CATEGORIZACAO_INCLUDE_REASONING`, e o pedido deixa de levar esses parâmetros.

O `LlmClient` passa a ser só a ligação a um fornecedor compatível com a API da OpenAI. Quem o usa diz, em cada chamada, que modelo e que parâmetros quer. Um uso novo (p.ex. o bot) acrescenta um bloco `config.ai.llm.<uso>` e variáveis `LLM_<USO>_*`, sem mudar o cliente.

**Decisões:**

- **Modelo por omissão da categorização:** `openai/gpt-oss-20b`. O `120b` fica disponível por `LLM_CATEGORIZACAO_MODEL`, mas o 20b chega para escolher uma categoria e responde mais depressa.
- **`config.ai.llm`** passa a ser:
  ```ts
  llm: {
      baseUrl: process.env.LLM_BASE_URL ?? 'https://api.groq.com/openai/v1',
      apiKey: process.env.LLM_API_KEY,
      timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000),
      categorizacao: {
          model: process.env.LLM_CATEGORIZACAO_MODEL ?? 'openai/gpt-oss-20b',
          maxTokens: Number(process.env.LLM_CATEGORIZACAO_MAX_TOKENS ?? 400),
          reasoningEffort: textoOpcional(process.env.LLM_CATEGORIZACAO_REASONING_EFFORT ?? 'low'),
          includeReasoning: booleanoOpcional(process.env.LLM_CATEGORIZACAO_INCLUDE_REASONING ?? 'false'),
      },
  },
  ```
  `model` deixa de existir no nível de cima e `LLM_MODEL` deixa de ser lida.
- **Funções locais em `config/index.ts`**, fora do objeto exportado, antes do `export default`:
  - `function textoOpcional(valor: string | undefined): string | undefined`: `undefined` quando `valor` é `undefined` ou só tem espaços; senão `valor.trim()`;
  - `function booleanoOpcional(valor: string | undefined): boolean | undefined`: depois de `trim()` e em minúsculas, `'true'` → `true`, `'false'` → `false`, qualquer outro valor (incluindo `undefined` e string vazia) → `undefined`.
  O `reasoningEffort` não é validado no backend: um valor que o fornecedor não aceite dá um erro HTTP, que o `LlmClient` já regista.
- **Comentário em `config/index.ts`** (substitui o da l. 101): `// LLM (F0011/F0012): ligação partilhada a uma API compatível com a da OpenAI (Groq por omissão); sem LLM_API_KEY o LLM é saltado. Cada uso tem o seu modelo e parâmetros (LLM_<USO>_*); REASONING_EFFORT e INCLUDE_REASONING vazios = não enviados (modelos sem raciocínio).`
- **Tipos no `LlmClient.ts`:**
  - `ILlmClientOpcoes` passa a `{ baseUrl: string; apiKey: string; timeoutMs: number }` (sai `model`);
  - novo `export interface ILlmPedidoOpcoes { model: string; maxTokens: number; reasoningEffort?: string; includeReasoning?: boolean }`;
  - `completar(messages: ILlmMensagem[], pedido: ILlmPedidoOpcoes): Promise<string | null>` (o 2.º parâmetro deixa de ser `maxTokens: number`).
  O formato de `config.ai.llm.categorizacao` é compatível com `ILlmPedidoOpcoes`, por isso é passado tal como está.
- **Corpo do pedido:** `{ model: pedido.model, messages, max_completion_tokens: pedido.maxTokens, temperature: 0 }`, mais `reasoning_effort: pedido.reasoningEffort` só quando não é `undefined` e `include_reasoning: pedido.includeReasoning` só quando não é `undefined`. **Nunca** se envia `reasoning_format`. `max_tokens` deixa de ser enviado: o Groq e a OpenAI usam `max_completion_tokens` (o `max_tokens` é o nome antigo).
- **Resposta sem conteúdo:** quando `extrairConteudo` devolve `null`, o `LlmClient` lê o `finish_reason` com um novo método privado estático `extrairFinishReason(dados: unknown): string | undefined` (devolve `choices[0].finish_reason` quando é string; as mesmas defesas de `extrairConteudo`: objeto e `choices` array). O registo passa a ser:
  - com `finish_reason === 'length'`: `this.logger.error('LlmClient: resposta do modelo %s sem conteúdo (finish_reason: length); o limite de %d tokens esgotou-se antes da resposta', pedido.model, pedido.maxTokens)`;
  - noutros casos: `this.logger.error('LlmClient: resposta do modelo %s sem conteúdo (finish_reason: %s)', pedido.model, finishReason ?? 'desconhecido')`.
  O comportamento não muda: devolve `null` e quem chama segue para o fallback. Uma resposta **com** conteúdo e `finish_reason: 'length'` não é registada: um nome de categoria cortado não será uma candidata e o service já o rejeita com `logger.info`.
- **No `IACategorizacaoService`:**
  - construtor: `const { apiKey, baseUrl, timeoutMs } = config.ai.llm; this.llmClient = apiKey ? new LlmClient({ baseUrl, apiKey, timeoutMs }, logger) : null;`;
  - `pedirAoLlm`: troca o `15` por `config.ai.llm.categorizacao`, lido no momento da chamada. O prompt e o resto ficam iguais.
- **Onde vive o `LlmClient`:** continua criado dentro do `IACategorizacaoService`. Registá-lo no container de DI, para ser partilhado com o bot, fica para a issue #98.
- **Timeout:** os 8000 ms de `LLM_TIMEOUT_MS` ficam como estão e continuam partilhados. O teste manual (§4) mede o tempo com raciocínio `low`; se passar dos 8 s, regista-se em RESULT §2 e o valor só muda noutra change.
- **`backend/.env.example`**, secção "Categorização automática (IA)":
  - o comentário de `LLM_BASE_URL` passa a: `# LLM: ligação partilhada por todos os usos (qualquer API compatível com a da OpenAI; por omissão, o Groq)`;
  - sai a linha `LLM_MODEL=llama-3.1-8b-instant` e o seu comentário;
  - depois de `LLM_TIMEOUT_MS=8000`, entram, por esta ordem:
    - `# Categorização (camada 3 da sugestão): modelo e parâmetros. No plano gratuito do Groq só há os gpt-oss (os Llama passaram a Enterprise)`
    - `LLM_CATEGORIZACAO_MODEL=openai/gpt-oss-20b`
    - `# Máximo de tokens da resposta, incluindo o raciocínio dos modelos de raciocínio`
    - `LLM_CATEGORIZACAO_MAX_TOKENS=400`
    - `# Esforço de raciocínio (gpt-oss: low, medium ou high). Vazio = não enviado (modelos sem raciocínio)`
    - `LLM_CATEGORIZACAO_REASONING_EFFORT=low`
    - `# true/false: incluir o raciocínio na resposta. Vazio = não enviado (modelos sem raciocínio)`
    - `LLM_CATEGORIZACAO_INCLUDE_REASONING=false`
    - `# Exemplo sem raciocínio: LLM_CATEGORIZACAO_MODEL=qwen/qwen3.8-27b, LLM_CATEGORIZACAO_REASONING_EFFORT=none e LLM_CATEGORIZACAO_INCLUDE_REASONING vazio (o Qwen estava em Preview no Groq a 2026-12-01; o gpt-oss-20b está em Production)`
  - `HF_TOKEN`, `LLM_API_KEY`, `LLM_TIMEOUT_MS`, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS`, `IA_LIMIAR_CONFIANCA` e `IA_CATEGORIAS_EXCLUIDAS` ficam como estão (o Space continua nos planos, F0010). O `.env.example` da raiz não muda.
- **`CLAUDE.md`**, na linha "Category suggestion", o troço da camada 3 passa a: "LLM through an OpenAI-compatible API, Groq by default (`LlmClient`, which holds only the connection — `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_TIMEOUT_MS` — and takes the model and parameters per call; the categorização use reads `config.ai.llm.categorizacao` from `LLM_CATEGORIZACAO_MODEL` default `openai/gpt-oss-20b`, a reasoning model, `LLM_CATEGORIZACAO_MAX_TOKENS` default 400, `LLM_CATEGORIZACAO_REASONING_EFFORT` default `low` and `LLM_CATEGORIZACAO_INCLUDE_REASONING` default `false`, the last two left empty for a model without reasoning; a new use adds its own `config.ai.llm.<uso>` block and `LLM_<USO>_*` variables; skipped without `LLM_API_KEY`)". Nada mais muda nessa linha.
- **O README do F0011 não se altera** (é a spec aprovada dele); este registo é o que documenta a troca.

**Alternativas rejeitadas:**

- **Fazer a reorganização para vários modelos só na issue do bot:** o utilizador preferiu já; renomear `LLM_MODEL` agora não custa nada, porque o F0011 ainda não foi para o Render.
- **Uma instância de `LlmClient` por modelo, com o modelo no construtor:** repete a ligação (URL, chave, timeout) por cada uso.
- **Preparar já a voz (Whisper, `/audio/transcriptions`) e as fotos (modelo de visão, imagens nas mensagens):** formatos de pedido diferentes, que só a issue #98 vai definir.
- **Registar já o `LlmClient` no container de DI:** só faz sentido quando houver um segundo consumidor (o bot).
- **`reasoning_format: "hidden"`:** não é suportado nos gpt-oss (documentação do Groq).
- **`openai/gpt-oss-120b` por omissão:** mais lento e mais pesado do que o necessário para escolher uma categoria; fica configurável.
- **Ler o `reasoning` como resposta quando o `content` vem vazio:** o raciocínio não é o nome de uma categoria.
- **Validar `reasoning_effort` no backend:** amarraria o cliente genérico aos valores do Groq; um valor errado já dá um erro HTTP registado.
- **Subir já o timeout:** sem medir, seria um palpite.

## 3. Implementação

Três fases, nesta branch. As Fases 1 e 2 entram no mesmo commit (§6): `config.ai.llm.model` deixa de existir na Fase 1 e o service, que é o único a lê-lo, só muda na Fase 2, por isso a Fase 1 sozinha não compila.

**Fase 1 — Configuração (A).**

- `backend/src/config/index.ts` (alterado): as funções `textoOpcional` e `booleanoOpcional` (§2) antes do `export default`; `ai.llm` como em §2; o comentário novo.
- `backend/.env.example` (alterado): as linhas de §2.

**Fase 2 — `LlmClient` e service (B, C), com os testes (D).**

- `backend/src/services/IACategorizacao/LlmClient.ts` (alterado): os tipos, o corpo do pedido, `extrairFinishReason` e os registos de §2. O comentário do `completar` passa a: `Asks the model in pedido to complete the conversation, with pedido.maxTokens as max_completion_tokens and the reasoning parameters only when set.`
- `backend/src/services/IACategorizacao/IACategorizacaoService.ts` (alterado): construtor e `pedirAoLlm` conforme §2.
- `backend/src/services/IACategorizacao/tests/LlmClient.spec.ts` (alterado):
  - `OPCOES` passa a `{ baseUrl: 'https://api.groq.com/openai/v1', apiKey: CHAVE, timeoutMs: 50 }` e entra `const PEDIDO: ILlmPedidoOpcoes = { model: 'openai/gpt-oss-20b', maxTokens: 15 }`; todas as chamadas `cliente.completar(MENSAGENS, 15)` passam a `cliente.completar(MENSAGENS, PEDIDO)`;
  - o teste "uma resposta 200 válida…" passa a esperar o corpo `{ model: 'openai/gpt-oss-20b', messages: MENSAGENS, max_completion_tokens: 15, temperature: 0 }` e confirma que **não** tem `max_tokens`, `reasoning_effort`, `include_reasoning` nem `reasoning_format`;
  - o teste "uma resposta %s devolve null" (l. 75-86) mantém-se; o caso "conteúdo vazio" continua a passar porque continua a haver um `logger.error`;
  - novo: "envia reasoning_effort e include_reasoning quando estão no pedido" — `completar(MENSAGENS, { ...PEDIDO, reasoningEffort: 'low', includeReasoning: false })` com resposta 200 válida; o corpo tem `reasoning_effort: 'low'` e `include_reasoning: false`, e não tem `reasoning_format`;
  - novo: "o modelo vem do pedido, não do cliente" — duas chamadas no mesmo cliente com `model: 'openai/gpt-oss-20b'` e `model: 'openai/gpt-oss-120b'`; o `model` do corpo de cada pedido é o da respetiva chamada;
  - novo: "resposta só com raciocínio e finish_reason length devolve null e regista o limite" — resposta `{ choices: [{ message: { content: '', reasoning: 'a pensar' }, finish_reason: 'length' }] }`; devolve `null` e `logger.error` foi chamado com `(expect.stringContaining('finish_reason: length'), 'openai/gpt-oss-20b', 15)`;
  - novo: "resposta sem conteúdo regista o modelo e o finish_reason" — `{ choices: [{ message: { content: '' }, finish_reason: 'stop' }] }`; `logger.error` com `(expect.stringContaining('finish_reason: %s'), 'openai/gpt-oss-20b', 'stop')`;
  - novo: "resposta sem conteúdo nem finish_reason regista desconhecido" — `{ choices: [{ message: { content: '' } }] }`; `logger.error` com `(expect.any(String), 'openai/gpt-oss-20b', 'desconhecido')`;
  - todos os testes novos que registam chamam `esperarChaveForaDosLogs()`.
- `backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts` (alterado): novo teste "pede ao LLM o modelo e os parâmetros da categorização" — com `historico = []` e sem Space, `config.ai.llm.apiKey = 'chave-falsa'` e `config.ai.llm.categorizacao = { model: 'modelo-de-teste', maxTokens: 321, reasoningEffort: 'low', includeReasoning: false }`; constrói um `AICategorizationService` (a classe real, não `ServicoTeste`) com os mesmos repos e logger de `criarServico` e `jest.spyOn(LlmClient.prototype, 'completar').mockResolvedValue('Supermercado')`; `suggestCategory('Pingo Doce', USER, 'Saída')` devolve origem `llm`, e `completar` foi chamado uma vez com `(expect.any(Array), { model: 'modelo-de-teste', maxTokens: 321, reasoningEffort: 'low', includeReasoning: false })`. No fim, repor o spy (`mockRestore`) e o `config.ai.llm.categorizacao` original (guardado numa variável antes do teste), para não afetar os outros testes.

**Fase 3 — Documentação (E).**

- `CLAUDE.md` (alterado): a linha de §2.

## 4. Verificação

**Comandos (baseline a registar antes da Fase 1):**

- `backend/`: `npm run build` (passa), `npm run lint` (já falha antes desta change, com 58 problemas: 51 erros e 7 avisos em 18 ficheiros; o número não pode subir), `npm test` (137 testes em 18 suites antes desta change).

Passa quando o build e os testes passam (137 + os 6 novos) e o lint fica nos mesmos 58 problemas.

**Como testar:**

1. No `backend/.env` local, definir `LLM_API_KEY` com uma chave de uma conta **gratuita** do Groq e apagar `LLM_MODEL` e qualquer `LLM_CATEGORIZACAO_*` (para valerem os valores por omissão). Reiniciar o backend (`docker compose restart poupame_backend`).
2. Num form de criação de Saída, escrever uma descrição que nunca foi usada (p.ex. "Pingo Doce Matosinhos") e sair do campo. Esperado: o form fica com uma categoria preenchida; na BD, depois de gravar, `origem_sugestao = 'llm'`; nos logs do backend, nenhum erro do `LlmClient`.
3. Medir o tempo da sugestão (separador Network do browser, pedido `/api/ia-categorizacao/sugerir`). Esperado: abaixo dos 8 s do `LLM_TIMEOUT_MS`. Registar o valor no RESULT.
4. Pôr `LLM_CATEGORIZACAO_MAX_TOKENS=5`, reiniciar e repetir o passo 2 com outra descrição nova. Esperado: sem sugestão (204) e no log `LlmClient: resposta do modelo openai/gpt-oss-20b sem conteúdo (finish_reason: length); o limite de 5 tokens esgotou-se antes da resposta`. Repor o valor.
5. Testes automáticos que esta change acrescenta: os 5 novos em `LlmClient.spec.ts` e o novo em `IACategorizacaoService.spec.ts` (§3).

Os passos 1 a 4 precisam de uma chave real do Groq; se não puderem ser corridos, vão para RESULT §4.

## 5. Riscos

- **Os gpt-oss não respeitarem `temperature: 0` ou rejeitarem algum parâmetro** → erro HTTP em todas as chamadas. Validação: passo 2 do "Como testar"; o erro aparece no log com o status e o corpo.
- **400 tokens não chegarem para o raciocínio `low`** → `content` vazio. Validação: passo 2; se acontecer, o log mostra `finish_reason: length` e resolve-se por `LLM_CATEGORIZACAO_MAX_TOKENS`, sem código.
- **A resposta com raciocínio passar dos 8 s** → timeout e sem sugestão. Validação: passo 3.
- **Um `.env` local ou do Render ainda com `LLM_MODEL`** → é ignorada em silêncio e vale o `openai/gpt-oss-20b`. Aceite: é o modelo certo; o "Como testar" manda apagá-la e §7 lembra o Render.
- **Outro fornecedor compatível não aceitar `max_completion_tokens`** → erro HTTP. Aceite: o Groq e a OpenAI aceitam-no; só o Groq é usado.
- **Mais tokens por pedido gastarem a quota diária** (200 000 tokens/dia no 20b): com ~400 tokens por pedido no pior caso, são ~500 pedidos/dia. A camada 3 só corre quando o histórico e o modelo próprio não respondem. Validação: os limites ficam visíveis na consola do Groq.
- **A chave aparecer nos logs novos.** Validação: os testes novos chamam `esperarChaveForaDosLogs()`.
- **Um teste alterar `config.ai.llm.categorizacao` e afetar os outros.** Validação: o teste novo do service repõe o valor e o spy; a suite inteira passa.

## 6. Ordem dos commits

Esta change vai para a branch `feature/categorizacao-modelo-proprio`, que junta várias features da issue #53 num só PR para `develop`, aberto no fim: o F0009 e o F0011 (já com commit), este F0012 e o F0010 (o modelo próprio). Não cria branches nem worktrees. Esta change escreve o `RESULT.md` e adiciona a linha do F0012 ao índice de features.

A configuração e o código entram no mesmo commit, porque `config.ai.llm.model` deixa de existir e o service é o único que o lia.

| # | Unidade | Ficheiros | Inventário |
| :--- | :--- | :--- | :--- |
| 1 | `LlmClient` com modelo por chamada, configuração por uso e gpt-oss-20b | `backend/src/config/index.ts`, `backend/.env.example`, `LlmClient.ts`, `IACategorizacaoService.ts`, `LlmClient.spec.ts`, `IACategorizacaoService.spec.ts` | A, B, C, D |
| 2 | Registo e documentação | `CLAUDE.md`, `docs/changes/features/F0012-llm-gpt-oss-20b-groq/{README,RESULT}.md`, `docs/changes/features/README.md` | E |

## 7. Fora de âmbito / passagem

- **Bot do Telegram (#98):** acrescenta os seus usos (`config.ai.llm.<uso>` e `LLM_<USO>_*`, p.ex. registo com o 20b e perguntas com o 120b), regista o `LlmClient` no container de DI para o partilhar, e define a voz (Whisper) e as fotos (modelo de visão), que usam pedidos de outro formato.
- **Render, no deploy:** pôr `LLM_API_KEY`; apagar `LLM_MODEL` e `HF_MODEL` se existirem.
- **Ajustar `LLM_TIMEOUT_MS` ou `LLM_CATEGORIZACAO_MAX_TOKENS`** se o teste manual mostrar que os valores por omissão não chegam: o utilizador, por variável de ambiente.
- **F0010 (modelo próprio no Space):** continua nos planos, nesta mesma branch; `HF_SPACE_ID`, `HF_TOKEN` e `IA_SPACE_TIMEOUT_MS` ficam no `.env.example`.
- **Um segundo fornecedor de LLM:** decidido no F0011 que não.
- **`docs/wiki/`:** atualizado pelo fluxo da knowledge base (`compile-wiki`), não por esta change.
