# B0020 — Resultado do PR 2: Backend em TypeORM 1.x

| | |
| :--- | :--- |
| **Tipo** | Bugfix (continua o B0019, issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | 2 de 6 — branch `fix/vulnerabilidades-majors-node-26-2-typeorm` (base: `develop` @ `ffc1cae`, já com o PR 1 #141, o PR 1b #142 e os PRs do Dependabot #131/#130/#100/#139) |
| **Estado** | Parcialmente implementado: fases 2.1–2.5 feitas e a fase 2.6 feita com um utilizador `User`; a parte da fase 2.6 com um `Admin` (e a criação de categoria, que só o Admin pode fazer) fica por verificar (§4) |
| **Build** | Node `v26.14.0`. `npm run build` (`tsc`): passa; `npx tsc --noEmit`: exit 0. Linha de base em Node 26, antes de mudar nada: passa |
| **Lint** | `npm run lint`: 58 problemas, 51 erros, 7 avisos — igual à linha de base (e ao RESULT-PR1) |
| **Testes** | `npm test -- --runInBand`: 22 suites, 215 testes a passar (linha de base: 213). Os 2 testes novos cobrem a guarda do `categoriaId` (§3); o plano não previa testes novos (as specs usam repos *mock*; a verificação é a fase 2.6) |
| **Audit** | `npm audit`: 20 moderadas (linha de base: 21 moderadas; a baixa do `esbuild` já tinha saído com o #131); `--audit-level=high` exit 0. Os 20 que restam são `glob`/`minimatch` do `swagger-jsdoc`, do Jest (via `test-exclude`) e do `nodemon` (`nodemon@3.1.14` → `minimatch@10.2.6`), que são do PR 4 |
| **Commits** | `8d2ef0c` build(deps) — `package.json`/lockfile; `027a8a5` refactor — os 20 `select`/`relations` nos repos; `d93e441` docs(changes) — este RESULT; e o commit de correções depois da revisão (guarda do `categoriaId`, testes, README/wiki e este RESULT) |

## 1. O que foi fechado

- **B.** Backend em TypeORM 1.1.4:
  - [`backend/package.json`](../../../../backend/package.json) e o lockfile (fase 2.1): `npm install typeorm@^1.1.4` → `"typeorm": "^1.1.4"`, instalado `1.1.4`. `npm ls glob` já não tem a cadeia `typeorm`: o `typeorm@1.1.4` traz `tinyglobby@0.2.17`, e o `glob@10.5.0` que fica vem só de `ts-jest` → `babel-plugin-istanbul` → `test-exclude@7.0.2` (dev). No lockfile saem, entre outros, `app-root-path`, `sha.js`, `buffer`, `to-buffer` e as cópias de `dotenv`/`uuid` dentro do `typeorm`; entram cópias de `yargs`/`cliui`/`string-width`/`wrap-ansi` dentro do `typeorm` e `get-east-asian-width`. `npm ci` limpo passa.
  - Fase 2.2: codemod `@typeorm/codemod@1.0.5 v1 src/` — em `--dry` e depois a sério, a mesma saída (resumo abaixo). Mexeu só nos 9 ficheiros esperados, só nas 20 chamadas da fase 2.3, sem *imports* novos e sem nenhum `TODO`.
  - Fase 2.3: as 20 chamadas com `select`/`relations` em objeto, nos 9 repos e nas linhas que o plano indica (verificadas antes de editar; nenhuma mudou desde `e7aaf8c`): 7 × `select: { domainId: true }` (`BancoRepo.ts:32`, `CartaoCreditoRepo.ts:45`, `CategoriaRepo.ts:50`, `ContaRepo.ts:46`, `DespesaRecorrenteRepo.ts:33`, `GrupoCategoriaRepo.ts:33`, `UserRepo.ts:51`); `CartaoCreditoRepo.ts:142, 170, 252, 306, 392` → `relations: { contaPagamento: true }`; `DespesaRecorrenteRepo.ts:121, 220, 269` → `{ categoria: true, contaOrigem: true, contaDestino: true, contaPoupanca: true }`; `TransacaoPagarCartaoRepo.ts:138` → `{ categoria: true, cartaoCredito: true }`; `TransacaoRepo.ts:155, 306, 396, 413` → `{ categoria: true, conta: true, contaDestino: true, contaPoupanca: true, cartaoCredito: true }`. Depois disto, `grep -rnE "(select|relations): \[" backend/src` dá 0. O resto de cada chamada não muda (20 linhas alteradas, 20 removidas).
  - Fase 2.4: `src/loaders/typeorm.ts` sem `invalidWhereValuesBehavior` (fica o `throw` por omissão). Nenhuma outra alteração de `where`; nem o build, nem os testes, nem a fase 2.6 mostraram um `where` de *find options* com `undefined`/`null`.

Saída do codemod em `--dry` (sem os códigos de cor e sem as linhas `Sending 16 files to free worker...`):

```
✔ Changed 9 out of 226 files (28.9s)
  Running in dry mode, no files will be written!
  Results: 0 errors, 0 unmodified, 217 skipped, 9 ok
✔ No package.json changes needed (0.0s)
Statistics:
  Files processed:   226
  Files transformed: 9
  Files skipped:     217
  Parse errors:      0
Transforms applied:
  find-options-string-select                    7 files
  find-options-string-relations                 4 files
Dependency changes:
  Warnings:
    dotenv detected — TypeORM no longer auto-loads .env files. Make sure your database configuration is defined explicitly using DataSource.
```

O aviso do `dotenv` não se aplica: o `DataSource` (`src/loaders/typeorm.ts`) recebe o `url` explicitamente de `config.postgresURL`, lido pelo próprio `src/config/index.ts` com `dotenv`; não há variáveis `TYPEORM_*`.

## 2. Pontos a decidir

- **O `register` público aceita `role` no corpo e cria um `Admin`.** Defeito pré-existente encontrado de passagem, não corrigido (fora do âmbito; aberta a issue [#143](https://github.com/DiogoMMP/Poupa-me/issues/143) a 2026-12-08): `AuthService.registerUser` faz `UserRole.create(registrationDTO.role || 'User')` e `POST /api/auth/register` não tem `isAuth`/`authorize` (`src/services/Auth/AuthService.ts:40`, `src/api/routes/AuthRoute.ts:117`); o `IUserRegistrationDTO` documenta o `role` como opcional. Consequência: até alguém decidir, qualquer pessoa que chegue à API (incluindo a de produção no Render) pode criar uma conta `Admin` com um só pedido e ver e alterar os dados de todos os utilizadores. Não foi usado para criar o Admin de teste (§4). Segue na issue #143.
- **Admin não verificado contra Postgres.** Consequência: o caminho do Admin (`getEffectiveUserId` → `undefined`, todos os dados) e a criação de categoria/grupo (`CategoriaRepo.ts:50`, `GrupoCategoriaRepo.ts:33`, só Admin) chegam ao merge sem terem corrido em TypeORM 1.x; se algum rebentar, só se vê no primeiro uso por um Admin (em produção, depois do deploy do Render). O risco é baixo pelo §1 do plano (o âmbito por utilizador só passa por `QueryBuilder`, que o 1.x não muda), mas não está provado.

## 3. Desvios ao plano aprovado

- **Formatação das 20 chamadas: forma em linha do plano, não a do codemod.** O codemod pôs cada objeto em várias linhas (por exemplo `select: {\n domainId: true\n}` dentro de uma chamada que estava toda numa linha), o que não bate com o estilo do resto dos repos nem com a forma literal da fase 2.3. O diff do codemod foi guardado, os ficheiros repostos e as mesmas 20 substituições feitas em linha (`select: { domainId: true }`, `relations: { contaPagamento: true }`, etc.). O resultado é semanticamente igual ao do codemod (mesmas chaves, mesmas chamadas, mesmos ficheiros); só muda a quebra de linhas.
- **Fase 2.6 passo 1 com uma verificação extra do esquema.** O `DataSource` tem `logging: false`, por isso um `DROP` do `synchronize` nunca apareceria no log. Antes de arrancar o backend em 1.x, foi corrido dentro de um contentor descartável do backend (`docker compose run --rm --no-deps`) um script que cria um `DataSource` com as mesmas 8 entidades, `synchronize: false`, e chama `driver.createSchemaBuilder().log()` contra a base local deixada pelo TypeORM 0.3: **0 queries pendentes** (nenhum índice/constraint a apagar ou recriar). O script ficou fora do repo; a cópia temporária dentro de `backend/` foi apagada no fim do comando.
- **Fase 2.6 passo 3 com uma verificação extra.** Além do comando `tinyglobby` do plano, um `DataSource` com o mesmo `migrations: [path.join(..., '../persistence/migrations/*.js')]` de produção (sem `synchronize` nem `migrationsRun`) carrega as 4 migrações pelo TypeORM 1.x.
- **Base mais recente que a do plano:** `develop` @ `ffc1cae` em vez de `e7aaf8c`. `src/` não mudou entre os dois; as 20 linhas da fase 2.3 foram confirmadas uma a uma antes de editar.
- **Guarda do `categoriaId` nos serviços de transação (fora do plano).** A auditoria do plano dizia que nenhum `where` de *find options* recebia `undefined`; a revisão do PR encontrou 8 que podem receber: `categoriaRepo.findActiveById(inputDTO.categoriaId)` em `TransacaoService` (`createEntrada`, `createSaida`, `createCredito`, `createReembolso`) e em `TransacaoDespesasRecorrentesService` (`createDespesaMensal`, `createDespesaSemanal`, `createDespesaAnual`, `createPoupanca`), sem validar o corpo do pedido. Em TypeORM 0.3 um pedido sem `categoriaId` gravava a transação com a primeira categoria da tabela, sem erro (bug de dados pré-existente); em 1.x o `where` com `undefined` lança e o pedido dava 400 com uma mensagem genérica. Decisão do utilizador: antes de cada chamada, `if (!inputDTO.categoriaId) return Result.fail<ITransacaoDTO>('categoriaId is required')`, como o `createCartao` faz com o `contaPagamentoId` → 400 `{ "error": "categoriaId is required" }`. O frontend envia sempre a categoria, por isso só muda para chamadas diretas à API. 2 testes novos em `TransacaoService.spec.ts` (`createEntrada`/`createSaida` sem `categoriaId` falham com essa mensagem e não chamam o repo).
- **README e wiki atualizados para TypeORM 1.x (fora do plano).** `README.md` (tabela do backend) e `docs/wiki/Estrutura.md` (tech stack) diziam TypeORM 0.3 e nenhum PR do plano os mudava.
- **Fase 2.6 só com `User` e pela API.** O plano pedia o percurso também com um `Admin` e pelo frontend/Swagger; ficou feito com um `User` novo e por HTTP direto à API (§4).
- **Migrações em Windows (nota).** Com `NODE_ENV=production`, o glob das migrações (`path.join(...)` com `\`) pode não encontrar os ficheiros em Windows, porque o `tinyglobby` espera `/`. O Render e o Docker correm em Linux, onde foi verificado (§5 passo 5); só fica registado.
- **Lockfile:** as entradas novas e removidas listadas no §1 vêm do próprio `npm install typeorm@^1.1.4`; nenhuma foi acrescentada à mão.
- **`npm audit` da linha de base:** 21 moderadas (o plano diz 1 baixa e 21 moderadas): a baixa do `esbuild` fechou com o #131 antes deste PR.

## 4. Por verificar

- **Fase 2.6 passo 2 com um `Admin`** (listar os dados de todos, criar categoria e grupo de categoria). Não há conta Admin de teste criável por um fluxo legítimo: o seed (`src/loaders/seed.ts`) não cria utilizadores, mudar o papel pela API exige já ser Admin, e o `register` com `role: "Admin"` é o defeito do §2, não um fluxo legítimo. As credenciais do `.env` não foram lidas nem usadas. Para correr: com uma conta Admin existente, fazer login (`POST /api/auth/login`), `GET /api/banco`, `GET /api/conta`, `GET /api/transacao/all-conta?bancoId=…`, `GET /api/estatisticas?bancoId=…` (devem incluir dados de vários utilizadores) e `POST /api/categoria` `{ "nome": "…", "icon": "…" }` → 201.
- **Percurso pelo frontend/Swagger no browser:** a fase 2.6 foi feita por HTTP direto à API (`http://localhost:3000/api`), não clicando no frontend nem no Swagger UI.
- **Passo manual 3 do §4.3 do plano** (depois do merge): no próximo deploy do Render, confirmar no log que as migrações correm (ou que não há pendentes) e testar login + uma transação em produção. Só é possível depois do merge e do deploy.

## 5. Como correr a verificação

Com Node 26 (`node -v` → `v26.14.0`), em `backend/`:

- `npm ci && npm run build && npm run lint && npm test -- --runInBand && npm audit --audit-level=high` — o lockfile novo instala limpo; build passa; lint 51 erros/7 avisos (linha de base); 22 suites/215 testes; audit exit 0 (20 moderadas, todas `glob`/`minimatch` do PR 4).
- `npm ls glob typeorm tinyglobby` — `typeorm@1.1.4` → `tinyglobby@0.2.17`; nenhum `glob` debaixo do `typeorm`.
- `grep -rnE "(select|relations): \[" src` — 0 resultados.

*How to test* do PR 2, o que foi visto (Docker, a partir da raiz do repo):

1. `docker compose build poupame_backend` (imagem `node:26-alpine` com o lockfile novo) e `docker compose up -d poupame_db`.
2. Antes de arrancar o backend: `createSchemaBuilder().log()` em TypeORM 1.1.4 contra o esquema deixado pelo 0.3 → `pending up queries: 0` (§3).
3. `docker compose up -d -V --no-deps poupame_backend` (o `-V` é preciso: o volume anónimo de `node_modules` antigo tinha o TypeORM 0.3). Log: `tsc-watch` com 0 erros, "Postgres DB loaded and connected", "TypeORM DataSource has been initialized", "Server listening on port: 3000"; dentro do contentor, Node `v26.14.0` e `typeorm` `1.1.4`; `grep -iE "drop|error"` no log só encontra a linha "Found 0 errors"; `GET http://localhost:3000/docs/` → 200.
4. Percurso pela API com um utilizador `User` novo (`b0020-pr2-teste@example.com`), todos com o código esperado: register 201, login 200; banco criar 201/listar 200; 2 contas criar 201, listar/obter 200; cartão criar 201, listar/obter 200, editar 200; categorias listar 200 (43) e obter 200, criar → 403 (só Admin, esperado); despesa recorrente mensal criar 201, listar/obter/editar 200; sugestão de categoria (`GET /api/ia-categorizacao/sugerir?description=Supermercado B0020&tipo=Saída`) 200 com origem `llm` (este pedido foi ao LLM configurado no `.env`, porque o utilizador novo não tem histórico); transação de saída com a sugestão criar 201, obter 200, editar 200; `all-conta` 200; transação de crédito 201; `all-cartao` 200; extrato do cartão 200; pagar o cartão 200 (extrato seguinte vazio, saldo 0); Estatísticas 200; dashboard 200; métricas da IA 200 (1 sugestão registada); `GET /api/auth` → 403 (só Admin, esperado). As respostas trazem as relações carregadas (despesa com `categoria` e `contaOrigem`; transação com `categoria` e `conta`; cartão com `contaPagamento`; pagamento com `categoria` e `cartaoCredito`), o que prova os `relations` em objeto. Nenhum erro no log do backend durante o percurso. Primeira tentativa de criar a despesa deu 400 (`contaDestinoId is required when imediata is false`) por falta de `imediata: true` no meu pedido; repetida com `imediata: true`, 201.
5. Migrações: `docker exec poupame_backend_local sh -c 'npm run build && node -e "import(\"tinyglobby\").then(m=>console.log(m.globSync(\"/usr/src/app/dist/persistence/migrations/*.js\").length))"'` → `4` (4 ficheiros em `src/persistence/migrations`); o `DataSource` do TypeORM 1.x com o glob de produção carrega as mesmas 4 (§3).
6. Contentores parados no fim com `docker compose stop poupame_backend poupame_db`.

Registos de teste criados na base local do Docker (volume `poupame_db_data`), que podem ser apagados à mão: utilizador `USR00000000004` (`b0020-pr2-teste@example.com`); banco `BNC00000000003`; contas `CNT00000000006` e `CNT00000000007`; cartão `CCR00000000002`; despesa recorrente `DRC00000000005`; transações `TRN-2026-00000000189` (saída), `TRN-2026-00000000190` (crédito) e `TRN-2026-00000000191` (pagamento do cartão). Nenhum dado existente foi alterado.

## 6. Inventário de alterações

- `backend/package.json` — alterado (fase 2.1)
- `backend/package-lock.json` — alterado (fase 2.1)
- `backend/src/repos/Banco/BancoRepo.ts` — alterado (fase 2.3)
- `backend/src/repos/CartaoCredito/CartaoCreditoRepo.ts` — alterado (fase 2.3)
- `backend/src/repos/Categoria/CategoriaRepo.ts` — alterado (fase 2.3)
- `backend/src/repos/Conta/ContaRepo.ts` — alterado (fase 2.3)
- `backend/src/repos/DespesaRecorrente/DespesaRecorrenteRepo.ts` — alterado (fase 2.3)
- `backend/src/repos/GrupoCategoria/GrupoCategoriaRepo.ts` — alterado (fase 2.3)
- `backend/src/repos/Transacao/TransacaoPagarCartaoRepo.ts` — alterado (fase 2.3)
- `backend/src/repos/Transacao/TransacaoRepo.ts` — alterado (fase 2.3)
- `backend/src/repos/User/UserRepo.ts` — alterado (fase 2.3)
- `backend/src/services/Transacao/TransacaoService.ts` — alterado (guarda do `categoriaId`, §3)
- `backend/src/services/Transacao/TransacaoDespesasRecorrentesService.ts` — alterado (guarda do `categoriaId`, §3)
- `backend/src/services/Transacao/tests/TransacaoService.spec.ts` — alterado (2 testes, §3)
- `README.md` — alterado (TypeORM 1.x)
- `docs/wiki/Estrutura.md` — alterado (TypeORM 1.x)
- `docs/changes/bugfixes/B0020-vulnerabilidades-majors-node-26/RESULT-PR2.md` — novo (este ficheiro)
