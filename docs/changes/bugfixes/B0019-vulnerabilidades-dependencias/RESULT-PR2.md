# B0019 — Resultado do PR 2: backend sem dependências não usadas nem vulnerabilidades altas/críticas

| | |
| :--- | :--- |
| **Tipo** | Bugfix (issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | 2 de 5 — branch `fix/vulnerabilidades-dependencias-2-backend` (base: `develop`) |
| **Estado** | Implementado (itens D e E); o arranque com `npm run dev` e a app não foram verificados (§4) |
| **Build** | `cd backend && npm ci && npm run build` OK — linha de base também OK |
| **Testes** | `npm test -- --runInBand`: 22 suites, 213 testes, todos a passar — igual à linha de base; **0 novos** (o plano não pede testes: nenhum ficheiro de `src/` muda) |
| **Lint** | `npm run lint`: 58 problemas, 51 erros, 7 avisos — igual à linha de base (51 erros), nenhum novo |
| **Audit** | `npm audit --audit-level=high`: exit 0. `npm audit`: 22 (1 baixa, 21 moderadas, 0 altas, 0 críticas) — linha de base 46 (2 baixas, 34 moderadas, 7 altas, 3 críticas) |
| **Commits** | 3: `fix(backend): remove dependências não usadas e corrige vulnerabilidades` (as duas fases de §6 num só commit, ver §3), `docs(changes): regista o PR 2 do B0019` e um 3.º com as correções da análise antes do PR (registo e wiki, ver §3) |

## 1. O que foi fechado

- **D.** Removidas as 14 dependências de runtime sem uso (`@types/multer`, `agenda`, `agendash`, `argon2`, `celebrate`, `event-dispatch`, `express-jwt`, `fast-xml-parser`, `lodash`, `moment`, `moment-timezone`, `morgan`, `multer`, `node-fetch`) com `npm uninstall`, e apagado o bloco `"overrides"` (só tinha `lodash`). O `git grep` de §3 passo 1 deu zero linhas para os 14 nomes antes da remoção, e outra vez depois. `@types/lodash` e `@types/morgan` (dev) ficaram sem uso e foram removidos também (o mesmo `git grep` dá zero), e depois `@types/agenda` (dev), a pedido do utilizador (ver §3). `npm ls lodash moment morgan multer` fica vazio. Fechado.
- **E.** `npm install typeorm@^0.3.31 express@^5.3.0 swagger-jsdoc@^6.3.0` (o `package.json` ficou com esses mínimos) e `npm audit fix` sem `--force`. Zero altas e zero críticas no `npm audit`. O passo 3 (`overrides` novos) não foi preciso. Fechado.

Dependências diretas que mudaram de versão no lockfile (§5 do README, risco "lockfiles regenerados"):

| Pacote | Antes | Depois | Origem |
| :--- | :--- | :--- | :--- |
| `express` | 5.2.1 | 5.3.0 | §3 passo 2 |
| `swagger-jsdoc` | 6.2.8 | 6.3.0 | §3 passo 2 |
| `typeorm` | 0.3.30 | 0.3.31 | §3 passo 2 |
| `jest` (dev) | 30.4.2 | 30.5.2 | `npm audit fix` (só lockfile; o range `^30.2.0` não mudou) |
| `ts-jest` (dev) | 29.4.11 | 29.4.15 | `npm audit fix` (só lockfile) |
| `typescript-eslint` (dev) | 8.56.1 | 8.74.0 | `npm audit fix` (só lockfile) |

O que resta no `npm audit` (todos os níveis), com a cadeia de `npm ls`:

| Pacote | Nível | Cadeia | Correção que o `npm audit` propõe |
| :--- | :--- | :--- | :--- |
| `glob` (GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c, GHSA-c6wh-w8c3-cv3g) | moderada | `typeorm@0.3.31` → `glob@10.5.0` (runtime); `swagger-jsdoc@6.3.0` → `glob@11.1.0` (runtime); `jest@30.5.2` → `@jest/core` → `@jest/reporters`/`jest-config`/`jest-runtime` → `glob@13.0.7` (dev); `ts-jest@29.4.15` → `@jest/transform@30.5.2` → `babel-plugin-istanbul@8.0.2` → `test-exclude@7.0.2` → `glob@10.5.0` (dev) | só `--force`, que instala `typeorm@1.1.4` (major) |
| `minimatch` (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) | moderada | `typeorm` → `glob@10.5.0` → `minimatch@9.0.9`; `glob@10/11/13` e `test-exclude@7.0.2` → `minimatch@10.2.6`; `nodemon@3.1.14` → `minimatch@10.2.6` (dev) | só `--force` (`typeorm@1.1.4`) |
| `esbuild` (GHSA-g7r4-m6w7-qqqr, leitura de ficheiros pelo dev server no Windows) | baixa | `tsx@4.21.0` → `esbuild@0.27.3` (dev) | "via `npm audit fix`", mas o `npm audit fix` corrido não o resolveu |

As 21 moderadas são estas duas advisories contadas por cada pacote da cadeia (`jest`, `@jest/*`, `jest-*`, `babel-jest`, `babel-plugin-istanbul`, `test-exclude`, `swagger-jsdoc`, `typeorm`, `nodemon`, `glob`, `minimatch`). Das 5 dependências diretas de runtime com alertas, ficam 2: `typeorm` e `swagger-jsdoc` (moderadas).

## 2. Pontos a decidir

- **`esbuild` baixa via `tsx` (dev).** O `npm audit fix` sem `--force` não a corrigiu, e o plano não manda atualizar o `tsx`. *Consequência:* não bloqueia o `--audit-level=high`, mas o alerta do Dependabot fica aberto até alguém subir o `tsx` (o `tsx@4.23.x` usa `esbuild ~0.28.0`) ou até um PR agrupado do Dependabot o fazer.
- **As moderadas de `typeorm` e `swagger-jsdoc` são de runtime.** A única correção é o `typeorm` 1.x (major). *Consequência:* os alertas do Dependabot ficam abertos e entram no *dismiss* justificado de §4.3 passo 3 do README. A lista de moderadas esperadas que o README dá em §1 e §2 (decisões) só nomeia `swagger-jsdoc`, `ts-jest` e `@compodoc/compodoc`; o `typeorm`, o `jest` e o `nodemon` são novos nessa lista.

## 3. Desvios ao plano aprovado

- **`@types/agenda` (dev) também removido, a pedido do utilizador** (2026-12-06, depois da implementação). O plano só nomeava `@types/lodash` e `@types/morgan`, mas o `@types/agenda@3.0.2` ficou sem uso (o `git grep` de §3 passo 1 dá zero) e puxava `@types/mongodb@4.0.6` → `mongodb@6.21.0` para o `node_modules`. Depois de `npm uninstall @types/agenda`: `npm ls mongodb` fica vazio, `npm run build` passa e `npm audit --audit-level=high` continua com exit 0. Os testes não foram corridos outra vez: só saiu um pacote de tipos, e a build (que faz a verificação de tipos) passa.

- **A lista de moderadas sem correção de §1/§2 do README já não corresponde ao estado final.** O README fala de `swagger-jsdoc@6.2.8` → `glob@7.1.6`/`minimatch@3` e de `ts-jest` → `test-exclude@6` → `glob@7`. Depois das atualizações, o `swagger-jsdoc@6.3.0` usa `glob@11.1.0` e o `ts-jest` chega a `test-exclude@7.0.2` → `glob@10.5.0`; as advisories que restam são outras (as da tabela de §1), e apanham também `typeorm`, `jest` e `nodemon`. Não muda nada no código; muda a lista que o PR 5 e o *dismiss* de §4.3 têm de usar.
- **O `npm audit fix` subiu `jest`, `ts-jest` e `typescript-eslint` no lockfile** (dentro dos ranges do `package.json`, que não mudaram). O `jest@30.5.x` é, segundo o próprio `npm audit`, o que traz `glob@13.0.7` com as moderadas; não há versão do Jest 30 sem elas que o `audit fix` aceite. Os testes e o lint continuam iguais à linha de base.
- **As duas fases foram num só commit.** §6 prevê um commit para a remoção e outro para as atualizações, mas as duas mexem nos mesmos dois ficheiros e foram implementadas juntas no working tree; ficaram num commit (`fix(backend): remove dependências não usadas e corrige vulnerabilidades`).
- **Wiki atualizado** (depois da análise de código antes do PR, com o OK do utilizador): `docs/wiki/Estrutura.md` deixa de citar `express-jwt`, `argon2`, `agenda`/`agendash` e `celebrate`, e `docs/wiki/Despesas-Recorrentes.md` deixa de dizer que o processamento é feito com `agenda`/`agendash` (é feito a pedido pelo `DespesaRecorrenteProcessadorService`).
- **O `git grep` de confirmação** (depois da remoção) foi corrido a partir de `backend/` com os caminhos equivalentes (`src`, `*.js`, `*.json`, `:!package*.json`). Foi também feita uma pesquisa mais larga em todo o `backend/` (incluindo `backend/tests/`) pelos 14 nomes sem aspas: a única ocorrência é a palavra "agendada" numa mensagem de `DespesaRecorrenteProcessadorService.ts`.

## 4. Por verificar

- **`npm run dev` com o `.env` local, `GET http://localhost:3000/api/health` → 200, `/api-docs`, login e listagem de transações na app** (How to test do PR 2) — não corrido. Não há Postgres a escutar na porta 5432, o Docker Desktop não está a correr (`docker ps` falha a ligar ao daemon) e o worktree não tem `backend/.env` (copiar o `.env` da checkout principal fica fora do âmbito do agente). O arranque liga primeiro à base de dados (`loaders/index.ts`), por isso não dá para o testar sem ela. Precisa de: Postgres a correr (ex.: `docker compose up` na raiz) e o `.env` no `backend/` do branch.
- **Em substituição parcial (não é um pass):** importei com Node todos os 195 módulos compilados de `backend/dist` (exceto `index.js` e as pastas `tests/`), com `NODE_ENV=development`: zero falhas `ERR_MODULE_NOT_FOUND`. Prova que nenhum módulo carregado pela app importa um pacote removido; não prova que o servidor arranca nem que as rotas respondem.

## 5. Como correr a verificação

- `cd backend && npm ci` — instala de raiz a partir do lockfile novo: prova que nada depende de pacotes `extraneous` nem dos removidos. Visto: 712 pacotes, sem erros (avisos de `deprecated` em `glob@10`/`glob@11`).
- `npm run build` — `tsc` sem erros: nenhum ficheiro de `src/` usa os tipos removidos.
- `npm test -- --runInBand` — 22 suites, 213 testes a passar (igual à linha de base). Com os workers em paralelo a máquina fica sem memória (linha de base do README §4.1).
- `npm run lint` — 51 erros e 7 avisos, os mesmos da linha de base.
- `npm audit --audit-level=high` — exit 0: zero altas e zero críticas, dev incluídas. `npm audit` mostra as 22 da tabela de §1.
- How to test do PR 2: a primeira linha (`npm ci && npm run build && npm test && npm audit --audit-level=high`) passou como acima; o arranque e a app ficam em §4.

## 6. Inventário de alterações

- `backend/package.json` — alterado (14 dependências de runtime e 3 de dev removidas, 17 no total, `overrides` apagado, `express`/`swagger-jsdoc`/`typeorm` com mínimos novos)
- `backend/package-lock.json` — alterado (regenerado)
- `docs/changes/bugfixes/B0019-vulnerabilidades-dependencias/RESULT-PR2.md` — novo
- `docs/wiki/Estrutura.md` — alterado (tech stack sem os pacotes removidos)
- `docs/wiki/Despesas-Recorrentes.md` — alterado (processamento sem `agenda`/`agendash`)
