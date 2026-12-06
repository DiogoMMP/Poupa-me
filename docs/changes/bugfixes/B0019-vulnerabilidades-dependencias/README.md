# B0019 — Vulnerabilidades nas dependências e CI que não as bloqueia

| | |
| :--- | :--- |
| **Tipo** | Bugfix (issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93), label `fix`) |
| **Branch** | Um branch por PR, todos de `origin/develop` (não existe nenhum `release/*`, como nos registos anteriores): `fix/vulnerabilidades-dependencias-1-dependabot`, `-2-backend`, `-3-angular-21`, `-4-angular-22`, `-5-audit-ci` (ver §6) |
| **Estado** | Aprovado (2026-12-06) |
| **Âmbito** | Desbloquear os PRs do Dependabot e configurá-lo com grupos; tirar do backend as dependências que não são usadas e atualizar o resto; migrar o frontend para Angular 22 + Storybook 11; acrescentar ao CI um `npm audit --audit-level=high` que bloqueia PRs. |
| **Verificação** | Por projeto: `npm run build`, `npm test`, `npm audit --audit-level=high` (backend também `npm run lint`; frontend também `npm run build-storybook`). Linha de base em §4. Os passos nas definições do GitHub estão em §4.3. |

## 1. Situação

**Alertas no separador *Security and quality* (lidos pela API a 2026-12-06):**

- **Dependabot alerts:** 257 no total — **208 abertos** e **49 `auto_dismissed`** (fechados pelo próprio GitHub por serem de baixo risco, todos de `development`; nenhum foi fechado pelo utilizador, nenhum está `fixed`).
- **Code scanning:** sem nenhuma análise configurada (`404 no analysis found`). **Secret scanning:** desligado. Nenhum dos dois tem alertas.

Abertos, por projeto e âmbito:

| Projeto | Âmbito | Crítica | Alta | Moderada | Baixa | Total |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| backend | runtime | 2 | 23 | 24 | 6 | 55 |
| backend | development | 2 | 4 | 4 | 1 | 11 |
| frontend | runtime | 1 | 11 | 9 | 0 | 21 |
| frontend | development | 7 | 50 | 53 | 11 | 121 |
| **Total** | | **12** | **88** | **90** | **18** | **208** |

Os `auto_dismissed` (49) são de `brace-expansion`, `browserslist`, `@modelcontextprotocol/sdk`, `body-parser` 1.x, `fast-uri`, `glob`, `hono`, `http-proxy-middleware`, `ip-address`, `nanoid`, `pacote`, `tar`, `undici`, `websocket-driver`, `ws` e `zod` — todos transitivos de ferramentas de build/dev, e desaparecem com as mesmas atualizações que corrigem os abertos.

**`npm audit` hoje** (mesmos lockfiles): backend 46 (3 críticas, 7 altas; só runtime: 17, 2 críticas, 6 altas); frontend 65 (9 críticas, 32 altas; só runtime: 9, 1 crítica, 6 altas). Todas têm correção sem major **exceto**:

- `@storybook/angular` 10 → `@storybook/builder-webpack5` → `webpack-dev-middleware@6.1.3` (**alta**, path traversal no dev server). A correção é o Storybook 11, que exige `@angular/*` `>=21.0.0 <23.0.0`.
- moderadas sem correção na linha atual (não bloqueiam com `--audit-level=high`): backend `swagger-jsdoc@6.2.8` → `glob@7.1.6`/`minimatch@3`; `ts-jest` → `babel-plugin-istanbul` → `test-exclude@6` → `glob@7`; frontend `@compodoc/compodoc@2.0.0` → `i18next@26.3.3`.

**Pull requests do Dependabot.** Desde hoje (2026-12-06) o Dependabot abre PRs: #100–#109 são *version updates* (`build(deps)…`, do `.github/dependabot.yml`) e #111–#115 são *security updates* (`chore(deps)…`; os *Dependabot security updates* estão `enabled` nas definições). **Nenhum pode ser merged**: todos falham dois checks obrigatórios da `develop`:

- `check-branch-name` ([`.github/workflows/branch-guard.yml:25`](../../../../.github/workflows/branch-guard.yml)) só aceita `^(feature|fix|refactor|docs|style|test|build|ci|chore|perf|revert)/.+`, e o Dependabot usa `dependabot/npm_and_yarn/...`;
- `validate-title` ([`.github/workflows/pr-title.yml:27`](../../../../.github/workflows/pr-title.yml)) exige `subjectPattern: ^(?![A-Z]).+$`, e o Dependabot escreve sempre "Bump …" com maiúscula.

