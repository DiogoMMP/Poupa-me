# B0020 — Vulnerabilidades que só fecham com majors, e Node 26

| | |
| :--- | :--- |
| **Tipo** | Bugfix (continua o [B0019](../B0019-vulnerabilidades-dependencias/README.md), issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93); inclui a issue [#92](https://github.com/DiogoMMP/poupa-me/issues/92)) |
| **Branch** | Um branch por PR, todos de `origin/develop` acabado de buscar: `fix/vulnerabilidades-majors-node-26-1-node`, `-2-typeorm`, `-3-vitest`, `-4-backend-overrides`, `-5-storybook-vite`, `-6-fecho` (ver §6) |
| **Estado** | Aprovado (2026-12-08) |
| **Âmbito** | Node 26 (LTS ativa) no CI, no Docker, no Render e no Vercel; fechar os 11 alertas abertos do Dependabot com TypeORM 1.x, Vitest em vez de Karma, Storybook com o builder Vite e `overrides` do `glob`/`minimatch` no backend; decidir os PRs abertos do Dependabot. |
| **Verificação** | Por projeto, em Node 26: `npm run build`, `npm test`, `npm audit --audit-level=high` e, no fim, `npm audit` sem nenhum alerta (backend também `npm run lint`; frontend também `npm run build-storybook`). Linha de base em §4.1. |

## 1. Situação

O B0019 deixou o `npm audit --audit-level=high` a 0 nos dois projetos e o job `audit` no CI, mas ficaram **11 alertas abertos** no Dependabot (lidos pela API a 2026-12-08), todos moderados ou baixos. Não fecham sozinhos porque o pacote que os traz **fixa uma versão exata** ou **não tem nenhuma versão que aceite a correção**; o Dependabot não tem nada para propor e o `npm audit fix` só propõe *downgrades*.

**Evidência — alertas abertos (`gh api repos/DiogoMMP/Poupa-me/dependabot/alerts?state=open`):**

| # | Pacote | Âmbito | Correção | Quem o traz (lockfile de `develop` @ `e7aaf8c`) |
| :--- | :--- | :--- | :--- | :--- |
| 232, 65 | `glob` (GHSA-c6wh-w8c3-cv3g, GHSA-3g3m-2fjr-6pw4) | backend, **runtime** | `glob` ≥ 14.0.6 | `node_modules/glob@10.5.0` (← `typeorm@0.3.31`, que o usa para o glob das migrações em produção, `backend/src/loaders/typeorm.ts:43`) e `swagger-jsdoc/node_modules/glob@11.1.0` (o `swagger-jsdoc@6.3.0`, última versão, fixa `glob: "11.1.0"`) |
| 229, 63 | `minimatch` (GHSA-c859-jr93-m5j4, GHSA-g3hv-75wg-m249) | backend, **runtime** | `minimatch` ≥ 11.0.8 | `glob/node_modules/minimatch@9.0.9`, `swagger-jsdoc/node_modules/minimatch@10.2.6` |
| 258 | `glob` (GHSA-qxr8-q827-836c) | backend, dev | `glob` ≥ 14.0.6 | `@jest/reporters`, `jest-config`, `jest-runtime` → `glob@13.0.7` (o Jest 30.5.2, última versão, pede `^13.0.6`) |
| 1 | `esbuild` (GHSA-g7r4-m6w7-qqqr, baixa) | backend, dev | `esbuild` ≥ 0.28.1 | `tsx@4.21` → `esbuild@0.27.3`; já corrigido pelo `tsx` 4.23.15 nos PRs #131 e #133 do Dependabot |
| 228 | `terser` (GHSA-6jpm-p5cq-9q44) | frontend, dev | `terser` ≥ 5.51.3 | `@angular-devkit/build-angular@22.3.0` fixa `terser: "5.51.2"`; o `build-angular` só é usado pelo Storybook (builder webpack) |
| 206, 233 | `minimatch` | frontend, dev | `minimatch` ≥ 11.0.8 | `node_modules/minimatch@9.0.9` ← `fork-ts-checker-webpack-plugin@9.2.4` ← `@storybook/builder-webpack5` ← `@storybook/angular` |
| 254 | `glob` (GHSA-c6wh-w8c3-cv3g) | frontend, dev | `glob` ≥ 14.0.6 | `node_modules/glob@7.2.3` ← `karma@6.4.4` (e `rimraf@3.0.2` ← `karma`); o Karma está descontinuado e não terá versão nova |
| 213 | `i18next` (GHSA-6jcc-5g8w-32mx) | frontend, dev | `i18next` ≥ 26.3.4 | `@compodoc/compodoc@2.0.0` (última) fixa `i18next: "26.3.3"`; o Compodoc só serve o Storybook |

**Evidência — Node:**

- `https://raw.githubusercontent.com/nodejs/Release/main/schedule.json` (lido a 2026-12-08): Node 22 em manutenção até 2027-04-30; Node 24 em manutenção desde 2026-10-20 (fim 2028-04-30); **Node 26 (Lithium) é a LTS ativa desde 2026-10-28**, manutenção a partir de 2027-10-20, fim a 2029-04-30. Última versão: `v26.14.0`.
- O repo fixa o Node em 4 sítios: `.github/workflows/node.js.yml` (job `build`, `matrix.node-version: [22.x]`, linha 19; job `audit`, `node-version: 22.x`, linha 61), `backend/Dockerfile:1` e `frontend/Dockerfile:1` (`FROM node:22-alpine`). Nenhum `package.json` tem `engines`; não há `.nvmrc` nem `.node-version`.
- O backend está no Render (issue #92), que lê a versão de `NODE_VERSION`, `.node-version`, `.nvmrc` ou `engines.node`, por esta ordem. O frontend está no Vercel (`frontend/vercel.json`), que lê `engines.node` do `package.json` e aceita `"26.x"`.
- Compatibilidade: Angular 22 pede Node `^22.22.3 || ^24.15.0 || >=26`; TypeORM 1.1.4 pede `^20.19.0 || ^22.13.0 || >=24.11.0`; a imagem `node:26-alpine` existe no Docker Hub.
- O check `build (22.x)` tem a versão no nome, por isso não pode ser um check obrigatório estável; hoje não é obrigatório em `main` nem em `develop`.

**Evidência — PRs abertos do Dependabot (2026-12-08):**

| PR | Conteúdo | Estado |
| :--- | :--- | :--- |
| #131 | grupo `backend-desenvolvimento`: `chai` 6.3.0, `prettier` 3.10.2, `supertest` 7.3.2, `@types/supertest` **6 → 7** (major), `tsc-watch` 7.2.1, `tsx` 4.23.15 | `BEHIND`; criado antes do PR 5 do B0019, nunca correu `build` nem `audit` |
| #133 | *security update*: `esbuild` 0.28.2 + `tsx` 4.23.15 | idem; fica sem efeito quando o #131 entrar (mesmo `tsx`) |
| #130 | grupo `backend-producao`: `pg` 8.23.1, `@types/express-session` 1.19.0 | idem |
| #139 | grupo `frontend-producao`: `express` 5.3.0 | idem |
| #100 | `globals` 16.5.0 → **17.15.0** (major, backend dev) | idem; um major fica fora dos grupos (só minor/patch) e não está no `ignore`, por isso o Dependabot não o fecha até alguém o integrar |

Em 2026-12-08 foi comentado `@dependabot rebase` no #131, #130 e #139 (pedido do utilizador), e `audit (backend)`/`audit (frontend)` passaram a checks obrigatórios em `main` e `develop`.

**Evidência — impacto do TypeORM 1.0 no backend** (guia oficial `apps/website/docs/releases/1.0/02-upgrading-from-0.3.md` do repo `typeorm/typeorm`):

- *String-based `select`/`relations` removed*: 7 `select: ['domainId']` e 13 `relations: [...]` em `src/repos` (lista no §3 PR 2).
- *`invalidWhereValuesBehavior` default `throw`*: `null`/`undefined` num `where` de *find options* passa a dar erro (em 0.3 era ignorado, o que fazia `findOne({ where: { domainId: undefined } })` devolver a primeira linha da tabela). O `QueryBuilder` (`.where()`, `.andWhere()`) não é afetado. Auditoria dos 64 `where` de *find options* em `src/repos`: todos usam valores definidos ou guardados antes (`if (!categoriaDomainId) throw`, `grupoPk ?? IsNull()`, `if (papel)`); o âmbito por utilizador (`getEffectiveUserId`, `undefined` para Admin) passa só por `QueryBuilder`; o único `where` com `userId` de *find options* é `TransacaoRepo.findAll(userId: string)` (`src/repos/Transacao/TransacaoRepo.ts:409`), sem chamadas em `src/` fora dos testes.
- *Glob patterns*: o glob das migrações passa a `tinyglobby` (sai a dependência `glob`).
- *`nullable: false` now uses INNER JOIN*: `grep "nullable: false" src/persistence` dá 0 — sem efeito.
- Nenhum uso de `findByIds`, `exist(`, `@EntityRepository`, `getCustomRepository`, `@RelationCount`, `join:`, `printSql`, `onConflict`, `setNativeParameters`, `getAllMigrations`, `Connection`.

**Inventário:**

- **A.** Node 26 no CI (`build` e `audit`), nos dois `Dockerfile`, em `engines` dos dois `package.json` (Render e Vercel) e `@types/node` do backend; o job `build` passa a chamar-se só `build`. (#92)
- **B.** Backend em TypeORM 1.1.4, sem `select`/`relations` em *string*, sem configuração de `invalidWhereValuesBehavior` (o `throw` por omissão fica). Fecha 232/65/229/63 na parte do `typeorm`.
- **C.** Frontend com testes em Vitest (`@angular/build:unit-test`) em vez de Karma/Jasmine. Fecha 254.
- **D.** Backend com `overrides` do `glob` e do `minimatch` (o que resta de 232/65/229/63 pelo `swagger-jsdoc`, e 258 pelo Jest) e `globals` 17 (substitui o #100).
- **E.** Storybook com `@storybook/angular-vite`, sem `@storybook/angular`, `@angular-devkit/build-angular` e `@compodoc/compodoc`. Fecha 228, 206, 233 e 213.
- **F.** PRs do Dependabot: #131, #130 e #139 integrados pelo utilizador antes da vaga 2; o #133 fecha sozinho com o #131 (fecha o alerta 1); o #100 fecha sozinho com o PR 4.
- **G.** Registos: `CLAUDE.md`, `README.md`, wiki, índice dos bugfixes e o `build` como check obrigatório.

**Escala:** 11 alertas, 6 PRs; ~20 linhas de código em `src/` do backend, 11 ficheiros de stories/config do Storybook, 11 `*.spec.ts` do frontend, 2 `package.json` e 2 lockfiles por PR de dependências.

## 2. Resultado pretendido

Os dois projetos correm em Node 26.x em todo o lado (local, CI, Docker, Render, Vercel). `npm audit` sai sem **nenhum** alerta (nenhum nível) no backend e no frontend, e o separador *Dependabot alerts* fica com 0 abertos sem *dismiss*. Os PRs do Dependabot ficam todos fechados (integrados ou substituídos), e os que vierem depois correm `build`, `audit (backend)` e `audit (frontend)`, todos obrigatórios.

**Decisões:**

- **Registo novo (B0020)**, não um PR 6 do B0019, que está fechado (decisão do utilizador, 2026-12-08).
- **Node 26.x**, não 24: é a LTS ativa e dura até 2029-04-30. Fixado como `"engines": { "node": "26.x" }` nos dois `package.json` (o Render e o Vercel leem-no; dispensa configurar o painel). CI com `26.x`, Docker com `node:26-alpine`.
- **Job `build` sem matriz**, com `name: build`: o nome do check deixa de depender da versão e passa a check obrigatório depois do merge do PR 1 (§4.3).
- **TypeORM: refatorar para explícito** (decisão do utilizador): **não** se configura `invalidWhereValuesBehavior`; fica o `throw` por omissão do 1.x. A auditoria do §1 mostra que nenhum `where` de *find options* recebe `undefined`/`null` hoje; se algum receber no futuro, dá erro em vez de devolver a primeira linha.
- **Vitest com `jsdom`** (o ambiente por omissão do builder quando não há `happy-dom`), via o schematic oficial `refactor-jasmine-vitest`; zone.js mantém-se nos `polyfills` do target `test`, como a app.
- **Storybook com o builder Vite** (decisão do utilizador): `@storybook/angular-vite@11.0.3` + `@analogjs/vite-plugin-angular@^3.0.1`. O builder Vite extrai os metadados Angular sozinho e a opção `compodoc` é ignorada, por isso sai o Compodoc e o `setCompodocJson`. `zoneless: false`, porque a app usa zone.js.
- **Overrides no backend:** `"glob": "^14.0.8"` (todas as cópias do backend são ≥ 10, API compatível; o `swagger-jsdoc` usa `require('glob').sync`, que o 14 mantém) e `"minimatch@>=7": "^11.0.11"` (não toca no `minimatch@3.1.5` do ESLint). É o único caminho: o `swagger-jsdoc` 6.3.0 e o Jest 30.5.2 são as últimas versões.
- **`override` do `http-proxy-middleware` no frontend** sai no PR 5 se, depois de tirar o `build-angular`, `npm ls http-proxy-middleware` ficar vazio; se ainda existir, fica.

**Alternativas rejeitadas:**

- Node 24: já em manutenção; o 26 dá mais 1 ano de suporte e o Angular 22, o TypeORM 1.x e o Vercel aceitam-no.
- `invalidWhereValuesBehavior: { null: 'ignore', undefined: 'ignore' }`: mantinha o comportamento de 0.3, que devolve linhas erradas com um id `undefined` (rejeitado pelo utilizador).
- `override` do `glob` para o TypeORM 0.3: o TypeORM 1.x já tira o `glob` e é a versão suportada.
- `override` do `glob` 7 → 14 para o Karma: a API do `glob` 7 (callbacks) é incompatível; o Karma está descontinuado.
- Storybook só com `overrides` (`terser` 5.51.4, `minimatch` 11): o webpack continuava a trazer alertas novos (foi de onde vieram a maior parte das críticas do B0019).
- `dismiss` dos alertas: não fecha o `npm audit` e deixa o problema.

## 3. Implementação

Regras para todos os PRs: correr tudo com **Node 26** (`node -v` → `v26.x`; com outra versão, parar e reportar). Os builds Angular com `CI=1` (a máquina fica sem memória sem isso). Instalar com `npm install`/`npm uninstall` com as versões escritas aqui; nunca `npm audit fix --force`. Depois de cada mudança de dependências, `npm ci` limpo para provar que o lockfile está certo.

### PR 1 — Node 26 (item A)

**Fase 1.1 — CI.** `.github/workflows/node.js.yml` (alterado):

- Job `build`: apagar o bloco `strategy:` (`matrix: node-version: [22.x]` e o comentário que o acompanhe); acrescentar `name: build` ao job; o passo `Use Node.js ${{ matrix.node-version }}` passa a `Use Node.js 26.x` com `node-version: 26.x`. Os passos de `npm ci`/`npm run build` não mudam.
- Job `audit`: passo `Use Node.js 22.x` → `Use Node.js 26.x`, `node-version: 26.x`.
- Validar com `python -c "import yaml,sys; yaml.safe_load(open('.github/workflows/node.js.yml'))"`.

**Fase 1.2 — Docker.** `backend/Dockerfile:1` e `frontend/Dockerfile:1`: `FROM node:22-alpine` → `FROM node:26-alpine`. Nada mais muda.

**Fase 1.3 — `engines` e tipos.**

- `backend/package.json`: acrescentar `"engines": { "node": "26.x" }` a seguir a `"license"`; `npm install -D @types/node@^26.6.11` (era `^24.10.1`).
- `frontend/package.json`: acrescentar `"engines": { "node": "26.x" }` a seguir a `"private"` (ou ao último campo de topo antes de `"scripts"`, se não houver `"private"`). `@types/node` já é `^26.6.11`.
- Regenerar os dois lockfiles com `npm install` em Node 26 (o `engines` passa para o bloco raiz do lockfile).

**Fase 1.4 — README.** `README.md:159`: `- [Node.js](https://nodejs.org/) \`>= 22\`` → `- [Node.js](https://nodejs.org/) \`26.x\` (LTS)`.

Testes: nenhum novo (só configuração).

### PR 2 — Backend em TypeORM 1.x (item B)

**Fase 2.1 — Dependência.** Em `backend/`: `npm install typeorm@^1.1.4`. Confirmar `npm ls glob` sem a cadeia `typeorm` (o `glob@10.5.0` da raiz desaparece ou passa a vir só de `test-exclude`).

**Fase 2.2 — Codemod.** `npx @typeorm/codemod@1.0.5 v1 src/ --dry` e guardar a saída no RESULT; depois sem `--dry`. As alterações esperadas são **só** as 20 da fase 2.3 e mudanças de *imports* que o codemod faça nos mesmos ficheiros. Se o codemod alterar outra coisa, ou deixar comentários `TODO`, parar e reportar a lista antes de continuar. Se o codemod não correr, fazer a fase 2.3 à mão.

**Fase 2.3 — `select`/`relations` em objeto** (padrão do guia: `select: ['domainId']` → `select: { domainId: true }`; `relations: ['a', 'b']` → `relations: { a: true, b: true }`; o resto da chamada não muda). Ficheiros e linhas em `develop` @ `e7aaf8c`:

- `select: ['domainId']` → `select: { domainId: true }`: `src/repos/Banco/BancoRepo.ts:32`, `src/repos/CartaoCredito/CartaoCreditoRepo.ts:45`, `src/repos/Categoria/CategoriaRepo.ts:50`, `src/repos/Conta/ContaRepo.ts:46`, `src/repos/DespesaRecorrente/DespesaRecorrenteRepo.ts:33`, `src/repos/GrupoCategoria/GrupoCategoriaRepo.ts:33`, `src/repos/User/UserRepo.ts:51`.
- `relations: ['contaPagamento']` → `relations: { contaPagamento: true }`: `CartaoCreditoRepo.ts:142, 170, 252, 306, 392`.
- `relations: ['categoria', 'contaOrigem', 'contaDestino', 'contaPoupanca']` → `{ categoria: true, contaOrigem: true, contaDestino: true, contaPoupanca: true }`: `DespesaRecorrenteRepo.ts:121, 220, 269`.
- `relations: ['categoria', 'cartaoCredito']` → `{ categoria: true, cartaoCredito: true }`: `src/repos/Transacao/TransacaoPagarCartaoRepo.ts:138`.
- `relations: ['categoria', 'conta', 'contaDestino', 'contaPoupanca', 'cartaoCredito']` → `{ categoria: true, conta: true, contaDestino: true, contaPoupanca: true, cartaoCredito: true }`: `src/repos/Transacao/TransacaoRepo.ts:155, 306, 396, 413`.

**Fase 2.4 — `where` explícito.** Não acrescentar `invalidWhereValuesBehavior` ao `DataSource` (`src/loaders/typeorm.ts`). Nenhuma outra alteração de `where`: a auditoria do §1 não encontrou valores `undefined`/`null`. Se `npm run build` ou os testes mostrarem uma chamada que recebe `undefined`/`null` num `where` de *find options*, parar e reportar (ficheiro, linha, de onde vem o valor) em vez de a mudar.

**Fase 2.5 — Build, lint, testes.** `npm run build`, `npm run lint`, `npm test -- --runInBand`. Os erros de tipos que aparecerem só podem ser corrigidos se forem consequência direta de uma secção do guia citada no §1 (anotar no RESULT qual); qualquer outro, parar e reportar.

**Fase 2.6 — Verificação contra Postgres** (Docker, `docker compose up -d poupame_db poupame_backend` com a imagem reconstruída em Node 26):

1. O backend arranca sem erros no log (o `synchronize` de desenvolvimento não pode propor apagar/recriar índices ou constraints: procurar `DROP` no log com `logging` atual).
2. Percorrer pela API (Swagger em `/docs`, ou o frontend): listar e criar banco, conta, cartão, categoria, despesa recorrente e transação (com sugestão de categoria), editar uma transação, pagar um cartão, Estatísticas — com um utilizador `User` e com um `Admin` (o Admin vê os dados de todos).
3. Migrações (glob com `tinyglobby` em Linux): dentro do contentor do backend, depois de `npm run build`, `node -e "import('tinyglobby').then(m=>console.log(m.globSync('/usr/src/app/dist/persistence/migrations/*.js').length))"` tem de dar `4` (o número de ficheiros em `src/persistence/migrations`).

Testes: nenhum novo (as specs usam repos *mock*, que não passam pelo TypeORM; a verificação é a fase 2.6).

### PR 3 — Frontend com Vitest (item C)

**Fase 3.1 — Dependências.** Em `frontend/`: `npm uninstall karma karma-chrome-launcher karma-coverage karma-jasmine karma-jasmine-html-reporter jasmine-core @types/jasmine istanbul-lib-instrument`; `npm install -D vitest@^5.1.2 jsdom@^31.0.1`.

**Fase 3.2 — Migração dos testes.** `npx ng generate @schematics/angular:refactor-jasmine-vitest` (converte `spyOn`, `jasmine.createSpyObj`, `toBeTrue`, etc.; há 2 ficheiros com APIs `jasmine.`/`spyOn`). Guardar a saída no RESULT. Se deixar `TODO` ou conversões que não compilam, corrigir só para a API equivalente do Vitest (`vi.fn`, `vi.spyOn`, `expect(...).toBe(true)`), uma a uma, e listá-las no RESULT.

**Fase 3.3 — `angular.json`**, target `test` (linha 96): `"builder": "@angular/build:karma"` → `"builder": "@angular/build:unit-test"`; `options` passa a ter só `"tsConfig": "tsconfig.spec.json"`, `"polyfills": ["zone.js", "zone.js/testing"]` e `"runner": "vitest"`. As opções de Karma (`assets`, `styles`, `scripts`, `inlineStyleLanguage`, `karmaConfig` ou outras) saem — se alguma spec precisar de um asset ou estilo, parar e reportar.

**Fase 3.4 — `tsconfig.spec.json`:** `"types": ["jasmine"]` → `"types": ["vitest/globals"]`.

**Fase 3.5 — Scripts (`frontend/package.json`):** `"test": "ng test --watch=false"`; `"test:open": "ng test"` fica; `"test:ci": "ng test --watch=false && npx cypress run --config baseUrl=http://localhost:4200"`.

**Fase 3.6 — Verificação.** `npm test` (com `CI=1`) corre os 26 testes, todos a passar (contagem igual à linha de base do Karma); `npm run build` sem avisos novos; `npm ls glob rimraf karma` sem `glob@7`, `rimraf@3` nem `karma`.

Testes: os mesmos 26, convertidos; nenhum novo.

### PR 4 — Backend: `overrides` do `glob`/`minimatch` e `globals` 17 (item D)

Depende do PR 2 (mesmo `package.json`/lockfile).

**Fase 4.1 — Overrides.** `backend/package.json`, campo de topo novo a seguir a `"dependencies"`:

```json
"overrides": {
  "glob": "^14.0.8",
  "minimatch@>=7": "^11.0.11"
}
```

`npm install`, depois `npm ls glob minimatch --all`: todas as cópias de `glob` em ≥ 14.0.8 e as de `minimatch` em ≥ 11.0.11, exceto `minimatch@3.x` (ESLint, fora dos alertas). Se o npm recusar a chave `minimatch@>=7`, parar e reportar a mensagem.

**Fase 4.2 — `globals` 17.** `npm install -D globals@^17.15.0`. `backend/eslint.config.js:13` usa `globals.node`, que existe no 17; não muda.

**Fase 4.3 — Verificação.** `npm run lint` com o mesmo resultado da linha de base; `npm test -- --runInBand` com 22 suites e 213 testes a passar (o Jest usa o `glob` 14); `npm run build`; o backend arranca no Docker e `GET /docs` responde 200 com a lista de rotas completa (o `swagger-jsdoc` usa o `glob` 14); `npm audit` sem nenhum alerta (se o #131 ainda não estiver integrado, só o do `esbuild` pode aparecer — anotar).

Testes: nenhum novo.

### PR 5 — Storybook com o builder Vite (item E)

Depende do PR 3 (mesmo `package.json`/lockfile).

**Fase 5.1 — Dependências.** Em `frontend/`: `npm uninstall @storybook/angular @angular-devkit/build-angular @compodoc/compodoc`; `npm install -D @storybook/angular-vite@11.0.3 @analogjs/vite-plugin-angular@^3.0.1 storybook@11.0.3 @storybook/addon-a11y@11.0.3 @storybook/addon-docs@11.0.3 @storybook/addon-onboarding@11.0.3`. O `vite` vem como *peer* (≥ 8, o mesmo 8.x do `@angular/build`); se o npm não o instalar, `npm install -D vite@^8.3.8`.

**Fase 5.2 — `angular.json`:**

- Target `storybook`: `"builder": "@storybook/angular-vite:start-storybook"`; tirar `"compodoc"` e `"compodocArgs"`; acrescentar `"zoneless": false`. O resto (`configDir`, `tsConfig`, `browserTarget`, `host`, `port`, `open`) fica.
- Target `build-storybook`: `"builder": "@storybook/angular-vite:build-storybook"`; tirar `"compodoc"` e `"compodocArgs"`; acrescentar `"zoneless": false`; `outputDir` fica.

**Fase 5.3 — Imports.** Em todos os ficheiros que importam de `'@storybook/angular'` (11: `.storybook/main.ts`, `.storybook/preview.ts` e 9 `*.stories.ts` em `src/`), trocar o módulo para `'@storybook/angular-vite'`, com os mesmos nomes (`Meta`, `StoryObj`, `Preview`, `StorybookConfig`, `applicationConfig`, `componentWrapperDecorator`, `moduleMetadata`). `.storybook/main.ts`: `"framework": "@storybook/angular"` → `"framework": "@storybook/angular-vite"`. Se algum nome não existir em `@storybook/angular-vite`, parar e reportar.

**Fase 5.4 — Sem Compodoc.** `.storybook/preview.ts`: apagar `import { setCompodocJson } from "@storybook/addon-docs/angular";`, `import docJson from "../documentation.json";` e a chamada `setCompodocJson(docJson);`. `.storybook/tsconfig.json`: tirar `"../documentation.json"` do `include`. `frontend/.gitignore:47` (`documentation.json`) fica (ficheiros antigos locais). O bloco `FEATURES.angularFilterNonInputControls` fica.

**Fase 5.5 — Override do `http-proxy-middleware`.** `npm ls http-proxy-middleware`: se vazio, tirar `"http-proxy-middleware": "^4.2.2"` de `overrides` em `frontend/package.json`; senão fica.

**Fase 5.6 — Verificação.** `CI=1 npm run build-storybook` sem erros; `npm run storybook` e abrir `http://localhost:6006`: todas as stories renderizam, a página *Docs* mostra os *controls* dos `@Input`/`input()` de cada componente (era o que o Compodoc dava), o painel *Accessibility* corre; `npm run build` e `npm test` iguais ao PR 3; `npm ls terser minimatch i18next fork-ts-checker-webpack-plugin @angular-devkit/build-angular` sem as versões dos alertas; `npm audit` sem nenhum alerta. Com Docker: `docker compose up -d --build poupame_storybook` e abrir `http://localhost:6006`.

Testes: nenhum novo.

### PR 6 (fecho) — Registos e check `build` obrigatório (item G)

Depende de todos.

- `CLAUDE.md`: na secção *Frontend*, `npm test` — "Karma/Jasmine unit tests (ChromeHeadless)" → "Vitest unit tests (`@angular/build:unit-test`, jsdom)"; `npm run test:ci` — "unit tests + Cypress e2e"; Storybook "(Storybook 11 + Angular)" → "(Storybook 11, builder Vite)"; na secção *CI*, "job `build` does `npm ci` + `npm run build` for both backend and frontend" passa a indicar Node 26 (`job build (Node 26.x) does…`) e acrescentar `build` à lista de checks obrigatórios.
- `README.md` e `docs/wiki/Estrutura.md`: as menções a Karma/Jasmine e Compodoc passam a Vitest e Storybook Vite; badges/tabelas com versão do Node passam a 26. Se o wiki só for regenerável pelo `compile-wiki`, editar à mão e anotar no RESULT.
- `docs/changes/bugfixes/README.md`: a linha do B0020 passa a `Implementado`, com os 6 RESULT ligados.
- `RESULT-PR6.md` com a saída final de `npm audit` dos dois projetos e o estado dos alertas e dos PRs do Dependabot.

## 4. Verificação

### 4.1 Gate e linha de base (`develop` @ `e7aaf8c`, Node 22.23.2)

| Projeto | Comando | Linha de base |
| :--- | :--- | :--- |
| backend | `npm run build` | passa |
| backend | `npm run lint` | igual ao do RESULT-PR2 do B0019 (registar a contagem antes de mudar nada) |
| backend | `npm test -- --runInBand` | 22 suites, 213 testes a passar (em paralelo a máquina fica sem memória) |
| backend | `npm audit` | 1 baixa, 21 moderadas; `--audit-level=high` exit 0 |
| frontend | `CI=1 npm run build` | passa sem avisos |
| frontend | `CI=1 npm test` | 26 testes Karma a passar |
| frontend | `CI=1 npm run build-storybook` | passa |
| frontend | `npm audit` | 9 moderadas; `--audit-level=high` exit 0 |

Cada PR corre o gate do seu projeto em Node 26 antes de mudar dependências (linha de base em Node 26) e no fim.

### 4.2 How to test, por PR

- **PR 1:** no PR, os checks `build`, `audit (backend)` e `audit (frontend)` passam (o `build` já com Node 26.x no log do passo *Use Node.js 26.x*). Localmente com Node 26: `npm ci && npm run build` nos dois projetos; `docker compose build poupame_backend poupame_frontend` e `docker compose up -d`, abrir `http://localhost:4201` (ou a porta do frontend no compose) e fazer login. O deploy do Vercel deste PR tem de passar.
- **PR 2:** fase 2.6 completa; `npm test -- --runInBand` 213/213; `npm ls glob` sem `typeorm`.
- **PR 3:** `cd frontend && npm ci && CI=1 npm test` — 26 testes Vitest a passar; `npm ls karma` vazio.
- **PR 4:** `cd backend && npm ci && npm run lint && npm test -- --runInBand && npm audit` — sem alertas de `glob`/`minimatch`; `/docs` no Docker com todas as rotas.
- **PR 5:** `cd frontend && npm ci && CI=1 npm run build-storybook && npm run storybook` — stories, *Docs* com controls e *Accessibility* OK; `npm audit` sem alertas.
- **PR 6:** os links dos registos abrem; `gh api repos/DiogoMMP/Poupa-me/dependabot/alerts?state=open` devolve `[]` depois do merge.

### 4.3 Passos manuais (utilizador, ou o agente com OK explícito)

1. **Antes da vaga 2:** quando o #131, #130 e #139 tiverem os checks verdes depois do *rebase*, o utilizador integra-os (o #131 primeiro); o #133 fecha sozinho.
2. **Depois do merge do PR 1:** acrescentar `build` aos checks obrigatórios de `main` e `develop`; no Render, confirmar que `NODE_VERSION` não está definida no serviço (ou apagá-la, para valer o `engines`) e que o log do próximo deploy diz Node 26.x; no Vercel, confirmar no log do build Node 26.x. Instalar o Node 26 na máquina local.
3. **Depois do merge do PR 2:** no próximo deploy do Render, confirmar no log que as migrações correm (ou que diz que não há pendentes) e testar login + uma transação em produção.
4. **Depois do merge do PR 4:** confirmar que o Dependabot fechou o #100.
5. **No fim:** reconstruir os contentores com `docker compose up -d --build -V` (renova os `node_modules` anónimos).

## 5. Riscos

| Risco | Como se valida que não aconteceu |
| :--- | :--- |
| O TypeORM 1.x muda nomes de índices/constraints (hash SHA1 sem `encodeURIComponent`) e o `synchronize` de dev recria-os, ou as migrações de produção divergem | Fase 2.6 passo 1 (sem `DROP` no log); nomes de tabelas/colunas sem caracteres especiais; passo manual 3 |
| Um `where` com `undefined` escondido rebenta em runtime (antes devolvia a primeira linha) | Fase 2.6 passo 2 com User e Admin; o erro fica no log e o pedido falha em vez de devolver dados errados |
| O glob das migrações em produção (`path.join` + `tinyglobby`) não encontra os ficheiros | Fase 2.6 passo 3 (4 ficheiros em Linux); passo manual 3 |
| O `glob` 14 parte o Jest ou o `swagger-jsdoc` | PR 4: 213 testes e `/docs` com todas as rotas |
| A chave `minimatch@>=7` não é aceite pelo npm | PR 4 fase 4.1 pára e reporta |
| O Vitest/jsdom comporta-se diferente do Chrome nos 26 testes | PR 3: os 26 passam; contagem igual |
| O Storybook Vite perde os *controls*/docs que o Compodoc dava, ou uma story deixa de renderizar | PR 5 fase 5.6, story a story no browser |
| `@analogjs/vite-plugin-angular` (terceiros) atrasa-se face ao Angular 23 | Fica registado no RESULT-PR5; o `ignore` do Dependabot para majors do Angular dá tempo |
| `engines: "26.x"` faz o `npm ci` de quem tem Node 22 avisar (`EBADENGINE`) | É só aviso (sem `engine-strict`); passo manual 2 manda instalar o Node 26 |
| O Render tem `NODE_VERSION` definida no painel e ignora o `engines` | Passo manual 2 |
| Um alerta novo aparece entre PRs e o `audit` falha | É o comportamento pretendido; trata-se no PR em curso ou num PR próprio |

## 6. Plano de entrega — PRs

| PR | Funcionalidade | Branch | Base | Itens / fases | Linhas revisáveis (est.) | Ficheiros | Depende de | Vaga |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Node 26 em todo o lado | `fix/vulnerabilidades-majors-node-26-1-node` | `develop` | A; 1.1–1.4 + spec e linha do índice | ~25 (+ lockfiles) | `node.js.yml`, 2 `Dockerfile`, 2 `package.json`, 2 lockfiles, `README.md`, spec, índice, `RESULT-PR1.md` | — | 1 |
| 2 | Backend em TypeORM 1.x | `-2-typeorm` | `develop` | B; 2.1–2.6 | ~40 (+ lockfile) | 9 repos em `backend/src/repos`, `backend/package.json`, lockfile, `RESULT-PR2.md` | PR 1 | 2 |
| 3 | Frontend com Vitest | `-3-vitest` | `develop` | C; 3.1–3.6 | ~120 (+ lockfile) | `angular.json`, `tsconfig.spec.json`, `package.json`, lockfile, 11 `*.spec.ts`, `RESULT-PR3.md` | PR 1 | 2 |
| 4 | Backend sem `glob`/`minimatch` vulneráveis, `globals` 17 | `-4-backend-overrides` | `develop` | D; 4.1–4.3 | ~10 (+ lockfile) | `backend/package.json`, lockfile, `RESULT-PR4.md` | PR 2 | 3 |
| 5 | Storybook com Vite | `-5-storybook-vite` | `develop` | E; 5.1–5.6 | ~60 (+ lockfile) | `angular.json`, `package.json`, lockfile, `.storybook/main.ts`, `preview.ts`, `tsconfig.json`, 9 `*.stories.ts`, `RESULT-PR5.md` | PR 3 | 3 |
| 6 (fecho) | Registos finais | `-6-fecho` | `develop` | G | ~40 | `CLAUDE.md`, `README.md`, `docs/wiki/Estrutura.md`, índice, `RESULT-PR6.md` | PRs 1–5 | 4 |

O item F (PRs do Dependabot) não tem código: é o passo manual 1 de §4.3, antes da vaga 2.

Ordem de commits dentro de cada PR: (1) a mudança de dependências/configuração (`build(deps)`/`ci`), (2) o código que a consome (`refactor`), (3) os registos (`docs(changes)`). O PR 1 tem também o commit da spec (`docs(changes): planeia o B0020`).

## 7. Fora de âmbito / passagem

- Atualizar o TypeScript do backend (5.9) para 6.x: não é preciso para nenhum alerta; fica para o Dependabot/à mão.
- Zoneless na app Angular: a app continua com zone.js.
- Corrigir o `NG05105 @animationState` do `ngx-charts` (pré-existente, B0019).
- Os *peers* inválidos do Babel 8 contra o `@babel/core` 7 do Karma (B0019 PR 4) desaparecem com o PR 3; se algum ficar, regista-se no RESULT-PR3, sem o corrigir aqui.
