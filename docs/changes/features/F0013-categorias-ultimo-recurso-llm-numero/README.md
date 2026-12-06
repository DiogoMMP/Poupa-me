# F0013 — Clientes externos em `infra/`, categorias de último recurso e o LLM responde com o número da categoria

| | |
| :--- | :--- |
| **Tipo** | Feature — [issue #53](https://github.com/DiogoMMP/Poupa-me/issues/53); altera decisões do [F0009](../F0009-categorizacao-modelo-proprio/README.md) (exclusão de categorias, cliente do Space) e da camada LLM do [F0011](../F0011-llm-groq-e-metricas-sugestao/README.md)/[F0012](../F0012-llm-gpt-oss-20b-groq/README.md) |
| **Branch** | `feature/categorizacao-modelo-proprio` (base: `develop`), a mesma do F0009, F0011, F0012 e F0010; um só PR no fim, com todas |
| **Estado** | Aprovado |
| **Âmbito** | (1) Os clientes de serviços externos (`LlmClient`, `CategorizadorSpaceClient`) saem de `services/IACategorizacao/` para uma camada nova `infra/`, com uma interface cada, registados no container de DI e injetados no `IACategorizacaoService`; sem mudança de comportamento. (2) As categorias de `IA_CATEGORIAS_EXCLUIDAS` deixam de ser excluídas e passam a ser **de último recurso** (`IA_CATEGORIAS_ULTIMO_RECURSO`, lida só do ambiente, sem nomes fixos no código): entram nas candidatas, o LLM é instruído a usá-las só em último caso, e uma resposta de último recurso, de qualquer camada, só é devolvida se nenhuma camada der outra. (3) O LLM recebe as categorias numeradas e responde com o número; um nome é aceite como alternativa, comparado com a mesma normalização dos dois lados. |
| **Verificação** | `backend`: `npm run build`, `npm run lint`, `npm test`. Teste manual com a chave do Groq (§4) |

## 1. Situação

**Clientes externos dentro de um contexto de negócio.** O `LlmClient` (cliente genérico de uma API de chat compatível com a da OpenAI, F0011/F0012) e o `CategorizadorSpaceClient` (cliente do Hugging Face Space, F0009) estão em `backend/src/services/IACategorizacao/`, e o `IACategorizacaoService` cria-os com `new` no construtor. O `LlmClient` não tem nada de categorização e o bot do Telegram (issue #98) também o vai usar. O backend já tem infraestrutura para a BD (`persistence/`, `repos/`), mas não tem um sítio para clientes de serviços externos. O utilizador decidiu criar uma camada `infra/` para eles, com interfaces e registo no container de DI, nesta mesma change.

**Exclusão demasiado forte.** O F0009 exclui da sugestão as categorias cujo nome está em `IA_CATEGORIAS_EXCLUIDAS` (por omissão `Outros,Sem Categoria`), para o ruído dos dados antigos (as 519 transações antigas em "Outros") não contaminar a sugestão. O utilizador discorda: há descrições em que "Outras Despesas" é mesmo a resposta certa, e com a exclusão a sugestão fica vazia nesses casos. Decidiu que essas categorias passam a ser **de último recurso**: só sugeridas quando nenhuma camada tiver outra resposta.

**Comparação do nome da resposta do LLM partida.** No teste com a chave real do Groq (2026-12-01), para a descrição "gelado beira mar", o LLM respondeu uma categoria que existe, "Outras Despesas (Outros)", e o backend registou:

```
info:    Sugestão da IA para "gelado beira mar": Outras Despesas Outros
info:    Sugestão da IA rejeitada (não é uma categoria candidata): Outras Despesas Outros
```

A resposta é limpa com `replace(/[^\w\sÀ-ú]/gi, '')`, que tira os parênteses, e depois comparada com o nome real, que os mantém. Qualquer categoria com parênteses, hífen, "&" ou outra pontuação no nome é sempre rejeitada, mesmo quando o LLM acerta. O utilizador exige que a sugestão da IA seja **obrigatoriamente uma categoria existente**. A categoria escolhida pelo LLM é uma questão de critério (para um gelado na praia, o utilizador diria Lazer); isso resolve-se pelas escolhas do utilizador, que o histórico aprende, não por esta change.

(No mesmo log aparecia `CategorizadorSpaceClient: chamada ao Space falhou: ... received status 503`: é esperado, porque o `HF_SPACE_ID` está definido no `.env` local e o Space ainda não tem app — F0010. Fora de âmbito.)

**Evidência** (estado da branch depois do commit `19410ab`, F0012):

- [`backend/src/services/IACategorizacao/LlmClient.ts`](../../../../backend/src/services/IACategorizacao/LlmClient.ts): exporta `ILlmMensagem`, `ILlmClientOpcoes` (`{ baseUrl: string; apiKey: string; timeoutMs: number }`) e `ILlmPedidoOpcoes` (`{ model: string; maxTokens: number; reasoningEffort?: string; includeReasoning?: boolean }`); `export default class LlmClient` com `constructor(private opcoes: ILlmClientOpcoes, private logger: { error: (...args: unknown[]) => void })` e `completar(messages, pedido): Promise<string | null>`. Sem decoradores de DI.
- [`backend/src/services/IACategorizacao/CategorizadorSpaceClient.ts`](../../../../backend/src/services/IACategorizacao/CategorizadorSpaceClient.ts): exporta `IPrevisaoCategorizador` (`{ categoriaId: string; confianca: number }`) e `ICategorizadorSpaceOpcoes` (`{ spaceId: string; hfToken?: string; timeoutMs: number }`); `export default class CategorizadorSpaceClient` com `constructor(private opcoes, private logger)`, `predict(descricao, candidatas): Promise<IPrevisaoCategorizador | null>` e o estático `validar(resposta, candidatas)`. Sem decoradores de DI.
- [`backend/src/services/IACategorizacao/IACategorizacaoService.ts`](../../../../backend/src/services/IACategorizacao/IACategorizacaoService.ts):
  - imports de `./CategorizadorSpaceClient.js` e `./LlmClient.js` (l. 16-17); campos `private llmClient: LlmClient | null` e `private spaceClient: CategorizadorSpaceClient | null` (l. 88-89);
  - construtor (l. 91-107): `@Inject('CategoriaRepo')`, `@Inject('GrupoCategoriaRepo')`, `@Inject('TransacaoRepo')`, `@Inject('logger')`; cria `new LlmClient({ baseUrl, apiKey, timeoutMs }, logger)` só com `config.ai.llm.apiKey`, e `new CategorizadorSpaceClient({ spaceId, hfToken, timeoutMs: config.ai.spaceTimeoutMs }, logger)` só com `config.ai.spaceId`; senão `null`;
  - `normalizarNome(nome)` (l. 19-22): minúsculas e sem acentos, usado só para comparar com `IA_CATEGORIAS_EXCLUIDAS`;
  - comentário da classe (l. 78-85) com "without the excluded names (IA_CATEGORIAS_EXCLUIDAS)";
  - `suggestCategory` (l. 113-167): candidatas → histórico (devolve logo) → Space, se `this.spaceClient` (acima do limiar devolve logo; abaixo guarda `doModelo`) → LLM (devolve logo) → `doModelo` → `null`;
  - `calcularCandidatas(tipo)` (l. 190-205): tira as categorias com `papel` e as de `categoriasExcluidas`, e filtra pelo tipo do grupo;
  - `sugerirPeloHistorico(normalizada, userId, candidatas)` (l. 211-238): soma `total` e guarda `ultima` por categoria candidata com a mesma descrição normalizada; ganha o maior `total`, em empate a `ultima` mais recente;
  - `sugerirPeloLlm(description, candidatas, tipo)` (l. 244-265): `if (!this.llmClient) return null`; chama `pedirAoLlm(description, candidatas.map(c => c.nome.value), tipo)`, limpa a resposta com `replace(/[^\w\sÀ-ú]/gi, '')`, regista `Sugestão da IA para "<descrição>": <resposta>` e compara `c.nome.value.toLowerCase() === cleanSuggestion.toLowerCase()`; sem correspondência regista `Sugestão da IA rejeitada (não é uma categoria candidata): <resposta>` e devolve `null`;
  - `pedirAoLlm(description, labels, tipo)` (l. 271-289, protegido, substituído nos testes): `if (!this.llmClient) return undefined`; prompt de sistema com `Categorias disponíveis: [${labels.join(', ')}].` e `Responde APENAS com o nome da categoria exato. Não uses pontuação.`; chama `this.llmClient.completar([...], config.ai.llm.categorizacao)`.
- [`backend/src/services/IACategorizacao/tests/LlmClient.spec.ts`](../../../../backend/src/services/IACategorizacao/tests/LlmClient.spec.ts): constrói `new LlmClient(OPCOES, logger)` com `OPCOES = { baseUrl: 'https://api.groq.com/openai/v1', apiKey: CHAVE, timeoutMs: 50 }`.
- [`backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts`](../../../../backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts):
  - categorias de teste: `SUPERMERCADO` e `RESTAURANTES` (grupo Saída), `SALARIO` (grupo Entrada), `DIVERSOS` (grupo Ambos), `PRESENTES`, `OUTROS` e `SEM_CATEGORIA` (sem grupo), `PAGAMENTO_CARTAO` (grupo Saída, papel `PagamentoCartao`); o repo devolve-as por esta ordem: `[SUPERMERCADO, RESTAURANTES, SALARIO, DIVERSOS, PRESENTES, OUTROS, SEM_CATEGORIA, PAGAMENTO_CARTAO]`;
  - `ServicoTeste` substitui `pedirAoLlm` e chama `this.llm(description, labels)`; guarda os tipos em `tiposPedidos`;
  - `criarServico(comSpace, comLlm = true)` escreve `config.ai.spaceId`, `config.ai.llm.apiKey`, `config.ai.limiarConfianca` e `config.ai.categoriasExcluidas = ['Outros', 'Sem Categoria']`; o Space é simulado com `jest.spyOn(CategorizadorSpaceClient.prototype, 'predict')`;
  - testes que dependem da exclusão: "o tipo filtra as candidatas…", "sem tipo, todas as categorias não excluídas são candidatas", "\"Outros\", \"Sem Categoria\" e as categorias com papel nunca são sugeridas", "a exclusão compara sem maiúsculas nem acentos";
  - "pede ao LLM o modelo e os parâmetros da categorização (F0012)": constrói a classe real e espia `LlmClient.prototype.completar`;
  - `describe('CategorizadorSpaceClient.validar — contrato do Space', ...)`: testes do estático `validar`.
- [`backend/src/loaders/dependencyInjector.ts`](../../../../backend/src/loaders/dependencyInjector.ts): regista `logger`, `dataSource`, depois `repos`, `services` e `controllers`, cada um com `Container.set(m.name, Container.get((await import(m.path)).default))`.
- [`backend/src/loaders/index.ts`](../../../../backend/src/loaders/index.ts): monta `{ name, path }` a partir de `config.repos.*`, `config.services.*` e `config.controllers.*` e passa as listas a `dependencyInjectorLoader` (l. 238-282).
- [`backend/src/config/index.ts`](../../../../backend/src/config/index.ts): secções `repos` (l. 40), `services` (l. 136) e `controllers` (l. 207), com `{ name, path }` e caminhos relativos a `loaders/` (p.ex. `'../services/IACategorizacao/IACategorizacaoService.js'`); `categoriasExcluidas` (l. 129-133) lida de `IA_CATEGORIAS_EXCLUIDAS`.
- [`backend/tsconfig.json`](../../../../backend/tsconfig.json): `experimentalDecorators` e `emitDecoratorMetadata` ligados (typedi).
- [`backend/src/utils/normalizarDescricao.ts`](../../../../backend/src/utils/normalizarDescricao.ts): minúsculas → NFD sem marcas diacríticas → sem dígitos → tudo o que não é `a-z` passa a espaço → espaços colapsados e `trim`. `normalizarDescricao('Outras Despesas (Outros)')` e `normalizarDescricao('Outras Despesas Outros')` dão ambos `"outras despesas outros"`.
- [`backend/src/api/routes/IACategorizacaoRoute.ts:20-25`](../../../../backend/src/api/routes/IACategorizacaoRoute.ts): a descrição OpenAPI de `/sugerir` diz "sem as excluídas (IA_CATEGORIAS_EXCLUIDAS, por omissão "Outros" e "Sem Categoria") nem as que têm papel".
- [`backend/.env.example`](../../../../backend/.env.example): `# Categorias nunca sugeridas (nomes separados por vírgulas, sem diferença de maiúsculas nem acentos)` e `IA_CATEGORIAS_EXCLUIDAS=Outros,Sem Categoria`.
- [`CLAUDE.md`](../../../../CLAUDE.md): árvore de pastas do backend sem `infra/`; regra de DI "registering it in **two places**: `backend/src/config/index.ts` … and `backend/src/loaders/index.ts` (adding it to the `repos`/`services`/`controllers` arrays…)"; linha "Category suggestion" com "All layers only pick among candidate categorias for the tipo, never those named in `IA_CATEGORIAS_EXCLUIDAS` (default `Outros,Sem Categoria`) nor those with a `papel`."
- `IA_CATEGORIAS_EXCLUIDAS` só é lida em `config/index.ts`; nenhum ambiente em produção a tem (o F0009 ainda não foi para o Render). `LlmClient` e `CategorizadorSpaceClient` só são usados pelo `IACategorizacaoService` e pelos testes.
- Não há hooks de commit no repo.

**Inventário:**

- **A. Camada `infra/`:** os dois clientes movidos para `backend/src/infra/`, com interfaces, decoradores de DI e `disponivel`; registo no container (`config`, `dependencyInjector`, `loaders`); injeção no `IACategorizacaoService`; testes movidos e adaptados.
- **B. Configuração:** `IA_CATEGORIAS_EXCLUIDAS` → `IA_CATEGORIAS_ULTIMO_RECURSO`; `backend/.env.example`.
- **C. Candidatas e ordem das respostas:** `calcularCandidatas` deixa de excluir nomes; histórico, Space e LLM adiam as respostas de último recurso; nova ordem final.
- **D. LLM por número:** prompt numerado com a instrução de último recurso; nova função pura `interpretarRespostaLlm`.
- **E. Testes** das partes B a D: `IACategorizacaoService.spec.ts`.
- **F. Documentação:** OpenAPI de `/sugerir`, `CLAUDE.md`.

**Escala:** ~400 linhas revisáveis (infra ~120, a maior parte movida; regra de último recurso e LLM ~90; testes ~190), 2 ficheiros movidos + 2 interfaces novas + 1 ficheiro de teste novo, ~9 ficheiros alterados, 0 dependências novas.

## 2. Resultado pretendido

**Infra.** Os clientes de serviços externos vivem em `backend/src/infra/<serviço>/`, cada um com a sua interface. São registados no container de DI como os repos e os services, e o `IACategorizacaoService` recebe-os por `@Inject`. Cada cliente lê a sua configuração e diz se está disponível (`disponivel`): sem `LLM_API_KEY` ou sem `HF_SPACE_ID`, a camada respetiva é saltada, como hoje. O bot do Telegram (#98) pode injetar o mesmo `LlmClient`.

**Último recurso.** Uma categoria de último recurso (as que o utilizador lista em `IA_CATEGORIAS_ULTIMO_RECURSO` no `.env`, p.ex. "Outros,Sem Categoria,Outras Despesas (Outros)") volta a poder ser sugerida, mas só quando nenhuma camada tem uma resposta melhor. O histórico prefere sempre uma categoria normal: o "Continente" com 48 transações em Supermercado e 24 em Outros dá Supermercado. Se o histórico de uma descrição só tem a de último recurso, a sugestão ainda tenta o modelo e o LLM, e só no fim devolve essa.

**LLM por número.** O LLM vê a lista toda, numerada, com a indicação de usar as de último recurso só se nenhuma outra servir, e responde com o número. A resposta é sempre uma categoria candidata ou nenhuma. Sem nenhuma resposta, o endpoint continua a responder 204.

**Decisões — infra:**

- **Pastas e ficheiros** (`git mv` para manter o histórico):
  - `backend/src/services/IACategorizacao/LlmClient.ts` → `backend/src/infra/llm/LlmClient.ts`;
  - `backend/src/services/IACategorizacao/tests/LlmClient.spec.ts` → `backend/src/infra/llm/tests/LlmClient.spec.ts`;
  - `backend/src/services/IACategorizacao/CategorizadorSpaceClient.ts` → `backend/src/infra/categorizador/CategorizadorSpaceClient.ts`;
  - novos: `backend/src/infra/llm/ILlmClient.ts`, `backend/src/infra/categorizador/ICategorizadorSpaceClient.ts`, `backend/src/infra/categorizador/tests/CategorizadorSpaceClient.spec.ts`.
- **`ILlmClient.ts`** (novo): recebe, movidos de `LlmClient.ts`, os tipos `ILlmMensagem` e `ILlmPedidoOpcoes` (exportações com nome), e
  ```ts
  export default interface ILlmClient {
      /** False when there is no LLM_API_KEY: the caller skips the LLM. */
      readonly disponivel: boolean;
      completar(messages: ILlmMensagem[], pedido: ILlmPedidoOpcoes): Promise<string | null>;
  }
  ```
- **`LlmClient.ts`** (movido): `@Service() export default class LlmClient implements ILlmClient`, com `import { Service, Inject } from 'typedi'` e `import config from '../../config/index.js'`. Construtor `constructor(@Inject('logger') private logger: { error: (...args: unknown[]) => void })`, que guarda `this.opcoes = { baseUrl: config.ai.llm.baseUrl, apiKey: config.ai.llm.apiKey, timeoutMs: config.ai.llm.timeoutMs }`. `ILlmClientOpcoes` fica no `LlmClient.ts`, com `apiKey: string | undefined`. `get disponivel(): boolean` devolve `!!this.opcoes.apiKey`. `completar` começa por `if (!this.disponivel) return null;` (sem `fetch` nem registo); o resto não muda.
- **`ICategorizadorSpaceClient.ts`** (novo): recebe, movido de `CategorizadorSpaceClient.ts`, o tipo `IPrevisaoCategorizador` (exportação com nome), e
  ```ts
  export default interface ICategorizadorSpaceClient {
      /** False when there is no HF_SPACE_ID: the caller skips the model layer. */
      readonly disponivel: boolean;
      predict(descricao: string, candidatas: string[]): Promise<IPrevisaoCategorizador | null>;
  }
  ```
- **`CategorizadorSpaceClient.ts`** (movido): `@Service() export default class CategorizadorSpaceClient implements ICategorizadorSpaceClient`. Construtor `constructor(@Inject('logger') private logger: { error: (...args: unknown[]) => void })`, que guarda `this.opcoes = { spaceId: config.ai.spaceId, hfToken: config.ai.hfToken, timeoutMs: config.ai.spaceTimeoutMs }`. `ICategorizadorSpaceOpcoes` fica no ficheiro, com `spaceId: string | undefined`. `get disponivel(): boolean` devolve `!!this.opcoes.spaceId`. `predict` começa por `if (!this.disponivel) return null;`. Em `chamar`, o `Client.connect(this.opcoes.spaceId, …)` passa a `Client.connect(this.opcoes.spaceId as string, …)` (só é chamado com o Space disponível). O estático `validar` não muda.
- **Registo no container:**
  - `config/index.ts`: nova secção de topo `infra`, logo a seguir a `repos`:
    ```ts
    infra: {
        llmClient: { name: 'LlmClient', path: '../infra/llm/LlmClient.js' },
        categorizadorSpaceClient: { name: 'CategorizadorSpaceClient', path: '../infra/categorizador/CategorizadorSpaceClient.js' }
    },
    ```
  - `loaders/dependencyInjector.ts`: novo parâmetro `infra: { name: string; path: string }[]` no objeto recebido; regista-os **depois dos repos e antes dos services**, com o mesmo ciclo (`Container.set(m.name, Container.get((await import(m.path)).default))`) e o comentário `// 2b. Registar os clientes de serviços externos (infra)`;
  - `loaders/index.ts`: constantes `llmClient` e `categorizadorSpaceClient` (`{ name: config.infra.<x>.name, path: config.infra.<x>.path }`, como as outras) e `infra: [llmClient, categorizadorSpaceClient]` na chamada a `dependencyInjectorLoader`.
- **`IACategorizacaoService`:** o construtor passa a
  ```ts
  constructor(
      @Inject('CategoriaRepo') private categoriaRepo: ICategoriaRepo,
      @Inject('GrupoCategoriaRepo') private grupoCategoriaRepo: IGrupoCategoriaRepo,
      @Inject('TransacaoRepo') private transacaoRepo: ITransacaoRepo,
      @Inject('LlmClient') private llmClient: ILlmClient,
      @Inject('CategorizadorSpaceClient') private spaceClient: ICategorizadorSpaceClient,
      @Inject('logger') private logger: { error: (...args: unknown[]) => void, info: (...args: unknown[]) => void }
  ) {}
  ```
  Saem os campos `llmClient`/`spaceClient` anuláveis, a criação com `new` e os imports das classes (ficam só os `import type` das interfaces, de `../../infra/llm/ILlmClient.js` e `../../infra/categorizador/ICategorizadorSpaceClient.js`). As verificações `this.spaceClient` / `!this.llmClient` passam a `this.spaceClient.disponivel` / `!this.llmClient.disponivel`.
- **`CLAUDE.md`:**
  - na árvore de pastas do backend, a seguir a `repos/<Context>/IRepos/`: `infra/<Service>/                 # Clients of external services (LLM, HF Space): I<Name>Client interface + implementation, registered in DI`;
  - na regra de DI, "adding a new repo/service/controller" passa a "adding a new repo/service/controller/infra client", e "the `repos`/`services`/`controllers` arrays" passa a "the `repos`/`infra`/`services`/`controllers` arrays (infra clients are registered after the repos and before the services)".

**Decisões — último recurso:**

- **Configuração** (`config.ai`, substitui `categoriasExcluidas`):
  ```ts
  // Categorias de último recurso: só sugeridas quando nenhuma camada tem outra resposta, e o LLM é instruído a usá-las
  // só em último caso (comparação sem maiúsculas, acentos nem pontuação). Só vêm do ambiente: sem a variável, nenhuma.
  categoriasUltimoRecurso: (process.env.IA_CATEGORIAS_ULTIMO_RECURSO ?? '')
      .split(',')
      .map(nome => nome.trim())
      .filter(nome => nome.length > 0),
  ```
  **Nenhum nome de categoria fica no código** (decisão do utilizador): sem `IA_CATEGORIAS_ULTIMO_RECURSO`, ou com ela vazia, não há categorias de último recurso e todas as candidatas são tratadas como normais. `IA_CATEGORIAS_EXCLUIDAS` deixa de ser lida. As categorias com `papel` continuam **sempre** fora das candidatas (são atribuídas pelo sistema, pelo papel e não pelo nome).
- **Comparação de nomes:** a função `normalizarNome` sai. Os nomes de `categoriasUltimoRecurso`, os nomes das categorias e a resposta do LLM comparam-se todos com `normalizarDescricao` (`utils/normalizarDescricao.ts`), já usada no histórico. Assim, "Outras Despesas (Outros)", "outras despesas outros" e "OUTRAS DESPESAS - OUTROS" são iguais.
- **Candidatas:** `calcularCandidatas(tipo)` deixa de tirar os nomes configurados; continua a tirar as categorias com `papel` e a filtrar pelo tipo do grupo (regra do F0008). Novo método privado `ehUltimoRecurso(categoria: Categoria): boolean`, verdadeiro quando `normalizarDescricao(categoria.nome.value)` está no conjunto `config.ai.categoriasUltimoRecurso.map(normalizarDescricao)` (calculado em cada chamada a partir do `config`, para os testes poderem mudá-lo).
- **Histórico:** `sugerirPeloHistorico` passa a devolver `{ preferida: Categoria | null; ultimoRecurso: Categoria | null }`. A soma por categoria fica igual; `preferida` é a vencedora (maior `total`, em empate a `ultima` mais recente) **só entre as que não são de último recurso**; `ultimoRecurso` é a vencedora, com a mesma regra, **só entre as de último recurso**. Erros do repo continuam a dar `{ preferida: null, ultimoRecurso: null }` com o `logger.error` atual.
- **Nova ordem em `suggestCategory`** (substitui os passos 3 a 5 e o fim):
  ```
  candidatas = calcularCandidatas(tipo); vazio → ok(null)
  normalizada = normalizarDescricao(description)
  historicoUltimo = null; modeloAbaixo = null; modeloUltimo = null; llmUltimo = null

  1. Histórico (só se normalizada):
       { preferida, ultimoRecurso } = sugerirPeloHistorico(...)
       preferida → devolve (origem 'historico', confianca null)
       historicoUltimo = ultimoRecurso
  2. Space (só se normalizada e spaceClient.disponivel), candidatas = todos os ids das candidatas:
       categoria da previsão encontrada nas candidatas:
         se ehUltimoRecurso(categoria) → modeloUltimo = { categoria, confianca }   (qualquer confiança)
         senão, confianca ≥ limiar → devolve (origem 'modelo', confianca)
         senão → modeloAbaixo = { categoria, confianca }
  3. LLM: categoria = sugerirPeloLlm(description, candidatas, tipo)
       categoria e não é de último recurso → devolve (origem 'llm', confianca null)
       categoria de último recurso → llmUltimo = categoria
  4. modeloAbaixo → devolve (origem 'modelo', confianca)
  5. llmUltimo → devolve (origem 'llm', confianca null)
  6. modeloUltimo → devolve (origem 'modelo', confianca)
  7. historicoUltimo → devolve (origem 'historico', confianca null)
  8. ok(null)
  ```
  Ou seja: uma resposta normal de qualquer camada ganha sempre a uma de último recurso; entre as de último recurso, o LLM (que viu a lista toda e decidiu que nenhuma outra servia) ganha ao modelo, e o modelo ao histórico.
- **Prompt do LLM** (`pedirAoLlm`): nova assinatura `protected async pedirAoLlm(description: string, labels: string[], tipo?: 'Entrada' | 'Saída', ultimoRecurso: string[] = []): Promise<string | undefined>`. `labels` são os nomes das candidatas pela ordem de `candidatas`; `ultimoRecurso` são os nomes das candidatas de último recurso, pela mesma ordem. Mensagem de sistema, montada com um array de linhas e `.join('\n')` (sem a indentação do código):
  ```
  Tu és o motor de IA da app "Poupa-me".
  O teu objetivo é ler a descrição de uma ${movimento} e escolher a melhor categoria da lista.
  Categorias disponíveis:
  1. <labels[0]>
  2. <labels[1]>
  ...
  Usa "<nome1>", "<nome2>" apenas em último caso, se nenhuma das outras categorias for adequada.   ← só se ultimoRecurso não estiver vazio
  Responde APENAS com o número da categoria escolhida, sem mais texto.
  ```
  A mensagem do utilizador fica `A ${movimento} é: "${description}"`. O resto (`config.ai.llm.categorizacao`; `!this.llmClient.disponivel` → `undefined`) fica igual.
- **Interpretar a resposta:** nova função pura exportada de `IACategorizacaoService.ts`:
  ```ts
  export function interpretarRespostaLlm(resposta: string, candidatas: Categoria[]): Categoria | null
  ```
  1. Procura o primeiro inteiro na resposta (`/\d+/`). Se existir e estiver entre 1 e `candidatas.length`, devolve `candidatas[n - 1]`.
  2. Senão, compara `normalizarDescricao(resposta)` com `normalizarDescricao(c.nome.value)` de cada candidata; devolve a primeira igual. Uma resposta normalizada vazia não corresponde a nenhuma.
  3. Senão, `null`.
  Exemplos: `"3"`, `" 3. "`, `"3)"` e `"3. Supermercado"` → a 3.ª candidata; `"Outras Despesas Outros"` → a candidata "Outras Despesas (Outros)"; `"0"` ou `"99"` (com 10 candidatas) sem nome correspondente → `null`; `"Inexistente"` → `null`; `""` → `null`.
- **`sugerirPeloLlm`:** `if (!this.llmClient.disponivel) return null;`; chama `pedirAoLlm(description, candidatas.map(c => c.nome.value), tipo, candidatas.filter(c => this.ehUltimoRecurso(c)).map(c => c.nome.value))`; regista `Sugestão da IA para "<descrição>": <resposta.trim()>` (a limpeza com regex sai); usa `interpretarRespostaLlm(resposta, candidatas)`; sem correspondência regista com `logger.info` `Sugestão da IA rejeitada (não corresponde a nenhuma categoria candidata): <resposta.trim()>` e devolve `null`. Erros continuam a dar `null` com o `logger.error` atual.
- **Comentário da classe** (l. 78-85): a última frase passa a "Every layer only chooses among the same candidatas: active categorias that fit the tipo, without the categorias with a papel, which only the system assigns. The categorias named in IA_CATEGORIAS_ULTIMO_RECURSO are candidatas too, but an answer in one of them is only returned when no layer has another answer." O comentário de `calcularCandidatas` deixa de falar em "non-excluded".
- **`backend/.env.example`:** as duas linhas de `IA_CATEGORIAS_EXCLUIDAS` passam a:
  ```
  # Categorias de último recurso: só sugeridas quando nenhuma camada tem outra resposta (nomes separados por vírgulas, sem diferença de maiúsculas, acentos nem pontuação). Sem valor por omissão no código: vazio = nenhuma
  IA_CATEGORIAS_ULTIMO_RECURSO=Outros,Sem Categoria,Outras Despesas (Outros)
  ```
- **OpenAPI** de `/sugerir` (`IACategorizacaoRoute.ts`): a frase "Só são sugeridas categorias ativas que encaixam no tipo, sem as excluídas (IA_CATEGORIAS_EXCLUIDAS, por omissão "Outros" e "Sem Categoria") nem as que têm papel." passa a "Só são sugeridas categorias ativas que encaixam no tipo e sem papel; as de último recurso (as listadas em IA_CATEGORIAS_ULTIMO_RECURSO) só são sugeridas quando nenhuma camada tem outra resposta."
- **`CLAUDE.md`**, na linha "Category suggestion": a frase "All layers only pick among candidate categorias for the tipo, never those named in `IA_CATEGORIAS_EXCLUIDAS` (default `Outros,Sem Categoria`) nor those with a `papel`." passa a "All layers only pick among candidate categorias for the tipo, never those with a `papel`; the categorias named in `IA_CATEGORIAS_ULTIMO_RECURSO` (read only from the environment, no category names in the code; empty or unset means none; compared with `normalizarDescricao`) are candidatas but only returned when no layer has another answer, and the LLM is told to use them only as a last resort. The LLM gets the candidatas as a numbered list and answers with the number (`interpretarRespostaLlm`; a name is accepted as a fallback)."
- **Os READMEs do F0009, F0011 e F0012 não se alteram** (são specs aprovadas); este registo documenta a mudança.

**Alternativas rejeitadas:**

- **Infra num registo à parte (F0014):** o utilizador preferiu dentro do F0013.
- **Manter o construtor `(opcoes, logger)` e criar os clientes com `new` no service:** o bot não os conseguiria partilhar, e os testes continuariam a espiar protótipos.
- **Pôr os clientes em `core/infra/`:** essa pasta guarda classes base (`BaseController`, `Repo`, `Mapper`), não implementações.
- **Manter a exclusão:** decisão do utilizador; deixa a sugestão vazia quando "Outras Despesas" é a resposta certa.
- **Devolver a de último recurso do histórico logo na camada 1:** o ruído antigo ganharia ao modelo e ao LLM.
- **Preencher "Outras Despesas" quando ninguém sugere nada:** o form ficaria preenchido com uma categoria que ninguém escolheu; continua 204.
- **Saída estruturada (JSON schema com enum dos nomes):** depende do suporte do fornecedor e do modelo; o número com a alternativa por nome funciona com qualquer modelo compatível com a API da OpenAI.
- **Só corrigir a comparação de nomes, sem números:** copiar nomes com parênteses e acentos é mais frágil do que um número.
- **Um valor por omissão no código (`Outros,Sem Categoria`):** decisão do utilizador: os nomes das categorias vêm sempre do ambiente.
- **Manter `IA_CATEGORIAS_EXCLUIDAS` como sinónimo:** nenhum ambiente a usa ainda; o nome antigo diria o contrário do que faz.

## 3. Implementação

Quatro fases, nesta branch. A Fase 0 é um commit próprio e não muda comportamento. As Fases 1 e 2 entram juntas no commit seguinte, porque `config.ai.categoriasExcluidas` deixa de existir e o service é o único a lê-lo.

**Fase 0 — Camada `infra/` (A).**

- Movimentos (`git mv`) e ficheiros novos da secção "Decisões — infra".
- `infra/llm/ILlmClient.ts`, `infra/llm/LlmClient.ts`, `infra/categorizador/ICategorizadorSpaceClient.ts`, `infra/categorizador/CategorizadorSpaceClient.ts` conforme §2.
- `config/index.ts` (secção `infra`), `loaders/dependencyInjector.ts` (parâmetro e ciclo `infra`), `loaders/index.ts` (constantes e lista `infra`).
- `IACategorizacaoService.ts`: construtor, imports e as verificações `disponivel` conforme §2. Nada mais muda nesta fase.
- `infra/llm/tests/LlmClient.spec.ts` (movido): o import passa a `../LlmClient.js` e os tipos a `../ILlmClient.js`; o `beforeEach` guarda o `config.ai.llm` original, escreve `config.ai.llm.baseUrl = 'https://api.groq.com/openai/v1'`, `config.ai.llm.apiKey = CHAVE` e `config.ai.llm.timeoutMs = 50`, e constrói `new LlmClient(logger)`; o `afterEach` repõe o `config.ai.llm`. Os testes existentes não mudam de resto. Novo teste "sem chave, não está disponível e não chama o fetch": com `config.ai.llm.apiKey = undefined`, `disponivel` é `false`, `completar(MENSAGENS, PEDIDO)` devolve `null`, e nem `fetch` nem `logger.error` foram chamados.
- `infra/categorizador/tests/CategorizadorSpaceClient.spec.ts` (novo): o `describe('CategorizadorSpaceClient.validar — contrato do Space', ...)` movido tal como está de `IACategorizacaoService.spec.ts`, com o import ajustado; e um teste novo "sem HF_SPACE_ID, não está disponível e predict devolve null": com `config.ai.spaceId = undefined` (repondo o valor no fim), `new CategorizadorSpaceClient(logger).disponivel` é `false` e `predict('x', [])` devolve `null` sem `logger.error`.
- `services/IACategorizacao/tests/IACategorizacaoService.spec.ts`:
  - sai o `describe` do `validar` (movido) e o `jest.spyOn(CategorizadorSpaceClient.prototype, 'predict')`;
  - `criarServico(comSpace, comLlm = true)` passa a criar `const spaceClient = { disponivel: comSpace, predict: jest.fn<ICategorizadorSpaceClient['predict']>().mockResolvedValue(null) }` e `const llmClient = { disponivel: comLlm, completar: jest.fn<ILlmClient['completar']>().mockResolvedValue(null) }`, passa-os ao construtor (pela ordem de §2) e devolve-os; deixa de escrever `config.ai.spaceId` e `config.ai.llm.apiKey`. A variável `predict` usada nos testes passa a ser `spaceClient.predict`;
  - o teste do F0012 "pede ao LLM o modelo e os parâmetros da categorização" passa a construir a classe real com o `llmClient` simulado (`disponivel: true`, `completar` resolve `'Supermercado'`) em vez de espiar `LlmClient.prototype.completar`; as asserções não mudam.

**Fase 1 — Configuração (B).**

- `backend/src/config/index.ts` (alterado): `categoriasUltimoRecurso` e o comentário de §2, no lugar de `categoriasExcluidas`.
- `backend/.env.example` (alterado): as linhas de §2.

**Fase 2 — Service e testes (C, D, E).**

- `backend/src/services/IACategorizacao/IACategorizacaoService.ts` (alterado): sai `normalizarNome`; entram `interpretarRespostaLlm` (exportada) e `ehUltimoRecurso` (privada); `calcularCandidatas`, `sugerirPeloHistorico`, `suggestCategory`, `sugerirPeloLlm` e `pedirAoLlm` conforme §2; os comentários de §2.
- `backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts` (alterado):
  - `ServicoTeste`: o override de `pedirAoLlm` passa a ter a assinatura nova, continua a chamar `this.llm(description, labels)` e guarda o 4.º argumento num novo campo `public ultimosPedidos: string[][] = []`;
  - `criarServico`: troca `config.ai.categoriasExcluidas = [...]` por `config.ai.categoriasUltimoRecurso = ['Outros', 'Sem Categoria']`;
  - "o tipo filtra as candidatas…": as candidatas de Entrada passam a ser `[SALARIO, DIVERSOS, PRESENTES, OUTROS, SEM_CATEGORIA]` (ids no `predict`, nomes no `llm`);
  - "sem tipo, todas as categorias não excluídas são candidatas" passa a "sem tipo, todas as categorias sem papel são candidatas", com os nomes `['Supermercado', 'Restaurantes', 'Salário', 'Diversos', 'Presentes', 'Outros', 'Sem Categoria']`;
  - qualquer outra asserção sobre a lista de candidatas ou de nomes passa a incluir `OUTROS` e `SEM_CATEGORIA` onde o tipo as deixa (não têm grupo);
  - o teste "\"Outros\", \"Sem Categoria\" e as categorias com papel nunca são sugeridas" é substituído por "as categorias com papel nunca são candidatas": com `Saída` e Space, as candidatas do `predict` e os nomes do `llm` não têm `PAGAMENTO_CARTAO`;
  - o teste "a exclusão compara sem maiúsculas nem acentos" é substituído por "o último recurso compara sem maiúsculas, acentos nem pontuação": `config.ai.categoriasUltimoRecurso = ['SALARIO']`, Entrada, sem Space, `historico = [linha('Ordenado', SALARIO, 5)]`, `llm` resolve `undefined`; o resultado é Salário com origem `historico`, e `ultimosPedidos[0]` é `['Salário']`;
  - novos (sem Space salvo indicação, tipo `Saída`):
    - "o histórico prefere a categoria normal mesmo com menos registos": `historico = [linha('Continente', OUTROS, 50), linha('Continente', SUPERMERCADO, 3)]` → Supermercado, origem `historico`, `llm` não chamado;
    - "histórico só de último recurso não responde logo: o LLM com outra categoria ganha": `historico = [linha('Continente', OUTROS, 50)]`, `llm` resolve `'Supermercado'` → Supermercado, origem `llm`;
    - "sem outra resposta, devolve a de último recurso do histórico": `historico = [linha('Continente', OUTROS, 5)]`, `llm` resolve `undefined` → Outros, origem `historico`;
    - "a resposta de último recurso do LLM ganha à do histórico": `historico = [linha('Continente', SEM_CATEGORIA, 5)]`, `llm` resolve `'Outros'` → Outros, origem `llm`;
    - "o modelo abaixo do limiar ganha a uma resposta de último recurso do LLM": com Space, `predict` resolve `{ categoriaId: SUPERMERCADO.id.toString(), confianca: 0.4 }`, `llm` resolve `'Outros'` → Supermercado, origem `modelo`, confiança 0.4;
    - "uma previsão de último recurso do modelo fica para o fim": com Space, `predict` resolve `{ categoriaId: OUTROS.id.toString(), confianca: 0.9 }`, `llm` resolve `'Supermercado'` → Supermercado, origem `llm`;
    - "o LLM recebe as categorias de último recurso": `llm` resolve `'Supermercado'`; `ultimosPedidos[0]` é `['Outros', 'Sem Categoria']`;
    - "o LLM pode responder com o número": `llm` resolve `'2'` → a 2.ª candidata de Saída, `RESTAURANTES`, origem `llm`;
    - "o prompt numera as categorias e pede o número" (classe real, com o `llmClient` simulado: `disponivel: true`, `completar` resolve `'1'`; sem Space, histórico vazio, Saída): a mensagem de sistema enviada a `completar` contém `'1. Supermercado'`, `'2. Restaurantes'`, `'Usa "Outros", "Sem Categoria" apenas em último caso'` e `'Responde APENAS com o número'`; o resultado é Supermercado com origem `llm`;
  - novo `describe('interpretarRespostaLlm', ...)` com as candidatas `[SUPERMERCADO, RESTAURANTES, categoria('CAT00000000009', 'Outras Despesas (Outros)')]`: `'2'` → RESTAURANTES; `' 2. '` → RESTAURANTES; `'2)'` → RESTAURANTES; `'2. Supermercado'` → RESTAURANTES (o número ganha); `'Outras Despesas Outros'` → a de "Outras Despesas (Outros)"; `'outras despesas (OUTROS)'` → a mesma; `'supermercado'` → SUPERMERCADO; `'0'` → `null`; `'99'` → `null`; `'Inexistente'` → `null`; `''` → `null`.

**Fase 3 — Documentação (F).**

- `backend/src/api/routes/IACategorizacaoRoute.ts` (alterado): a frase do OpenAPI de §2.
- `CLAUDE.md` (alterado): a árvore e a regra de DI de "Decisões — infra", e a frase da linha "Category suggestion" de "Decisões — último recurso".

## 4. Verificação

**Comandos (baseline a registar antes da Fase 0):**

- `backend/`: `npm run build` (passa), `npm run lint` (já falha antes desta change, com 58 problemas: 51 erros e 7 avisos em 18 ficheiros; o número não pode subir), `npm test` (143 testes em 18 suites).

Passa quando o build e os testes passam depois de cada fase (os testes alterados e os novos de §3; a Fase 0 sozinha tem de manter todos os testes a passar, porque não muda comportamento) e o lint fica nos mesmos 58 problemas.

**Como testar:**

1. No `backend/.env` local: `LLM_API_KEY` com a chave do Groq, `HF_SPACE_ID` vazio, `IA_CATEGORIAS_ULTIMO_RECURSO=Outros,Sem Categoria,Outras Despesas (Outros)` e sem `IA_CATEGORIAS_EXCLUIDAS`. Reiniciar o backend (`docker compose restart poupame_backend`). Esperado: o backend arranca sem erros de DI (o log chega a `✌️ Entities, Controllers, Repositories, Services, etc. loaded`).
2. Num form de Saída, a descrição "gelado beira mar" (sem histórico). Esperado: uma categoria preenchida que existe no select, e no log `Sugestão da IA para "gelado beira mar": <número>`, sem "rejeitada". A categoria em si é critério do modelo; se não for a que o utilizador quer, ele escolhe outra e o histórico passa a sugerir essa.
3. Uma descrição sem sentido nenhum (p.ex. "xpto 123 abc"). Esperado: o LLM pode responder com "Outras Despesas (Outros)"; o form fica com essa categoria e a origem gravada é `llm`.
4. Uma descrição que no histórico local só tem "Outras Despesas (Outros)" (na BD local, "teste dia 16"). Esperado: o LLM é chamado (aparece no log) e, se responder outra categoria, é essa a sugerida; se o LLM estiver desligado (sem `LLM_API_KEY`), a sugestão é "Outras Despesas (Outros)" com origem `historico`.
5. Testes automáticos que esta change acrescenta, move e altera: §3.

Os passos 1 a 4 precisam do backend a correr com a chave do Groq; se não puderem ser corridos, vão para RESULT §4.

## 5. Riscos

- **O typedi não conseguir construir os clientes** (ordem de registo, decoradores) → o backend não arranca. Validação: passo 1; os clientes são registados depois dos repos e antes dos services, e só dependem de `'logger'`, registado primeiro.
- **Os clientes lerem o `config` no construtor** → nos testes, o `config` tem de ser escrito antes de `new`. Validação: os testes do `LlmClient` e do `CategorizadorSpaceClient` escrevem e repõem o `config` à volta de cada caso.
- **O modelo responder com texto à volta do número** ("A categoria é 3") → o primeiro inteiro é usado, por isso continua certo. Validação: testes de `interpretarRespostaLlm`; passo 2.
- **O modelo responder um número fora da lista** → fora de 1..n dá `null`; dentro de 1..n é sempre uma candidata, nunca uma categoria inexistente. Validação: testes `'0'` e `'99'`.
- **O LLM abusar das de último recurso** → a sugestão fica "Outras Despesas" mais vezes. Mitigação: a instrução no prompt; a resposta normal do modelo abaixo do limiar ganha-lhe. Validação: passo 2; as métricas do F0011 mostram o acerto por origem.
- **O ruído antigo voltar pelo histórico** → não volta: o histórico só devolve a de último recurso quando nenhuma camada tem outra resposta. Validação: os testes do histórico de §3.
- **Um `.env` com `IA_CATEGORIAS_EXCLUIDAS` e sem `IA_CATEGORIAS_ULTIMO_RECURSO`** → a antiga é ignorada em silêncio e não há categorias de último recurso: "Outros" passa a ser uma candidata normal. Mitigação: o "Como testar" manda trocá-la e §7 lembra o Render.
- **Sem nomes no código, um ambiente sem a variável sugere "Outros" como uma categoria normal.** Aceite: decisão do utilizador; a variável está no `.env.example` com os nomes de exemplo.

## 6. Ordem dos commits

Esta change vai para a branch `feature/categorizacao-modelo-proprio`, a seguir aos commits do F0012. Não cria branches nem worktrees. Escreve o `RESULT.md` e adiciona a linha do F0013 ao índice de features.

| # | Unidade | Ficheiros | Inventário |
| :--- | :--- | :--- | :--- |
| 1 | Clientes externos em `infra/`, com interfaces e DI | `infra/llm/{ILlmClient,LlmClient}.ts`, `infra/llm/tests/LlmClient.spec.ts`, `infra/categorizador/{ICategorizadorSpaceClient,CategorizadorSpaceClient}.ts`, `infra/categorizador/tests/CategorizadorSpaceClient.spec.ts`, `config/index.ts` (secção `infra`), `loaders/dependencyInjector.ts`, `loaders/index.ts`, `IACategorizacaoService.ts`, `IACategorizacaoService.spec.ts` | A |
| 2 | Categorias de último recurso e LLM por número | `backend/src/config/index.ts`, `backend/.env.example`, `IACategorizacaoService.ts`, `IACategorizacaoService.spec.ts` | B, C, D, E |
| 3 | Registo e documentação | `IACategorizacaoRoute.ts`, `CLAUDE.md`, `docs/changes/features/F0013-categorias-ultimo-recurso-llm-numero/{README,RESULT}.md`, `docs/changes/features/README.md` | F |

## 7. Fora de âmbito / passagem

- **Bot do Telegram (#98):** injeta o `LlmClient` com `@Inject('LlmClient')` e acrescenta os seus usos (`config.ai.llm.<uso>` e `LLM_<USO>_*`); a voz (Whisper) e as fotos (visão) serão novos clientes em `infra/`.
- **F0010 (modelo próprio):** as categorias de `IA_CATEGORIAS_ULTIMO_RECURSO` (o nome novo de `IA_CATEGORIAS_EXCLUIDAS`, referida no §7 do F0009) continuam **excluídas do treino**, para o modelo não aprender o ruído das transações antigas.
- **`.env` local e Render:** trocar `IA_CATEGORIAS_EXCLUIDAS` por `IA_CATEGORIAS_ULTIMO_RECURSO` e acrescentar "Outras Despesas (Outros)" (ou o nome real em produção); deixar `HF_SPACE_ID` vazio até ao F0010. O utilizador.
- **A categoria que o LLM escolhe** (p.ex. Refeição ou Lazer para um gelado): critério do modelo; o histórico aprende a escolha do utilizador.
- **Erro 503 do Space no log** enquanto `HF_SPACE_ID` estiver definido sem app no Space: resolve-se pela configuração, não por código.
- **Saída estruturada (JSON schema) no `LlmClient`:** se um dia o número não chegar.
- **`docs/wiki/`:** atualizado pelo fluxo da knowledge base (`compile-wiki`), não por esta change.