Vários dos PRs de versão são majors que não queremos isolados (#105 `@angular/cli` 22, #102 `@storybook/addon-onboarding` 11, #109 `@swimlane/ngx-charts` 25, #108 `zone.js` 0.16, #100 `globals` 17).

**Evidência:**

- [`backend/package.json`](../../../../backend/package.json) — 14 dependências de runtime **sem nenhum import** em `backend/src` nem nos ficheiros de configuração (verificado com uma pesquisa por `'<nome>'`/`"<nome>"` em `src/**/*.ts` e nos ficheiros da raiz do backend): `@types/multer`, `agenda`, `agendash`, `argon2`, `celebrate`, `event-dispatch`, `express-jwt`, `fast-xml-parser`, `lodash`, `moment`, `moment-timezone`, `morgan`, `multer`, `node-fetch`. Vêm do primeiro commit (`72b1ede`, template) e de `8c77c7d` (importação de CSV do Notion, já removida). São a origem de boa parte dos alertas de runtime: `agenda` → `mongodb` → `@aws-sdk/*` e `socks` → `ip-address`; `agendash` → `express@4` → `body-parser@1`/`proxy-addr`; `celebrate` → `joi`. O bloco `overrides` de `lodash` existe só por causa do `celebrate`.
- [`frontend/package.json`](../../../../frontend/package.json) — `@angular/*` `^20.3.0` (instalado 20.3.25; o Angular 20 saiu do LTS em novembro de 2026), `storybook`/`@storybook/*` `^10.4.6`, `@swimlane/ngx-charts` `^23.1.0` (peer `@angular/*` 18–20), `zone.js` `~0.15.0`, `typescript` `~5.9.2`.
- `frontend`: `karma@6.4.4`, `karma-jasmine@5.1.0`, `jasmine-core@5.1.2`, `karma-chrome-launcher@3.2.0`, `karma-jasmine-html-reporter@2.1.0`, `karma-coverage@2.2.1` e `@types/jasmine@5.1.15` estão instalados mas **não estão no `package.json`** (`npm ls` mostra-os como `extraneous`; é a falha já registada no B0001). [`karma.conf.js`](../../../../frontend/karma.conf.js) e `angular.json` (`@angular/build:karma`) precisam deles. Ao regenerar o lockfile, desaparecem e `npm test` deixa de correr.
- [`.github/workflows/node.js.yml`](../../../../.github/workflows/node.js.yml) — corre só em push/PR para `main`, faz `npm ci` + `npm run build`; nenhum passo de segurança.
- Proteção de branches: `main` exige `CodeRabbit`, `validate-title`, `GitGuardian Security Checks`, `check-branch-name`, `check-source-into-main`, `Vercel`, `Vercel Preview Comments`; `develop` exige os mesmos menos `check-source-into-main`. Nenhum check de dependências.
- Requisitos do Angular 22 (`npm view`): `@angular/compiler-cli@22` pede `typescript >=6.0 <6.1`; `@angular/core@22` pede Node `^22.22.3 || ^24.15.0 || >=26.0.0` e `zone.js ~0.15.0 || ~0.16.0`. Node local 22.23.2; CI `22.x`; Dockerfiles `node:22-alpine`. `@angular/build@22` continua a suportar Karma (peer `karma ^6.4.0`). `@storybook/angular@11` pede `@angular/*` `>=21.0.0 <23.0.0`. `@swimlane/ngx-charts@25.0.4` pede `@angular/*` `^21.2.0 || ^22.0.0`.
- Sem hooks de commit (sem `.husky/`, `.githooks/`, `.pre-commit-config.yaml`, `core.hooksPath` vazio).

**Inventário:**

- **A.** `branch-guard.yml`: `check-branch-name` aceita também `dependabot/...`.
- **B.** `pr-title.yml`: `validate-title` não corre em PRs do `dependabot[bot]`.
- **C.** `dependabot.yml`: grupos (Angular, Storybook, produção, desenvolvimento) e `ignore` dos majors e das versões que o Angular fixa.
- **D.** Backend: remover as 14 dependências não usadas e o `overrides` do `lodash`.
- **E.** Backend: `npm audit fix` (sem `--force`) e atualizar `typeorm`, `express`, `swagger-jsdoc` dentro do major atual; zero altas/críticas no `npm audit`.
- **F.** Frontend: declarar no `package.json` as dependências de teste do Karma que hoje estão `extraneous`.
- **G.** Frontend: Angular 20 → 21 (`ng update`), `@angular/cdk` 21, `@swimlane/ngx-charts` 25, Storybook 10 → 11.
- **H.** Frontend: Angular 21 → 22 (`ng update`), TypeScript 6.0, `zone.js` 0.16; zero altas/críticas no `npm audit`.
- **I.** CI: job `audit` com `npm audit --audit-level=high` em backend e frontend, em push/PR para `main` e `develop`.
- **J.** Documentação: secção *CI* do `CLAUDE.md` e linha do índice dos bugfixes.
- **K.** Passos manuais no GitHub (não são código, ver §4.3): fechar os PRs #100–#115 do Dependabot, tornar `audit (backend)`/`audit (frontend)` checks obrigatórios, fazer *dismiss* justificado do que ficar sem correção, confirmar o primeiro PR do Dependabot verde.

**Escala:** 208 alertas abertos + 49 `auto_dismissed`; 15 PRs do Dependabot abertos; 4 workflows/configs do GitHub, 2 `package.json` + 2 lockfiles, 2 saltos de major do Angular e 1 do Storybook, 1 secção do `CLAUDE.md`.

## 2. Resultado pretendido

`npm audit --audit-level=high` não reporta nada no `backend/` nem no `frontend/` (dependências de desenvolvimento incluídas); não há alertas altos nem críticos abertos no Dependabot; um PR para `develop` ou `main` que introduza uma vulnerabilidade alta ou crítica falha o check `audit (backend)` ou `audit (frontend)`, que é obrigatório. O frontend corre em Angular 22.3 com Storybook 11, e a app, os testes Karma e o Storybook funcionam como antes. Os PRs do Dependabot passam os checks de branch e de título, chegam agrupados (um por grupo) e sem majors do Angular/Storybook, e podem ser merged depois de o `audit` e a build passarem.

**Decisões:**

- **O `audit` conta as dependências de desenvolvimento** (decidido com o utilizador): `npm audit --audit-level=high`, sem `--omit=dev`. Os críticos de dev (`cross-spawn`, `shell-quote`, `piscina`, `storybook`) correm nas máquinas de dev e no CI.
- **Storybook: migrar para Angular 22 + Storybook 11** (decidido com o utilizador), em vez de um `override` de `webpack-dev-middleware` ou de um *dismiss*.
- **Angular 22** (decidido com o utilizador), em dois PRs (20 → 21 → 22), porque o `ng update` só sobe um major de cada vez e cada salto tem de ser testável sozinho. O Storybook 11 entra no PR do Angular 21 (já é suportado a partir do 21).
- **PRs do Dependabot: o título é saltado, o branch é aceite** (decidido com o utilizador): `validate-title` ganha `if: github.event.pull_request.user.login != 'dependabot[bot]'` ao nível do job (um job saltado conta como passado num check obrigatório); `check-branch-name` aceita `dependabot/.+`. A regra continua igual para os PRs do utilizador.
- **Fechar os 15 PRs abertos do Dependabot e reconfigurar** (decidido com o utilizador): as atualizações deste bugfix cobrem os de segurança, e os de versão voltam agrupados com a configuração nova.
- **Remover as dependências do backend que não são usadas em vez de as atualizar.** A issue pedia para atualizar `multer`, `morgan`, `moment` e `fast-xml-parser`, mas nenhuma é importada. Remover tira de vez a superfície (`mongodb`, `@aws-sdk/*`, `express@4`, `joi`…) e as 5 dependências diretas com alertas passam a 1 (`typeorm`).
- **`@types/express-session` fica** (é usado em `src/types/express-session.d.ts`); a mudança dele para `devDependencies` fica fora (não é vulnerabilidade).
- **Karma mantém-se** como test runner. Se o `ng update` do 21 ou do 22 propuser migrar para Vitest, responder que não. As dependências do Karma passam a estar declaradas (item F) com as versões já instaladas.
- **Moderadas sem correção na linha atual ficam** (`swagger-jsdoc`→`glob@7`, `ts-jest`→`test-exclude`, `@compodoc/compodoc`→`i18next`): não bloqueiam o critério de aceitação; depois do merge, o alerta correspondente leva *dismiss* com a justificação de §4.3.
- **O CI passa a correr também em `develop`** (push e PR), para que os PRs do Dependabot — que vão para `develop` — sejam construídos e auditados antes do merge.
- **`npm audit` sem `npm ci`**: lê só o lockfile, por isso o job `audit` não instala nada e demora segundos.
- **Ignorar no Dependabot**: majors de `@angular/*`, `@angular-devkit/*`, `storybook`, `@storybook/*`, `@swimlane/ngx-charts` e `typescript` (este também em minor, porque o Angular 22 fixa `>=6.0 <6.1`); `zone.js` em minor (no 0.x um minor pode partir). As subidas de major passam a ser decididas à mão.

**Alternativas rejeitadas:**

- *`overrides` de `webpack-dev-middleware` ^7 dentro do `@storybook/builder-webpack5`* — rejeitado pelo utilizador; força um major que o Storybook 10 não testou.
- *`npm audit --omit=dev`* — rejeitado pelo utilizador; deixava passar críticos de dev.
- *Aceitar "Bump" no `subjectPattern`* — mudava a regra para todos os autores.
- *Atualizar `multer`/`morgan`/`moment`/`fast-xml-parser`* — atualizar pacotes que nada usa mantém a superfície e o trabalho futuro de os manter.
- *Migrar 20 → 22 num só PR* — o `ng update` não salta majors, e um PR com dois saltos não pode ser testado a meio.
- *Ativar já CodeQL / secret scanning* — não é pedido pela issue (ver §7).

## 3. Implementação

Sem hooks de commit no repo. Fases pequenas e um commit por fase.

### PR 1 — Dependabot desbloqueado e agrupado (itens A, B, C, J-índice)

1. **[`.github/workflows/branch-guard.yml`](../../../../.github/workflows/branch-guard.yml)** (alterado), job `check-branch-name`:
   - linha `pattern=...` passa a `pattern='^((feature|fix|refactor|docs|style|test|build|ci|chore|perf|revert)/.+|dependabot/.+)$'`;
   - a mensagem de erro `echo "Prefixos aceites: ..."` passa a `echo "Prefixos aceites: feature, fix, refactor, docs, style, test, build, ci, chore, perf, revert (e dependabot/ para os PRs do Dependabot)"`.
   - O job `check-source-into-main` não muda (o Dependabot só abre PRs para `develop`).
2. **[`.github/workflows/pr-title.yml`](../../../../.github/workflows/pr-title.yml)** (alterado), job `validate-title`: acrescentar, logo a seguir a `runs-on: ubuntu-latest`, a linha `if: github.event.pull_request.user.login != 'dependabot[bot]'` com o comentário na linha anterior `# Os PRs do Dependabot usam "Bump ..." com maiúscula; o título deles não é validado.` Nada mais muda.
3. **[`.github/dependabot.yml`](../../../../.github/dependabot.yml)** (alterado) — substituir o conteúdo por exatamente:

   ```yaml
   version: 2
   updates:
     # Verifica atualizações no Backend
     - package-ecosystem: "npm"
       directory: "/backend"
       schedule:
         interval: "weekly"
       open-pull-requests-limit: 5
       groups:
         backend-producao:
           dependency-type: "production"
           update-types: ["minor", "patch"]
         backend-desenvolvimento:
           dependency-type: "development"
           update-types: ["minor", "patch"]

     # Verifica atualizações no Frontend
     - package-ecosystem: "npm"
       directory: "/frontend"
       schedule:
         interval: "weekly"
       open-pull-requests-limit: 5
       groups:
         angular:
           patterns: ["@angular/*", "@angular-devkit/*"]
           update-types: ["minor", "patch"]
         storybook:
           patterns: ["storybook", "@storybook/*"]
           update-types: ["minor", "patch"]
         frontend-producao:
           dependency-type: "production"
           update-types: ["minor", "patch"]
         frontend-desenvolvimento:
           dependency-type: "development"
           update-types: ["minor", "patch"]
       ignore:
         # Majors do Angular, do Storybook e das libs presas ao Angular são subidos à mão (ng update)
         - dependency-name: "@angular/*"
           update-types: ["version-update:semver-major"]
         - dependency-name: "@angular-devkit/*"
           update-types: ["version-update:semver-major"]
         - dependency-name: "storybook"
           update-types: ["version-update:semver-major"]
         - dependency-name: "@storybook/*"
           update-types: ["version-update:semver-major"]
         - dependency-name: "@swimlane/ngx-charts"
           update-types: ["version-update:semver-major"]
         # O Angular fixa o TypeScript num minor (22.x: >=6.0 <6.1)
         - dependency-name: "typescript"
           update-types: ["version-update:semver-major", "version-update:semver-minor"]
         # zone.js está em 0.x: um minor pode partir
         - dependency-name: "zone.js"
           update-types: ["version-update:semver-major", "version-update:semver-minor"]
   ```

   Um pacote cabe no primeiro grupo cujo padrão o apanha (por isso `angular` e `storybook` vêm antes dos grupos por tipo).
4. **Registos** — este `README.md` entra neste PR; [`docs/changes/bugfixes/README.md`](../README.md) ganha a linha do B0019 com estado `Em curso (PR 1 de 5)`, data 2026-12-06, branch `fix/vulnerabilidades-dependencias-1-dependabot`, itens em aberto `PRs 2–5 por fazer`. `RESULT-PR1.md` na pasta do registo.

### PR 2 — Backend sem dependências não usadas nem vulnerabilidades (itens D, E)

Tudo em `backend/`. Ficheiros: `backend/package.json`, `backend/package-lock.json` (gerado).

1. **Remover as não usadas:** antes de remover, repetir a verificação: para cada nome, `git grep -n -e "'<nome>" -e "\"<nome>" -- backend/src backend/*.js backend/*.json ':!backend/package*.json'` tem de dar zero linhas; se algum der resultado, parar e reportar. Depois, `npm uninstall @types/multer agenda agendash argon2 celebrate event-dispatch express-jwt fast-xml-parser lodash moment moment-timezone morgan multer node-fetch`, e apagar o bloco `"overrides"` inteiro do `package.json` (só tinha `lodash`). Se `@types/lodash` (dev) ficar sem uso, remover também com `npm uninstall @types/lodash`; idem `@types/morgan`. Confirmar com o mesmo `git grep`.
2. **Atualizar dentro do major:** `npm install typeorm@^0.3.31 express@^5.3.0 swagger-jsdoc@^6.3.0` (o range no `package.json` passa a esses mínimos), depois `npm audit fix` **sem** `--force`. Nunca `--force` (faria o downgrade de `swagger-jsdoc` para 1.2.1 e de `ts-jest` para 27).
3. **Se depois do passo 2 sobrar alguma alta ou crítica** no `npm audit --audit-level=high`: acrescentar ao `package.json` um bloco `"overrides"` com o pacote transitivo na versão corrigida que o `npm audit` indica (ex.: `"cross-spawn": "^7.1.2"`), só para esse pacote, e repetir `npm install`. Se a versão corrigida for um major diferente do que a dependência pai pede, parar e reportar em vez de forçar.
4. **Gate** (§4.1). As moderadas que ficarem são listadas no RESULT com a cadeia de dependências (`npm ls <pacote>`).

Sem código de aplicação alterado e sem testes novos: nenhum ficheiro de `src/` importa o que é removido; a prova é a build, os 19 suites Jest e o arranque.

### PR 3 — Frontend em Angular 21 + Storybook 11 (itens F, G)

Tudo em `frontend/`. Cada passo num commit.

1. **Declarar as dependências do Karma** (antes de mexer em versões, para o `npm test` continuar a correr): `npm install -D karma@~6.4.4 karma-jasmine@~5.1.0 jasmine-core@~5.1.2 karma-chrome-launcher@~3.2.0 karma-jasmine-html-reporter@~2.1.0 karma-coverage@~2.2.1 @types/jasmine@~5.1.15`. `npm test` tem de dar o mesmo resultado da linha de base.
2. **Angular 21:** `npx ng update @angular/core@21 @angular/cli@21` (com `--allow-dirty` só se o `ng update` recusar por causa do passo anterior por commitar). Aceitar as migrações automáticas obrigatórias. Às opcionais: **não** migrar Karma para Vitest; **não** passar para zoneless (manter `provideZoneChangeDetection` em [`app.config.ts`](../../../../frontend/src/app/app.config.ts)); as restantes opcionais também não. Depois `npx ng update @angular/cdk@21`. Confirmar que `@angular-devkit/architect`, `@angular-devkit/core`, `@angular-devkit/build-angular`, `@angular/build`, `@angular/ssr` e `@angular/platform-browser-dynamic` ficaram em 21.x (`0.21xx.x` para o `architect`); os que o `ng update` não subiu sobem com `npm install -D <pacote>@^21` (ou `@^0.2102.0` para o `architect`).
3. **ngx-charts:** `npm install @swimlane/ngx-charts@^25.0.4`. O único uso é em [`features/estatisticas/components/estatisticas.component.ts`](../../../../frontend/src/app/features/estatisticas/components/estatisticas.component.ts) (e o `.html`/`.css` desse componente); se a build acusar API removida, parar e reportar.
4. **Storybook 11:** `npx storybook@11 upgrade` (sobe `storybook`, `@storybook/angular`, `@storybook/addon-a11y`, `@storybook/addon-docs`, `@storybook/addon-onboarding` para 11.x e corre as automigrações). Aceitar as automigrações que só mexem em `.storybook/` e no `package.json`; se alguma propuser alterar `*.stories.ts` ou `angular.json` para além dos builders `@storybook/angular:*`, aplicar e listar no RESULT. Se o `upgrade` não for possível sem `--force` de peers, parar e reportar.
5. `npm audit fix` (sem `--force`).
6. **Gate** (§4.1) e o *How to test* do PR 3.

### PR 4 — Frontend em Angular 22 (item H)

Depende do PR 3 merged (parte do `package.json` em Angular 21).

1. `npx ng update @angular/core@22 @angular/cli@22`, com as mesmas regras do PR 3 passo 2 (sem Vitest, sem zoneless, opcionais não). O `ng update` sobe o `typescript` para `~6.0.x`; confirmar no `package.json` (`typescript` aparece em `dependencies` e em `devDependencies`: os dois ficam iguais, `~6.0.x`). Depois `npx ng update @angular/cdk@22` e confirmar os `@angular-devkit/*`/`@angular/build`/`@angular/ssr` em 22.x (`0.22xx.x` para o `architect`), como no PR 3.
2. `npm install zone.js@~0.16.3`.
3. Se o TypeScript 6 der erros que as migrações do `ng update` não resolveram (opções de `tsconfig` descontinuadas ou tipos), parar e reportar com a mensagem exata — não alterar `tsconfig*.json` por iniciativa própria.
4. Se o Storybook 11 já instalado avisar de versão (`npx storybook@11 upgrade` mostra que há patch mais recente), subir para o último 11.x.
5. `npm audit fix` (sem `--force`); se sobrar alta/crítica, a mesma regra de `overrides` do PR 2 passo 3.
6. **Gate** (§4.1) e o *How to test* do PR 4.

### PR 5 (fecho) — Audit no CI e registos finais (itens I, J)

Depende dos PRs 1–4 merged (antes disso o `audit` falharia).

1. **[`.github/workflows/node.js.yml`](../../../../.github/workflows/node.js.yml)** (alterado):
   - `on.push.branches` e `on.pull_request.branches` passam de `[ "main" ]` a `[ "main", "develop" ]`;
   - acrescentar, depois do job `build`, o job:

   ```yaml
     audit:
       name: audit (${{ matrix.projeto }})
       runs-on: ubuntu-latest
       strategy:
         fail-fast: false
         matrix:
           projeto: [backend, frontend]
       steps:
       - uses: actions/checkout@v4

       - name: Use Node.js 22.x
         uses: actions/setup-node@v4
         with:
           node-version: 22.x

       # Lê só o package-lock.json (sem npm ci). Falha com vulnerabilidades altas ou críticas, dev incluídas.
       - name: npm audit (${{ matrix.projeto }})
         working-directory: ./${{ matrix.projeto }}
         run: npm audit --audit-level=high
   ```

   Os nomes dos checks ficam `audit (backend)` e `audit (frontend)`.
2. **[`CLAUDE.md`](../../../../CLAUDE.md)** (alterado), secção `### CI`: substituir o parágrafo que está por baixo do título por exatamente este (em inglês, como o resto do `CLAUDE.md`):

   ```markdown
   GitHub Actions (`.github/workflows/node.js.yml`) runs on push/PR to `main` and `develop`: job `build` does `npm ci` + `npm run build` for both backend and frontend; job `audit` (checks `audit (backend)` / `audit (frontend)`, required on both branches) runs `npm audit --audit-level=high` on each lockfile, dev dependencies included, and fails on high/critical vulnerabilities. It does **not** run the test suites — don't assume CI is a safety net for test regressions. Dependabot (`.github/dependabot.yml`) opens grouped weekly PRs against `develop` and ignores majors of Angular/Storybook/ngx-charts and minors of TypeScript/zone.js — those are upgraded by hand with `ng update`.
   ```

   Na secção do frontend, onde diz `Angular 20`, passar a `Angular 22`, e `Storybook 10` a `Storybook 11`.
3. **Índice** [`docs/changes/bugfixes/README.md`](../README.md): a linha do B0019 passa a `Implementado`, liga os 5 `RESULT-PR<n>.md`, e os itens em aberto resumem o §2 dos RESULT e os passos manuais de §4.3 que faltem.
4. `RESULT-PR5.md`, com a saída final de `npm audit` (todos os níveis) nos dois projetos: cada moderada/baixa que reste, com a cadeia `npm ls` e a justificação para o *dismiss*.

## 4. Verificação

### 4.1 Gate por PR

| Projeto | Comandos | Passa quando |
| :--- | :--- | :--- |
| backend | `npm ci && npm run build && npm test && npm run lint && npm audit --audit-level=high` | build sem erros; 22 suites / 213 testes a passar (ou mais, nunca menos); lint com 51 erros ou menos; `audit` com exit 0 |
| frontend | `npm ci && npm run build && npm test && npm run build-storybook && npm audit --audit-level=high` | build e build-storybook sem erros; 26 testes Karma a passar (ou mais); `audit` com exit 0 (no PR 3 basta não haver críticas nem a alta de `webpack-dev-middleware`; exit 0 é obrigatório no PR 4) |

`npm ci` primeiro, para provar que o lockfile novo instala de raiz e que nada depende de pacotes `extraneous`.

**Linha de base** (medida em `develop` @ `3154ffc`, 2026-12-06, antes de qualquer alteração, com o `node_modules` local):

| Comando | Resultado |
| :--- | :--- |
| backend `npm run build` | OK |
| backend `npm test` | 22 suites, 213 testes, todos a passar — **só com `npm test -- --runInBand`** nesta máquina; com os workers em paralelo, os workers do Jest ficam sem memória (`Jest worker ran out of memory and crashed`, `UNKNOWN: unknown error, read`) e as suites falham sem nenhum teste falhado. Se isso acontecer, repetir com `--runInBand`; não é uma regressão. |
| backend `npm run lint` | **já falha**: 58 problemas, 51 erros (46 `@typescript-eslint/no-explicit-any`, 3 `no-unused-vars`, 1 `no-namespace`, 1 outro) e 7 avisos. Passa quando não há erros **novos** (51 ou menos). |
| backend `npm audit --audit-level=high` | falha: 46 (3 críticas, 7 altas) |
| frontend `npm run build` | OK, sem avisos |
| frontend `npm test` | 26 testes Karma, todos a passar (ChromeHeadless) |
| frontend `npm run build-storybook` | **não obtida**: o processo parou a 92% (`TerserPlugin`) sem nenhuma mensagem de erro e com o código 127, provavelmente por falta de memória (a mesma máquina deixou os workers do Jest sem memória). O agente do PR 3 corre-o **antes** da primeira alteração e regista o resultado no RESULT como linha de base. Se continuar a falhar assim, fecha os outros processos `node` e tenta outra vez. |
| frontend `npm audit --audit-level=high` | falha: 65 (9 críticas, 32 altas) |

### 4.2 How to test, por PR

**PR 1.** Depois do merge em `develop`: num dos PRs abertos do Dependabot (ex.: #111), comentar `@dependabot rebase`; os checks `check-branch-name` e `validate-title` passam a verde (o segundo como *skipped*). Num PR teu, um título com maiúscula depois de `tipo:` continua a falhar o `validate-title`. No separador *Insights → Dependency graph → Dependabot*, a verificação de `/backend` e `/frontend` que corre depois do merge não mostra erro de configuração (o GitHub só lê o `dependabot.yml` do branch por defeito, por isso este passo só pode ser feito depois do merge). Antes do merge, o agente confirma só que o ficheiro é YAML válido, com `python -c "import sys,yaml;yaml.safe_load(open(sys.argv[1]))" .github/dependabot.yml` se o PyYAML existir; se não existir, regista no RESULT que não foi validado.

**PR 2.** `cd backend && npm ci && npm run build && npm test && npm audit --audit-level=high` (exit 0). `npm run dev` com o `.env` local: o servidor arranca, `GET http://localhost:3000/api/health` ([`Health.ts:27`](../../../../backend/src/api/routes/Health.ts)) responde 200, `/api-docs` abre o Swagger, login e listagem de transações funcionam na app.

**PR 3.** `cd frontend && npm ci && npm run build && npm test && npm run build-storybook`. `npx ng version` mostra Angular 21.x. `npm start` (com o backend a correr): login, dashboard, transações (criar/editar/listar com filtros), estatísticas (gráficos do `ngx-charts` e o card de métricas), seletor de banco e sidebar funcionam. `npm run storybook`: abre, as stories de `shared/components` renderizam e o painel a11y aparece. `npm audit --audit-level=high` já não lista `webpack-dev-middleware`, `storybook` nem críticos.

**PR 4.** O mesmo do PR 3, com `npx ng version` a mostrar Angular 22.x e TypeScript 6.0.x, e `npm audit --audit-level=high` com exit 0. Também `npm run build` seguido de `npm run serve:ssr:frontend` e abrir `http://localhost:4000`: a página é servida por SSR sem erros na consola do servidor.

**PR 5.** No próprio PR: os checks `audit (backend)` e `audit (frontend)` aparecem e passam. Prova negativa (num branch descartável, não commitado no PR): `cd backend && npm install multer@2.0.2` e abrir um PR de teste para `develop` → `audit (backend)` falha; fechar o PR e apagar o branch.

### 4.3 Passos manuais no GitHub (item K)

Não são feitos pelo agente que implementa; ficam para depois dos merges indicados, com o OK do utilizador.

1. **Depois do PR 1 merged:** fechar #100–#109 e #111–#115 com o comentário `Fechado pelo B0019 (#93): as atualizações de segurança são feitas nesse bugfix e o dependabot.yml passou a agrupar as atualizações; os próximos PRs do Dependabot chegam agrupados.` (`gh pr close <n> --comment "..."`).
2. **Depois do PR 5 merged:** acrescentar `audit (backend)` e `audit (frontend)` aos checks obrigatórios de `main` e `develop` (`gh api -X POST repos/DiogoMMP/Poupa-me/branches/<branch>/protection/required_status_checks/contexts -f "contexts[]=audit (backend)" -f "contexts[]=audit (frontend)"`).
3. **Depois do PR 5 merged:** no separador *Security and quality → Dependabot*, confirmar zero alertas altos/críticos abertos; aos que restem sem correção (moderados listados no `RESULT-PR5.md`), fazer *dismiss* com o motivo `tolerable_risk` e a justificação do RESULT.
4. **Na semana seguinte:** confirmar que o Dependabot abriu pelo menos um PR agrupado, com todos os checks a verde (incluindo `audit`).

## 5. Riscos

- **O `ng update` 20 → 21 ou 21 → 22 parte a app em runtime sem partir a build** (mudanças de comportamento no router, hydration, forms). *Validação:* o *How to test* dos PRs 3 e 4 percorre os ecrãs principais em `npm start` e o SSR no PR 4; os testes Karma correm.
- **O TypeScript 6 rejeita opções de `tsconfig` ou tipos** que o `ng update` não migra. *Validação:* PR 4 passo 3 — parar e reportar em vez de improvisar.
- **O Storybook 11 muda a configuração ou rebenta stories.** *Validação:* `npm run build-storybook` no gate e `npm run storybook` no *How to test*.
- **`@swimlane/ngx-charts` 25 muda a API dos gráficos das estatísticas.** *Validação:* build + abrir Estatísticas no *How to test* do PR 3.
- **Remover uma dependência que é carregada de forma indireta** (string dinâmica, `require` em config). *Validação:* o `git grep` do PR 2 passo 1 cobre `src/` e os ficheiros de configuração; `npm run build`, `npm test` e o arranque com `npm run dev` provam o resto.
- **Os Dependabot PRs continuarem bloqueados pelo `CodeRabbit`**, que aparece como *skipping* nos PRs de bots e é check obrigatório. *Validação:* no *How to test* do PR 1, depois do rebase de um PR do Dependabot, `gh pr view <n> --json mergeStateStatus` não pode dar `BLOCKED`; se der, fica registado no RESULT do PR 1 como ponto a decidir (desligar a obrigatoriedade do CodeRabbit para bots ou configurar o CodeRabbit para rever PRs de bots).
- **O job `audit` começar a falhar sozinho quando sai uma advisory nova**, sem nenhuma alteração no PR. É o comportamento pretendido, mas bloqueia PRs sem relação. *Validação:* nenhuma automática; o RESULT do PR 5 deixa escrito que a resposta é atualizar a dependência ou, se não houver correção, um *dismiss* + `overrides`.
- **Node do deploy abaixo do que o Angular 22 pede** (`^22.22.3`). *Validação:* o *How to test* do PR 4 inclui o deploy de preview do Vercel no próprio PR (check `Vercel` verde); o Docker usa `node:22-alpine` (última 22.x).
- **Lockfiles regenerados trazem atualizações não relacionadas.** *Validação:* o RESULT de cada PR lista as dependências diretas que mudaram de versão (`git diff package.json`).

## 6. Plano de entrega — PRs

| PR | Funcionalidade | Branch | Base | §3 / inventário | Linhas revisáveis (est.) | Ficheiros | Depende de | Vaga |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | PRs do Dependabot passam os checks e chegam agrupados | `fix/vulnerabilidades-dependencias-1-dependabot` | `develop` | PR 1 / A, B, C, J (índice) | ~70 (+ este README) | `.github/workflows/branch-guard.yml`, `.github/workflows/pr-title.yml`, `.github/dependabot.yml`, `docs/changes/bugfixes/README.md`, `docs/changes/bugfixes/B0019-…/README.md`, `RESULT-PR1.md` | — | 1 |
| 2 | Backend sem dependências mortas e sem altas/críticas | `fix/vulnerabilidades-dependencias-2-backend` | `develop` | PR 2 / D, E | ~40 (`package.json`; lockfile excluído) | `backend/package.json`, `backend/package-lock.json`, `RESULT-PR2.md` | — | 1 |
| 3 | Frontend em Angular 21 + Storybook 11, testes Karma declarados | `fix/vulnerabilidades-dependencias-3-angular-21` | `develop` | PR 3 / F, G | ~60–250 (depende das migrações do `ng update`; lockfile excluído) | `frontend/package.json`, `frontend/package-lock.json`, `frontend/angular.json`, `frontend/.storybook/*`, ficheiros de `frontend/src` que as migrações alterem, `RESULT-PR3.md` | — | 1 |
| 4 | Frontend em Angular 22 / TS 6, sem altas/críticas | `fix/vulnerabilidades-dependencias-4-angular-22` | `develop` | PR 4 / H | ~40–200 (idem) | os mesmos de `frontend/` do PR 3, `RESULT-PR4.md` | 3 | 2 |
| 5 (fecho) | CI bloqueia vulnerabilidades altas/críticas | `fix/vulnerabilidades-dependencias-5-audit-ci` | `develop` | PR 5 / I, J | ~40 | `.github/workflows/node.js.yml`, `CLAUDE.md`, `docs/changes/bugfixes/README.md`, `RESULT-PR5.md` | 1, 2, 3, 4 | 3 |

Na vaga 1, os PRs 1, 2 e 3 não partilham ficheiros (o índice só é tocado pelo PR 1; cada RESULT é um ficheiro próprio). Os PRs 3 e 4 são tamanhos estimados com intervalo porque o volume vem das migrações automáticas do `ng update`, que não se conhecem antes de correr; o PR 4 não pode ser cortado mais (um salto de major do Angular é a unidade mínima testável).

**Commits dentro de cada PR:**

- PR 1: (1) `branch-guard.yml`; (2) `pr-title.yml`; (3) `dependabot.yml`; (4) registos.
- PR 2: (1) remoção das não usadas + `overrides` apagado; (2) atualizações + `npm audit fix` (+ `overrides` novos se precisos); (3) RESULT.
- PR 3: (1) dependências Karma; (2) `ng update` core/cli 21; (3) cdk 21 + devkit; (4) ngx-charts 25; (5) Storybook 11; (6) `npm audit fix`; (7) RESULT.
- PR 4: (1) `ng update` core/cli 22 (+ TS 6); (2) cdk 22 + devkit; (3) zone.js 0.16; (4) `npm audit fix`; (5) RESULT.
- PR 5: (1) `node.js.yml`; (2) `CLAUDE.md`; (3) índice + RESULT.

## 7. Fora de âmbito / passagem

- **Code scanning (CodeQL) e secret scanning** estão desligados no repositório. Não são pedidos pela issue #93; ficam para uma issue à parte (o GitGuardian já cobre segredos nos PRs).
- **Correr os testes no CI** (`npm test` nos dois projetos) — continua fora, como hoje; issue à parte se se quiser.
- **Tornar o job `build` obrigatório** na proteção de branches — só o `audit` é pedido.
- **Mover `@types/express-session` para `devDependencies`** e limpar outras dependências de dev não usadas (ex.: `nodemon`, `chai`, `sinon`, `ts-node`) — não são vulnerabilidades altas; arrumação para outra altura.
- **Migrar Karma → Vitest** e **zoneless** — mudanças de arquitetura de testes/runtime, não de segurança.
- **As moderadas sem correção** (`swagger-jsdoc`, `ts-jest`, `@compodoc/compodoc`) — *dismiss* justificado em §4.3; trocar `swagger-jsdoc` ou o `compodoc` por alternativas fica para quando houver motivo.
