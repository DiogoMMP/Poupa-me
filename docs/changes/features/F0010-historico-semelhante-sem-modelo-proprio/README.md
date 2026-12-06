# F0010 — Sai o modelo próprio (Space), entra o histórico de descrições parecidas

| | |
| :--- | :--- |
| **Tipo** | Feature — [issue #53](https://github.com/DiogoMMP/Poupa-me/issues/53); substitui o F0010 que o [F0009](../F0009-categorizacao-modelo-proprio/README.md) planeou (modelo Python num Hugging Face Space) e retira a camada 2 do F0009 |
| **Branch** | `feature/categorizacao-modelo-proprio` (base: `develop`), a mesma do F0009, F0011, F0012 e F0013; um só PR no fim, com todas |
| **Estado** | Aprovado |
| **Âmbito** | (1) Sai o modelo próprio: o `CategorizadorSpaceClient`, a dependência `@gradio/client`, as variáveis `HF_TOKEN`, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS` e `IA_LIMIAR_CONFIANCA`, a origem `modelo` e o campo `confianca` da resposta da sugestão, e a pasta local `categorizador/`. (2) O histórico do utilizador passa a responder também com descrições **parecidas** (não só iguais), numa camada nova entre o histórico exato e o LLM, gravada com a origem nova `semelhante`. |
| **Verificação** | `backend`: `npm run build`, `npm run lint`, `npm test`. `frontend`: `npm run build`, `npm test`. Passos manuais em §4 |

## 1. Situação

O F0009 desenhou a sugestão de categoria em 3 camadas: o histórico do utilizador (descrição normalizada igual), um modelo próprio num Hugging Face Space (camada 2, desligada até ao F0010) e o LLM. O F0010 ia ser o modelo Python (TF‑IDF + regressão logística, treinado a partir da BD), escrito pelo utilizador para aprender. Em 2026-12-06 o utilizador decidiu que já não o vai escrever, e que o modelo não compensa:

- o histórico e o LLM (Groq, `openai/gpt-oss-20b`, F0012) já cobrem quase todos os casos, e os limites do plano gratuito do Groq chegam para o número de utilizadores da app;
- o modelo exigia um serviço Python, um contentor local, um workflow de deploy, a `DATABASE_URL` de produção guardada no Hugging Face, um utilizador só de leitura no Aiven e um keep-alive do Space (o Space gratuito adormece e o primeiro pedido passa o timeout de 8 s);
- os dados de treino são poucos e com muito ruído (cerca de 39% em "Outros").

O ganho que o modelo trazia e o histórico não tem é reconhecer **variações** da mesma descrição: hoje, "Continente Matosinhos" e "Continente Bom Dia" são descrições diferentes para o histórico, porque só se compara a descrição normalizada inteira. Esta change remove o modelo e dá esse ganho ao histórico, com uma comparação por palavras em TypeScript, sem serviço novo.

A branch ainda não foi para `develop`, por isso a camada 2 sai sem nunca ter ido para produção: não há transações com `origem_sugestao = 'modelo'` (confirmado na BD local: as 202 transações têm a coluna a `NULL`; a BD de produção nunca recebeu esta branch).

**Evidência** (estado da branch depois do commit `fcc2619`, F0013):

- [`backend/src/services/IACategorizacao/IACategorizacaoService.ts`](../../../../backend/src/services/IACategorizacao/IACategorizacaoService.ts): `suggestCategory` (linhas 114–190) com a camada 2 (linhas 146–159, `this.spaceClient.predict`, `config.ai.limiarConfianca`) e os recursos `modeloAbaixo`/`modeloUltimo` (linhas 133–134, 171–179); `sugerirPeloHistorico` (linhas 242–276) carrega todo o histórico do utilizador (`findHistoricoDescricoes`) e filtra em memória por descrição normalizada igual; o construtor injeta `@Inject('CategorizadorSpaceClient') private spaceClient: ICategorizadorSpaceClient` (linha 106).
- [`backend/src/infra/categorizador/`](../../../../backend/src/infra/categorizador/): `CategorizadorSpaceClient.ts`, `ICategorizadorSpaceClient.ts` e `tests/CategorizadorSpaceClient.spec.ts`.
- [`backend/src/config/index.ts`](../../../../backend/src/config/index.ts): `infra.categorizadorSpaceClient` (linha 112); `ai.hfToken` (linha 117, comentário "só para o Space"); `ai.spaceId`, `ai.spaceTimeoutMs`, `ai.limiarConfianca` (linhas 130–133).
- [`backend/src/loaders/index.ts`](../../../../backend/src/loaders/index.ts): `const categorizadorSpaceClient` (linhas 243–246) e `infra: [llmClient, categorizadorSpaceClient]` (linha 282).
- [`backend/.env.example`](../../../../backend/.env.example): `HF_TOKEN` (linhas 25–26), `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS`, `IA_LIMIAR_CONFIANCA` (linhas 42–47).
- [`backend/package.json`](../../../../backend/package.json): `"@gradio/client": "^2.8.0"` (linha 54), só usado pelo `CategorizadorSpaceClient`.
- [`backend/src/domain/Transacao/ValueObjects/OrigemSugestao.ts`](../../../../backend/src/domain/Transacao/ValueObjects/OrigemSugestao.ts): `OrigemSugestaoType = "historico" | "modelo" | "llm"` e `ORIGENS_SUGESTAO` (linhas 9 e 14). A coluna `origem_sugestao` é `varchar(20)` sem `CHECK` (migration `1796000000000-SugestaoCategoriaTransacao.ts`): trocar um valor não precisa de migration.
- [`backend/src/dto/ISugestaoCategoriaDTO.ts`](../../../../backend/src/dto/ISugestaoCategoriaDTO.ts): `confianca: number | null` ("só na origem 'modelo'"); comentários com `'historico' | 'modelo' | 'llm'` em [`backend/src/dto/ITransacaoDTO.ts`](../../../../backend/src/dto/ITransacaoDTO.ts) (linhas 36 e 50).
- [`backend/src/api/routes/IACategorizacaoRoute.ts`](../../../../backend/src/api/routes/IACategorizacaoRoute.ts): OpenAPI com o modelo no `description` (linhas 20–25), `enum: [historico, modelo, llm]` (linhas 69 e 136), a propriedade `confianca` e o exemplo (linhas 71–74, 84) e o exemplo das métricas com `origem: "modelo"` (linha 155).
- [`backend/src/services/IACategorizacao/IIACategorizacaoService.ts`](../../../../backend/src/services/IACategorizacao/IIACategorizacaoService.ts): comentário "then the categorizador Space" (linha 7).
- [`backend/src/utils/normalizarDescricao.ts`](../../../../backend/src/utils/normalizarDescricao.ts) (linhas 6–7) e [`backend/tests/normalizarDescricao.spec.ts`](../../../../backend/tests/normalizarDescricao.spec.ts) (linhas 6–7): comentários a dizer que o Space Python (F0010) usa o mesmo ficheiro de exemplos.
- [`backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts`](../../../../backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts): `criarServico(comSpace, comLlm)` passa um `spaceClient` falso; testes do modelo nas linhas 147–199, 213–223 (`predict` com as candidatas), 234–242, 267–277, 323–343; `obterMetricas` cria o serviço com um `spaceClient` (linha 510); `agregarMetricas` espera `['historico', 'modelo', 'llm']` (linha 457) e usa `linhaMetrica('modelo', …)` (linhas 477 e 483).
- Frontend: [`frontend/src/app/features/ia-categorizacao/dto/ia-categorizacao.dto.ts`](../../../../frontend/src/app/features/ia-categorizacao/dto/ia-categorizacao.dto.ts) (`OrigemSugestao`, `confianca`, comentários); [`frontend/src/app/features/estatisticas/components/estatisticas.component.ts`](../../../../frontend/src/app/features/estatisticas/components/estatisticas.component.ts) (`rotuloOrigem`, linhas 157–161, `modelo: 'Modelo próprio'`); [`frontend/src/app/features/transacoes/dto/transacoes.dto.ts`](../../../../frontend/src/app/features/transacoes/dto/transacoes.dto.ts) (comentários das linhas 56 e 68). O form de criação das transações usa o tipo `OrigemSugestao` e não refere `modelo` nem `confianca`.
- [`docs/domain_model.puml`](../../../domain_model.puml) (linha 52) e `docs/domain_model.svg`: "historico | modelo | llm".
- [`CLAUDE.md`](../../../../CLAUDE.md): a linha **Category suggestion** descreve as 3 camadas com o Space; a linha `infra/<Service>/` diz "(LLM, HF Space)"; a linha da cobertura diz "18 spec suites" (são 19 antes desta change).
- Pasta `categorizador/` na raiz, fora do git (não seguida): `README.md`, `app.py`, `requirements.txt`, `requirements-dev.txt`, `Dockerfile.dev`, `.dockerignore`, `categorizador/__init__.py`, `tests/__init__.py` e um `.venv/`. O `.gitignore` e o `docker-compose.yml` já foram repostos pelo utilizador e não referem o categorizador.

**Inventário:**

- **A.** Remoção da camada do modelo no backend: cliente, interface, testes do cliente, registo no DI, config, variáveis e dependência `@gradio/client`.
- **B.** Origem `modelo` → `semelhante` e remoção do campo `confianca`: domínio, DTO, OpenAPI, frontend (DTO e rótulo das métricas).
- **C.** Semelhança de descrições: função pura nova `calcularSemelhancas` em `backend/src/utils/semelhancaDescricao.ts`, com testes.
- **D.** Camada nova no `IACategorizacaoService`: o histórico responde com descrições parecidas (origem `semelhante`), com o limiar `IA_LIMIAR_SEMELHANCA`; testes do serviço reescritos.
- **E.** Documentação: `CLAUDE.md`, `backend/.env.example`, comentários que referem o Space, `docs/domain_model.puml`/`.svg`.
- **F.** Apagar a pasta local `categorizador/`.
- **G.** Registo: este README, `RESULT.md` e a linha F0010 no índice.

**Escala:** cerca de 280 linhas escritas à mão (sem contar as removidas e o lockfile): ~70 da função de semelhança, ~60 no serviço, ~110 de testes, ~40 de documentação e config. Removem-se cerca de 260 linhas (o cliente, os seus testes e os testes do modelo).

## 2. Resultado pretendido

A sugestão de categoria (`GET /ia-categorizacao/sugerir?description=&tipo=`) passa a ter estas camadas, parando na primeira resposta aceite, todas só entre as mesmas candidatas de hoje (categorias ativas que encaixam no tipo, sem papel):

1. **Histórico exato** (origem `historico`), como hoje: as transações do próprio utilizador com a mesma descrição normalizada; ganha a categoria mais usada, e num empate a usada mais recentemente.
2. **Histórico parecido** (origem `semelhante`), nova: as transações do próprio utilizador com descrições normalizadas **diferentes** mas parecidas. Cada descrição passada recebe uma pontuação de semelhança entre 0 e 1 (§3, fase 3). As que ficam com pelo menos `IA_LIMIAR_SEMELHANCA` (0.6 por omissão) votam na sua categoria com `semelhança × número de transações`; ganha a categoria com mais votos, e num empate a usada mais recentemente.
3. **LLM** (origem `llm`), como hoje.

As categorias de último recurso (`IA_CATEGORIAS_ULTIMO_RECURSO`, F0013) continuam só a ser devolvidas quando nenhuma camada tem outra resposta. Cada camada de histórico calcula separadamente a vencedora normal e a vencedora de último recurso, como hoje a camada exata. Se nenhuma camada tiver uma resposta normal, a ordem dos recursos é: último recurso do LLM → último recurso do histórico parecido → último recurso do histórico exato → sem sugestão (204).

A resposta da sugestão passa a ser `{ categoria, origem }`, com `origem` em `historico | semelhante | llm`. A transação grava `origem_sugestao = 'semelhante'` quando a sugestão veio da camada 2. O cartão das Estatísticas mostra as 3 origens: "Histórico", "Descrição parecida" e "LLM".

O modelo próprio desaparece do código, da configuração e da documentação. O ficheiro `backend/tests/fixtures/exemplos_normalizacao.json` fica, porque o teste do `normalizarDescricao` o usa.

### Decisões

- **Número F0010:** a change ocupa o número que o F0009 reservou para o modelo, que nunca teve pasta (decisão do utilizador). Os registos aprovados do F0009, F0011, F0012 e F0013 não são editados: onde dizem "F0010 = modelo Python", este README é a correção.
- **Origem nova `semelhante`** em vez de reutilizar `historico` (decisão do utilizador): as métricas separam o acerto do histórico exato do das descrições parecidas, para se poder afinar o limiar. Substitui `modelo` na mesma posição: `ORIGENS_SUGESTAO = ["historico", "semelhante", "llm"]`.
- **Só o histórico do próprio utilizador** (decisão do utilizador), como a camada exata: as escolhas de um utilizador não influenciam os outros.
- **Semelhança = cobertura ponderada da descrição escrita.** Fica a parte da descrição escrita que reaparece numa descrição passada, pesando cada palavra pela sua raridade (IDF) no histórico do utilizador. A pontuação é `Σ idf(palavras em comum) / Σ idf(palavras da descrição escrita)`, e entram só as palavras que existem em algum lugar do histórico. Assim, "Continente Matosinhos" fica com semelhança 1 com "Continente Bom Dia": "matosinhos" nunca apareceu, por isso não informa, e "continente" está nas duas. Já "Compra Continente" contra "Compra Fnac" dá pouco, porque "compra" é comum e pesa pouco.
- **Palavras demasiado frequentes são ignoradas:** quando o utilizador tem pelo menos 20 descrições distintas nas candidatas, as palavras que aparecem em mais de 10% delas (p.ex. "compra", "pagamento", "mb", "way") não contam. Sem isto, "Compra Leroy" ("leroy" nunca visto) teria semelhança 1 com todas as "Compra …" e a sugestão seria a categoria mais comum das compras.
- **Palavras com 1 letra não contam** (restos da normalização, como o "s" de "Ana's").
- **Limiar 0.6 por omissão, configurável** por `IA_LIMIAR_SEMELHANCA`. Um valor vazio, não numérico, ≤ 0 ou > 1 usa 0.6, em vez de aceitar tudo (o F0012 registou que uma variável numérica vazia dava 0).
- **`confianca` sai da resposta da sugestão:** só a camada do modelo a preenchia; com o modelo removido seria sempre `null`. O frontend não a lê.
- **Sem migration:** `origem_sugestao` é `varchar(20)` sem `CHECK`, e não há linhas com `modelo` (ver §1). A migration `1796000000000` mantém o comentário antigo, porque uma migration já aplicada não se edita.
- **Sem dependências novas.** Sai `@gradio/client` (com `npm uninstall`, que atualiza o `package-lock.json`).

### Alternativas rejeitadas

- **Manter o modelo próprio:** custo de serviço, deploy, segredos e keep-alive desproporcionado para o ganho; o utilizador já não o vai escrever (§1).
- **Deixar a camada 2 desligada no código** (sem `HF_SPACE_ID`): código morto, uma dependência e 4 variáveis que nunca se usam, e documentação a descrever uma camada que não existe.
- **`pg_trgm` no Postgres:** precisaria de uma migration com `CREATE EXTENSION` (permissões no Aiven) e de uma query nova; o histórico do utilizador já está todo em memória em `sugerirPeloHistorico`, por isso a comparação em TypeScript não custa nenhuma query.
- **Semelhança do cosseno (TF‑IDF):** penaliza as palavras a mais da descrição passada. "Continente Matosinhos" contra "Continente Bom Dia" dá cerca de 0.5, e a mesma loja com sufixos diferentes falhava o limiar.
- **Mesma primeira palavra:** as descrições dos bancos começam muitas vezes por palavras genéricas ("Compra", "Pagamento", "MB WAY"), que dariam falsos positivos.
- **Histórico de todos os utilizadores:** rejeitado pelo utilizador (ver Decisões).

## 3. Implementação

Um só PR (§6). As fases vão pela ordem de execução; cada uma compila e passa os testes sozinha.

### Fase 1 — Remover a camada do modelo (A, B, F)

**Ficheiros apagados:**

- `backend/src/infra/categorizador/CategorizadorSpaceClient.ts`
- `backend/src/infra/categorizador/ICategorizadorSpaceClient.ts`
- `backend/src/infra/categorizador/tests/CategorizadorSpaceClient.spec.ts` (e a pasta `backend/src/infra/categorizador/`, que fica vazia)
- a pasta `categorizador/` da raiz do repo, inteira (não está no git; inclui o `.venv/`). Apagar com `rm -rf categorizador` a partir da raiz do repo, depois de confirmar com `git status --short categorizador` que aparece só como `?? categorizador/` (não seguida).

**Dependência:** em `backend/`, `npm uninstall @gradio/client` (atualiza `package.json` e `package-lock.json`). Confirmar com `grep -rn "@gradio" backend/src` que não fica nenhuma referência.

**`backend/src/config/index.ts`** (alterado):

- em `infra`, remover a entrada `categorizadorSpaceClient`; fica `infra: { llmClient: { name: 'LlmClient', path: '../infra/llm/LlmClient.js' } }`;
- em `ai`, remover `hfToken` e o seu comentário, e `spaceId`, `spaceTimeoutMs`, `limiarConfianca` e o comentário "Categorizador Space (camada 2 …)";
- em `ai`, acrescentar, antes de `categoriasUltimoRecurso`:

  ```ts
  // Histórico parecido (camada 2 da sugestão, F0010): semelhança mínima (0 a 1, exclusivo de 0) para uma descrição passada votar na sua categoria.
  limiarSemelhanca: limiarOpcional(process.env.IA_LIMIAR_SEMELHANCA, 0.6),
  ```

- no mesmo ficheiro, junto das funções `textoOpcional` e `booleanoOpcional` que já existem (seguir o mesmo estilo de comentário e de declaração), acrescentar:

  ```ts
  /** A threshold in (0, 1] from the environment; empty, not a number or out of range falls back to the default. */
  function limiarOpcional(valor: string | undefined, omissao: number): number {
      if (valor === undefined || valor.trim() === '') return omissao;
      const numero = Number(valor);
      return Number.isFinite(numero) && numero > 0 && numero <= 1 ? numero : omissao;
  }
  ```

**`backend/src/loaders/index.ts`** (alterado): remover o bloco `const categorizadorSpaceClient = { … }` (linhas 243–246) e deixar `infra: [llmClient]`.

**`backend/.env.example`** (alterado), na secção "Categorização automática (IA)":

- remover as linhas `# Token Hugging Face: só para o Space …` e `HF_TOKEN=`;
- remover `# Space do modelo próprio …`, `HF_SPACE_ID=`, `# Tempo máximo de espera pelo Space, em ms`, `IA_SPACE_TIMEOUT_MS=8000`, `# Confiança mínima (0 a 1) para aceitar a sugestão do modelo`, `IA_LIMIAR_CONFIANCA=0.6`;
- no mesmo sítio (antes de `IA_CATEGORIAS_ULTIMO_RECURSO`), acrescentar:

  ```dotenv
  # Semelhança mínima (0 a 1) para o histórico sugerir a categoria de uma descrição parecida (não igual). Mais alto = menos sugestões, mais certas
  IA_LIMIAR_SEMELHANCA=0.6
  ```

**`backend/src/domain/Transacao/ValueObjects/OrigemSugestao.ts`** (alterado):

- `export type OrigemSugestaoType = "historico" | "semelhante" | "llm";`
- `export const ORIGENS_SUGESTAO: readonly OrigemSugestaoType[] = ["historico", "semelhante", "llm"];`
- comentário do tipo: `"historico" (the user's past transações with the same normalized descricao), "semelhante" (the user's past transações with a similar descricao) or "llm" (the LLM).`

**`backend/src/dto/ISugestaoCategoriaDTO.ts`** (alterado): remover a propriedade `confianca` e o seu comentário; fica `{ categoria: ICategoriaDTO; origem: OrigemSugestaoType; }`.

**`backend/src/dto/ITransacaoDTO.ts`** (alterado): nos dois comentários (linhas 36 e 50), `'historico' | 'modelo' | 'llm'` → `'historico' | 'semelhante' | 'llm'`.

**`backend/src/services/IACategorizacao/IACategorizacaoService.ts`** (alterado nesta fase só para compilar sem o modelo; a camada nova é a fase 4):

- remover o import de `ICategorizadorSpaceClient` e o parâmetro `@Inject('CategorizadorSpaceClient') private spaceClient: ICategorizadorSpaceClient` do construtor (o construtor fica com `categoriaRepo`, `grupoCategoriaRepo`, `transacaoRepo`, `llmClient`, `logger`, por esta ordem);
- em `suggestCategory`, remover o passo 4 (camada 2) e as variáveis `modeloAbaixo` e `modeloUltimo` com os seus recursos;
- tirar `confianca: null` de todos os `Result.ok({ … })`.

**`backend/src/services/IACategorizacao/tests/IACategorizacaoService.spec.ts`** (alterado nesta fase para acompanhar):

- remover o import de `ICategorizadorSpaceClient`, a variável `predict`, o `spaceClient` de `criarServico` e dos `new AICategorizationService(…)`/`new ServicoTeste(…)` (incluindo o `criar` de `obterMetricas`, linha 510); `criarServico(comLlm = true)` passa a ter só esse parâmetro, e as chamadas `criarServico(true)`/`criarServico(false)` passam a `criarServico()`, e `criarServico(false, false)` a `criarServico(false)`;
- remover os testes "sem histórico, o modelo acima do limiar responde", "o modelo abaixo do limiar passa ao LLM", "se o LLM falhar, devolve o modelo abaixo do limiar", "sem Space configurado, salta para o LLM", "o modelo abaixo do limiar ganha a uma resposta de último recurso do LLM", "uma previsão de último recurso do modelo fica para o fim";
- nos testes que ficam: tirar as asserções sobre `predict` (linhas 131, 220, 240, 276), e `confianca: null`/`confianca: …` dos `expect.objectContaining`; "uma descrição sem letras salta o histórico e o modelo" passa a "uma descrição sem letras salta o histórico";
- no teste "sem LLM_API_KEY …", o nome passa a "sem LLM_API_KEY, o LLM não é chamado e, sem histórico, não há sugestão (F0011)";
- em `agregarMetricas`: `['historico', 'modelo', 'llm']` → `['historico', 'semelhante', 'llm']` e `linhaMetrica('modelo', …)`/`{ origem: 'modelo', … }` → `'semelhante'`.

**Frontend** (alterado):

- `frontend/src/app/features/ia-categorizacao/dto/ia-categorizacao.dto.ts`: `export type OrigemSugestao = 'historico' | 'semelhante' | 'llm';` com o comentário `Camada que sugeriu a categoria: histórico do utilizador (descrição igual ou parecida) ou LLM.`; remover `confianca` e o seu comentário de `SugestaoCategoriaDTO`; no comentário de `porOrigem`, `pela ordem historico, semelhante, llm`.
- `frontend/src/app/features/estatisticas/components/estatisticas.component.ts`: `rotuloOrigem` passa a `{ historico: 'Histórico', semelhante: 'Descrição parecida', llm: 'LLM' }`.
- `frontend/src/app/features/transacoes/dto/transacoes.dto.ts`: os dois comentários `// 'historico' | 'modelo' | 'llm'` → `// 'historico' | 'semelhante' | 'llm'`.

### Fase 2 — OpenAPI e comentários (B, E)

**`backend/src/api/routes/IACategorizacaoRoute.ts`** (alterado):

- `description` de `/ia-categorizacao/sugerir` passa a: `Sugere uma categoria em camadas, parando na primeira resposta aceite: o histórico do utilizador autenticado com a mesma descrição normalizada, depois com descrições parecidas (semelhança acima de IA_LIMIAR_SEMELHANCA) e, por fim, o LLM. Só são sugeridas categorias ativas que encaixam no tipo e sem papel; as de último recurso (as listadas em IA_CATEGORIAS_ULTIMO_RECURSO) só são sugeridas quando nenhuma camada tem outra resposta. Requer autenticação.`
- `origem`: `enum: [historico, semelhante, llm]`, `description: Camada que sugeriu a categoria`;
- remover a propriedade `confianca` do schema e `confianca: null` do exemplo;
- no exemplo das métricas, `- { origem: "modelo", sugestoes: 0, aceites: 0, taxaAcerto: null }` → `- { origem: "semelhante", sugestoes: 0, aceites: 0, taxaAcerto: null }`, e `enum: [historico, modelo, llm]` de `porOrigem` → `enum: [historico, semelhante, llm]`.

**Comentários:**

- `backend/src/services/IACategorizacao/IIACategorizacaoService.ts` linha 7: `Suggests a categoria for a descricao, trying the user's history (same, then similar descricao), then the LLM.`
- `backend/src/utils/normalizarDescricao.ts` linhas 6–7: substituir por `The examples in backend/tests/fixtures/exemplos_normalizacao.json pin these rules (backend/tests/normalizarDescricao.spec.ts).`
- `backend/tests/normalizarDescricao.spec.ts` linhas 6–7: substituir o comentário por `/** The examples live in a JSON file, so they can be read and extended without touching the test. */`

### Fase 3 — Função de semelhança (C)

**Ficheiro novo `backend/src/utils/semelhancaDescricao.ts`.** Seguir o estilo de [`normalizarDescricao.ts`](../../../../backend/src/utils/normalizarDescricao.ts) (função exportada, JSDoc em inglês, sem dependências).

```ts
/** With at least this many documentos, the words found in more than FRACAO_MAXIMA_FREQUENTE of them are ignored. */
export const MINIMO_DOCUMENTOS_FILTRO_FREQUENTES = 20;
export const FRACAO_MAXIMA_FREQUENTE = 0.1;

/** Distinct words of a normalized descricao, without the 1-letter ones. */
export function palavrasDaDescricao(normalizada: string): string[];

/**
 * How much of `consulta` each documento covers (F0010): Σ idf(words in both) / Σ idf(words of consulta), in [0, 1].
 * Both sides are already normalized (normalizarDescricao). ...
 */
export function calcularSemelhancas(consulta: string, documentos: string[]): number[];
```

Comportamento de `palavrasDaDescricao(normalizada)`: `normalizada.split(' ')`, ficar com as palavras com `length >= 2`, sem repetidas, pela ordem da primeira ocorrência (`[...new Set(...)]`). `''` → `[]`.

Comportamento de `calcularSemelhancas(consulta, documentos)`, passo a passo:

1. `N = documentos.length`; se `N === 0`, devolve `[]`.
2. `palavrasPorDocumento = documentos.map(palavrasDaDescricao)`.
3. `df(p)` = número de documentos cujas palavras contêm `p` (um `Map<string, number>`).
4. `frequentes` = se `N >= MINIMO_DOCUMENTOS_FILTRO_FREQUENTES`, as palavras com `df(p) / N > FRACAO_MAXIMA_FREQUENTE`; senão, nenhuma.
5. `idf(p) = Math.log((N + 1) / (df(p) + 1)) + 1`.
6. `palavrasConsulta = palavrasDaDescricao(consulta)` filtradas para `df(p) > 0` e `p` fora de `frequentes`.
7. Se `palavrasConsulta` ficar vazia, devolve `documentos.map(() => 0)`.
8. `total = Σ idf(p)` sobre `palavrasConsulta`.
9. Para cada documento `i`: `Σ idf(p)` sobre as `p` de `palavrasConsulta` que estão em `palavrasPorDocumento[i]`, a dividir por `total`. O array devolvido tem o mesmo comprimento e a mesma ordem de `documentos`.

O JSDoc de `calcularSemelhancas` explica, numa frase cada, as regras 4, 6 e 7 (palavras frequentes ignoradas; palavras nunca vistas não contam; sem palavras conhecidas, tudo 0).

**Ficheiro novo `backend/tests/semelhancaDescricao.spec.ts`** (Jest, mesmo estilo e imports de `backend/tests/normalizarDescricao.spec.ts`; `describe('calcularSemelhancas')` e `describe('palavrasDaDescricao')`):

| Teste | Entrada | Esperado |
| :--- | :--- | :--- |
| palavras sem 1 letra e sem repetidas | `palavrasDaDescricao('a pingo doce pingo s')` | `['pingo', 'doce']` |
| descrição vazia | `palavrasDaDescricao('')` | `[]` |
| sem documentos | `calcularSemelhancas('continente', [])` | `[]` |
| palavras nunca vistas não contam | `calcularSemelhancas('continente matosinhos', ['continente bom dia', 'pingo doce', 'continente'])` | `[1, 0, 1]` (com `toBeCloseTo`) |
| palavra comum pesa menos | `calcularSemelhancas('compra continente', ['compra fnac', 'compra zara', 'compra worten', 'continente bom dia'])` | o 4.º valor > o 1.º; o 1.º < 0.5; a soma do 1.º com o 4.º é 1 (`toBeCloseTo`) |
| sem palavras conhecidas, tudo 0 | `calcularSemelhancas('leroy merlin', ['pingo doce', 'galp'])` | `[0, 0]` |
| palavras frequentes ignoradas | consulta `'compra zz'`; documentos = 20 descrições `'compra ' + letra + letra` com as letras `a` a `t` (`'compra aa'`, `'compra bb'`, …, `'compra tt'`) | 20 zeros ("compra" está em 20/20 > 10%; "zz" nunca visto) |
| abaixo de 20 documentos não há filtro | consulta `'compra zz'`; os primeiros 19 desses documentos | 19 uns |

### Fase 4 — Camada do histórico parecido no serviço (D)

**`backend/src/services/IACategorizacao/IACategorizacaoService.ts`** (alterado).

Novo import: `import { calcularSemelhancas } from '../../utils/semelhancaDescricao.js';`

Novos tipos, no ficheiro (não exportados):

```ts
/** Winners of one history layer: among the normal categorias and among the categorias de último recurso. */
interface IVencedoras {
    preferida: Categoria | null;
    ultimoRecurso: Categoria | null;
}
```

`sugerirPeloHistorico` passa a ter esta assinatura e a devolver as duas camadas de uma vez (o histórico continua a ser carregado uma só vez por pedido):

```ts
private async sugerirPeloHistorico(normalizada: string, userId: string, candidatas: Categoria[]): Promise<{ exato: IVencedoras; semelhante: IVencedoras }>
```

Comportamento:

1. `candidataPorId` como hoje; `historico = await this.transacaoRepo.findHistoricoDescricoes(userId)`.
2. `linhas` = as linhas do histórico cuja `categoriaDomainId` é candidata, cada uma com `normalizadaLinha = normalizarDescricao(linha.descricao)`; descartar as que ficam com `normalizadaLinha === ''`.
3. **Exato:** acumular, por categoria, `pontuacao += linha.total` e `ultima = max(ultima, linha.ultima.getTime())` das linhas com `normalizadaLinha === normalizada` (é a lógica de hoje, com `total` renomeado para `pontuacao`).
4. **Parecido:** `documentos` = as `normalizadaLinha` distintas de todas as `linhas` (incluindo a igual à consulta, para o IDF contar com ela); `semelhancas = calcularSemelhancas(normalizada, documentos)`, guardadas num `Map<string, number>` por documento. Para cada linha com `normalizadaLinha !== normalizada` e `semelhanca >= config.ai.limiarSemelhanca`: `pontuacao += semelhanca * linha.total`, `ultima = max(…)`, por categoria.
5. A escolha da vencedora sai para um método privado partilhado pelas duas camadas:

   ```ts
   private escolherVencedoras(acumulado: Map<string, { pontuacao: number; ultima: number }>, candidataPorId: Map<string, Categoria>): IVencedoras
   ```

   Faz o que o ciclo de hoje faz (linhas 257–271): separa normal e último recurso com `ehUltimoRecurso`; ganha a maior `pontuacao`, e num empate a maior `ultima`.
6. Devolve `{ exato: escolherVencedoras(exato…), semelhante: escolherVencedoras(semelhante…) }`.
7. Um erro (do repo ou de outro passo) faz `this.logger.error('AICategorizationService: histórico indisponível: %o', e)` e devolve as duas camadas vazias (`{ preferida: null, ultimoRecurso: null }` cada), como hoje.

`suggestCategory` passa a fazer, depois das candidatas e da `normalizada`:

1. Se `normalizada` não for vazia: `const { exato, semelhante } = await this.sugerirPeloHistorico(normalizada, userId, candidatas);`
   - `exato.preferida` → `Result.ok({ categoria: CategoriaMap.toDTO(exato.preferida), origem: 'historico' })`;
   - senão `semelhante.preferida` → `Result.ok({ categoria: …, origem: 'semelhante' })`;
   - guardar `historicoUltimo = exato.ultimoRecurso` e `semelhanteUltimo = semelhante.ultimoRecurso`.
2. LLM como hoje: uma resposta normal → `origem: 'llm'`; uma de último recurso → guardada em `llmUltimo`.
3. Recursos, por esta ordem: `llmUltimo` (`'llm'`) → `semelhanteUltimo` (`'semelhante'`) → `historicoUltimo` (`'historico'`) → `Result.ok(null)`.

Comentários a atualizar no mesmo ficheiro: o JSDoc da classe (linhas 90–98) passa a listar `1. the user's own history (same normalized descricao); 2. the user's own history with a similar descricao (calcularSemelhancas, at least IA_LIMIAR_SEMELHANCA); 3. the LLM, …`; o JSDoc de `sugerirPeloHistorico` descreve as duas camadas; o de `sugerirPeloLlm` deixa de falar no modelo ("the caller may still fall back to a low-confidence model answer" sai).

**Testes novos** em `IACategorizacaoService.spec.ts`, no `describe` das camadas (em `criarServico`, acrescentar `config.ai.limiarSemelhanca = 0.6;` ao lado de `config.ai.categoriasUltimoRecurso = …`):

| Teste | Histórico (`linha(descricao, categoria, total, ultima)`) | Pedido / LLM | Esperado |
| :--- | :--- | :--- | :--- |
| sem descrição igual, uma parecida responde (origem semelhante) | `('Continente Bom Dia', SUPERMERCADO, 3)`, `('Pingo Doce', RESTAURANTES, 2)` | `'Continente Matosinhos'`, `'Saída'` | origem `semelhante`, `SUPERMERCADO`; `service.llm` não chamado |
| a descrição igual ganha à parecida | `('Continente', RESTAURANTES, 1)`, `('Continente Bom Dia', SUPERMERCADO, 10)` | `'Continente'`, `'Saída'` | origem `historico`, `RESTAURANTES` |
| nas parecidas ganha a categoria com mais votos | `('Continente Bom Dia', SUPERMERCADO, 5)`, `('Continente Gaia', RESTAURANTES, 1)` | `'Continente Matosinhos'`, `'Saída'` | origem `semelhante`, `SUPERMERCADO` |
| abaixo do limiar passa ao LLM | `('Compra Fnac', PRESENTES, 3)`, `('Continente Bom Dia', SUPERMERCADO, 1)` | `'Compra Continente'`, `'Saída'`; LLM `'Restaurantes'` | origem `llm`, `RESTAURANTES` (as duas semelhanças são 0.5) |
| o limiar vem da config | o mesmo do teste anterior, com `config.ai.limiarSemelhanca = 0.4` depois de `criarServico()` | `'Compra Continente'`, `'Saída'` | origem `semelhante`, `PRESENTES` (votos 3 × 0.5 contra 1 × 0.5); `service.llm` não chamado |
| a parecida de último recurso não ganha ao LLM | `('Continente Bom Dia', OUTROS, 5)` | `'Continente Matosinhos'`, `'Saída'`; LLM `'Supermercado'` | origem `llm`, `SUPERMERCADO` |
| sem outra resposta, devolve a parecida de último recurso antes da igual de último recurso | `('Continente', SEM_CATEGORIA, 5)`, `('Continente Bom Dia', OUTROS, 5)` | `'Continente'`, `'Saída'`; LLM `undefined` | origem `semelhante`, `OUTROS` |
| a parecida normal ganha à igual de último recurso | `('Continente', OUTROS, 50)`, `('Continente Bom Dia', SUPERMERCADO, 1)` | `'Continente'`, `'Saída'` | origem `semelhante`, `SUPERMERCADO`; `service.llm` não chamado |

Os testes de hoje que usam o histórico continuam a passar sem mudanças além das da fase 1: nenhum tem descrições parecidas a votar contra o resultado esperado (verificar ao correr).

### Fase 5 — Documentação e registo (E, G)

**`CLAUDE.md`** (alterado):

- a linha `infra/<Service>/` passa de "Clients of external services (LLM, HF Space)" a "Clients of external services (LLM)";
- a linha **Category suggestion** é reescrita com o mesmo nível de detalhe: 3 camadas — o histórico do utilizador com a mesma descrição normalizada (`utils/normalizarDescricao.ts`, origem `historico`) → o histórico do utilizador com descrições parecidas (`utils/semelhancaDescricao.ts`, `calcularSemelhancas`: cobertura ponderada por IDF da descrição escrita, palavras em mais de 10% das descrições ignoradas a partir de 20 descrições, votos `semelhança × transações` a partir de `IA_LIMIAR_SEMELHANCA`, por omissão 0.6, origem `semelhante`) → o LLM (o texto atual sobre `LlmClient` e as variáveis `LLM_*` fica igual); saem as frases sobre o Space, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS`, `IA_LIMIAR_CONFIANCA` e `HF_TOKEN`; "for training/metrics" passa a "for metrics"; a frase final sobre o ficheiro de exemplos partilhado com o categorizador Python sai;
- "18 spec suites" passa a "19 spec suites" (sai `CategorizadorSpaceClient.spec.ts`, entra `semelhancaDescricao.spec.ts`; antes desta change já eram 19).

**`docs/domain_model.puml`** (linha 52) e **`docs/domain_model.svg`**: `historico | modelo | llm` → `historico | semelhante | llm` (no `.svg`, substituir o mesmo texto; não é preciso voltar a gerar o diagrama).

**Registo:** `RESULT.md` nesta pasta e, no índice `docs/changes/features/README.md`, a linha F0010 entre a F0009 e a F0011, com as mesmas colunas.

## 4. Verificação

**Comandos** (os do projeto, `package.json` de cada pasta):

- `backend/`: `npm run build` (tem de compilar sem erros), `npm run lint` (base antes desta change: 58 problemas, todos anteriores; não pode subir), `npm test` (base: 165 testes em 19 suites, todos a passar; depois: 19 suites, todos a passar, com 6 testes do modelo removidos, ~8 da semelhança e 8 do serviço novos).
- `frontend/`: `npm run build` (tem de compilar) e `npm test` (correr antes de mexer para registar a base, e depois; não pode aparecer nenhuma falha nova).
- `grep -rn -i "spaceClient\|CategorizadorSpace\|HF_SPACE\|IA_SPACE\|IA_LIMIAR_CONFIANCA\|limiarConfianca\|gradio\|hfToken\|'modelo'\|confianca" backend/src backend/tests backend/.env.example frontend/src CLAUDE.md` só devolve o comentário `'historico' | 'modelo' | 'llm'` da migration `backend/src/persistence/migrations/1796000000000-SugestaoCategoriaTransacao.ts` (fica, ver Decisões).
- `ls categorizador` falha (a pasta deixou de existir).

**Como testar (PR único)**, com o backend e o frontend locais (`docker compose up` ou `npm run dev` + `npm start`) e um utilizador com algumas transações:

1. Criar uma saída com a descrição "Continente Bom Dia" e a categoria Supermercado (ou outra normal).
2. Num form de saída novo, escrever "Continente Matosinhos": o form propõe Supermercado. Gravar.
3. Na BD: `select descricao, origem_sugestao from transacao order by created_at desc limit 2;` → a de "Continente Matosinhos" tem `origem_sugestao = 'semelhante'`.
4. Escrever "Continente Bom Dia" outra vez: a proposta continua a vir do histórico exato (`origem_sugestao = 'historico'` ao gravar).
5. Escrever uma descrição sem nenhuma palavra no histórico (p.ex. "Leroy Merlin"): a proposta vem do LLM (com `LLM_API_KEY`) ou não há proposta (sem chave).
6. Estatísticas → cartão "Sugestão automática de categorias": a tabela mostra "Histórico", "Descrição parecida" e "LLM".
7. `GET /api-docs`: a resposta de `/ia-categorizacao/sugerir` já não tem `confianca`, e o `enum` da origem é `historico, semelhante, llm`.
8. Arrancar o backend com o `.env` antigo (ainda com `HF_SPACE_ID` definido): arranca sem erros e sem nenhum log do Space.

## 5. Riscos

- **Falsos positivos das descrições parecidas** (p.ex. "MB WAY Ana" a herdar a categoria de "MB WAY João"). Validação: as palavras frequentes são ignoradas a partir de 20 descrições (teste "palavras frequentes ignoradas"); a origem `semelhante` fica separada nas métricas, para o acerto ser medido e o `IA_LIMIAR_SEMELHANCA` subido se for baixo.
- **Histórico pequeno sem filtro de palavras frequentes** (menos de 20 descrições): uma palavra genérica pode bastar. Validação: o teste "abaixo de 20 documentos não há filtro" fixa o comportamento; com poucos dados o impacto é pequeno, e cada escolha do utilizador corrige a seguinte pelo histórico exato.
- **Clientes que leiam `confianca` ou a origem `modelo`.** Validação: só o frontend do repo consome a API e não lê `confianca` (§1); a busca de §4 confirma que nada ficou a referir os dois.
- **`.env` local ou do Render ainda com as variáveis antigas** (`HF_TOKEN`, `HF_SPACE_ID`, …). Ficam simplesmente sem uso; passo manual 8.
- **O `package-lock.json` mudar mais do que o `@gradio/client`** ao correr `npm uninstall`. Validação: rever o diff do lockfile; só podem sair o `@gradio/client` e as dependências que só ele usava.
- **Desempenho:** a semelhança corre sobre todo o histórico do utilizador em cada pedido, como a camada exata já carrega. Para centenas ou poucos milhares de descrições é desprezável; validação: o teste manual 2 não fica percetivelmente mais lento.

## 6. Entrega — PRs

Um só PR com as 4 features da branch (decisão do utilizador: F0009, F0011, F0012, F0013 e esta), aberto no fim com `create-pr` para `develop`.

| PR | Funcionalidade | Branch | Base | Fases | Inventário | Linhas revisáveis (estimativa) | Depende de | Vaga |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Sai o modelo próprio; o histórico sugere por descrições parecidas | `feature/categorizacao-modelo-proprio` | `develop` | 1–5 | A–G | ~280 escritas, ~260 removidas (+ `package-lock.json`) | — | 1 |

Ordem dos commits (o `commit-push` propõe as mensagens):

1. `refactor(ia-categorizacao)`: remove a camada do modelo próprio (fase 1, sem o frontend) e `@gradio/client`.
2. `feat(ia-categorizacao)`: origem `semelhante` no frontend e no OpenAPI (fases 1 frontend e 2).
3. `feat(ia-categorizacao)`: semelhança de descrições e camada do histórico parecido (fases 3 e 4).
4. `docs`: `CLAUDE.md`, `.env.example`, modelo de domínio (fase 5).
5. `docs(changes)`: regista o F0010.

## 7. Fora de âmbito / passagem

- **Apagar o Space `DiogoMMP/poupa-me-categorizador`** no Hugging Face: o utilizador.
- **Secret `HF_TOKEN` e variable `HF_SPACE_ID` do GitHub:** o utilizador indicou que já tratou do lado do GitHub.
- **Variáveis do Render:** apagar `HF_TOKEN`, `HF_SPACE_ID`, `IA_SPACE_TIMEOUT_MS` e `IA_LIMIAR_CONFIANCA` (e as antigas `LLM_MODEL`, `HF_MODEL`, `IA_CATEGORIAS_EXCLUIDAS`, se ainda lá estiverem); opcionalmente definir `IA_LIMIAR_SEMELHANCA`. O mesmo no `backend/.env` local. O utilizador.
- **Revogar o token fine-grained `PoupaMe-Backend`** do Hugging Face, se mais nada o usar: o utilizador.
- **Comentário na issue #53** a explicar que o modelo próprio foi descartado e porquê, e o que o substitui: depois da implementação, pelo agente principal (pedido do utilizador).
- **Utilizador só de leitura no Aiven e keep-alive do Space** (passagens do F0009): deixam de ser precisos.
- **Comentário da migration `1796000000000`** ainda com `'modelo'`: fica, porque uma migration aplicada não se edita.
