# B0019 — Resultado do PR 3: frontend em Angular 21 + Storybook 11, testes Karma declarados

| | |
| :--- | :--- |
| **Tipo** | Bugfix (issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | 3 de 5 — branch `fix/vulnerabilidades-dependencias-3-angular-21` (base: `develop` @ `eb4621d`, depois do merge dos PRs 1 e 2; linha de base medida em `3154ffc`) |
| **Estado** | Parcialmente implementado: todos os passos de §3 PR 3 feitos; o critério do `audit` de §4.1 para o PR 3 ("não haver críticas") **não é cumprido** — fica 1 crítica (`websocket-driver`, ver §2), aceite pelo utilizador até ao PR 4 |
| **Build** | `npm run build` OK, sem avisos (linha de base: OK, sem avisos). Corrido com `CI=1` (ver §3) |
| **Testes** | `npm test`: 26 testes Karma, todos a passar (linha de base depois de `npm ci`: **não corre**, `Cannot find module 'karma'`; linha de base do README com o `node_modules` antigo: 26/26). Nenhum teste novo (alterações só de dependências e de migrações automáticas) |
| **Storybook** | `npm run build-storybook` OK (`Storybook build completed successfully`). Linha de base: **não obtida**, ver §4 |
| **Audit** | `npm audit --audit-level=high`: exit 1 — 23 (1 crítica, 3 altas, 19 moderadas). Linha de base: 65 (9 críticas, 32 altas, 20 moderadas, 4 baixas). Já não aparecem `webpack-dev-middleware` nem `storybook` |
| **Lint** | O frontend não tem script de lint |
| **Commits** | 5: `7bcc2e6` build(frontend) (passos 1, 3–6 e as dependências do passo 2), `aaad772` refactor(frontend) (migração de `src/` do passo 2), `937a400` docs(changes) (este RESULT e o índice) e, depois da análise ao diff, um `refactor(frontend)` de limpeza e um `docs(changes)` que corrige este RESULT (ver §3) |

## 1. O que foi fechado

- **F.** Dependências de teste do Karma declaradas em `devDependencies` com as versões que estavam instaladas como `extraneous`: `karma ~6.4.4`, `karma-jasmine ~5.1.0`, `jasmine-core ~5.1.2`, `karma-chrome-launcher ~3.2.0`, `karma-jasmine-html-reporter ~2.1.0`, `karma-coverage ~2.2.1`, `@types/jasmine ~5.1.15`. Confirmado que o problema era real: depois de `npm ci` no lockfile de `develop`, `npm test` falhava com `Cannot find module 'karma'`; depois do passo 1, 26/26. Fechado.
- **G.** Angular 20.3 → 21.2 (`@angular/*` 21.2.27, `@angular/cli`/`@angular/build`/`@angular/ssr`/`@angular-devkit/build-angular`/`@angular-devkit/core` 21.2.32, `@angular-devkit/architect` 0.2102.32 — todos subidos pelo próprio `ng update`, nenhum precisou de `npm install` à parte), `@angular/cdk` 21.2.14, `@swimlane/ngx-charts` 25.0.4, `storybook`/`@storybook/angular`/`@storybook/addon-a11y`/`@storybook/addon-docs`/`@storybook/addon-onboarding` 11.0.2. `npx ng version` mostra Angular 21.2.27. `webpack-dev-middleware` do Storybook passou de 6.1.3 para 8.7.1 (via `@storybook/builder-webpack5@11`). Fechado, com o ponto de §2 sobre o `audit`.

Dependências diretas que mudaram de versão (`git diff frontend/package.json`): as 16 `@angular/*`/`@angular-devkit/*` acima, `@angular/cdk` ^20.2.14 → ^21.2.14, `@swimlane/ngx-charts` ^23.1.0 → ^25.0.4, os 5 pacotes do Storybook ^10.4.6 → ^11.0.2, e as 7 do Karma acrescentadas. `typescript` (~5.9.2), `zone.js` (~0.15.0), `rxjs`, `express` e as restantes ficaram iguais. O `npm audit fix` só mexeu em transitivas do lockfile (`body-parser`, `brace-expansion`, `fast-uri`, `follow-redirects`, `handlebars`, `js-yaml`, `minimatch`, `postcss-selector-parser`, `proxy-addr`, `serialize-javascript`, `source-map-js`, entre outras).

## 2. Pontos a decidir

- **Fica 1 crítica no `npm audit` do PR 3, e o §4.1 diz que no PR 3 não pode haver críticas.** É `websocket-driver@0.7.5` (GHSA-v36f-rjg3-3v46, crítica, e mais 7 altas), cadeia `@angular-devkit/build-angular@21.2.32` → `webpack-dev-server@5.2.6` → `sockjs@0.3.24` → `websocket-driver@^0.7.4`. O 21.2.32 é o último 21.x e fixa `webpack-dev-server` 5.2.6; a correção (`websocket-driver` ≥0.8.3) só chega com `@angular-devkit/build-angular@22.3.0` (`webpack-dev-server` 6.1.0), ou seja, no PR 4. O PR 3 não prevê `overrides`, e um `override` de `websocket-driver` para 0.8 sairia do range `^0.7.4` que o `sockjs` pede (no 0.x, um minor é um major) — a regra do PR 2 passo 3 manda parar nesse caso. Não acrescentei nada. **Consequência operacional:** enquanto o PR 4 não for merged, `develop` tem uma crítica de desenvolvimento aberta no Dependabot e no `npm audit` (o `websocket-driver` só está instalado através do `@angular-devkit/build-angular`, cujo dev server nenhum alvo do `angular.json` usa: o `ng serve` usa `@angular/build` com Vite e o Storybook 11 serve com `webpack-dev-middleware`; não vai para a build de produção). Como o job `audit` só entra no PR 5, nada bloqueia no CI. **Decidido pelo utilizador (2026-12-06): o PR 3 é aceite assim, sem `override`; o PR 4 (Angular 22) fecha a crítica e as 3 altas (`websocket-driver`, `sockjs`, `http-proxy-middleware`, `tar`), e tem de confirmar que o `tar` fica em 8.x.**
- **As outras 3 altas que ficam** (permitidas no PR 3 pelo §4.1, mas a registar para o PR 4): `http-proxy-middleware@3.0.7` (GHSA-hvp5-3mrg-q5hg) e `sockjs` pela mesma cadeia do `@angular-devkit/build-angular` 21, corrigidas com o 22.3.0; `tar@7.5.24` via `@angular/cli@21.2.32` → `pacote@21.5.1` (e `node-gyp@12.4.0`), cuja correção é `tar` 8 (major) — o `npm audit` diz que há correção, mas o `npm audit fix` sem `--force` não a aplicou. **Consequência operacional:** o PR 4 tem de confirmar que o `@angular/cli` 22 traz um `pacote` com `tar` 8; se não trouxer, o `audit` do PR 4 falha nesta alta e cai na regra de `overrides` do PR 2 passo 3.

## 3. Desvios ao plano aprovado

- **Passos 3 e 4 por ordem inversa (ngx-charts antes do cdk).** `npx ng update @angular/cdk@21` recusou: `Package "@swimlane/ngx-charts" has an incompatible peer dependency to "@angular/cdk" (requires "18.x || 19.x || 20.x", would install "21.2.14")`. O `ngx-charts` 25 pede `@angular/cdk ^21.2.0 || ^22.0.0`, por isso nenhuma das duas ordens é coerente a meio, mas instalar primeiro `@swimlane/ngx-charts@^25.0.4` (o `.npmrc` tem `legacy-peer-deps=true`) deixa o `ng update @angular/cdk@21` passar sem `--force`. O estado final é o que o plano pedia. O commit do ngx-charts, sozinho, tem `npm ls` a acusar `@angular/cdk@20.2.14 invalid` até ao commit do cdk; build e testes não foram corridos nesse estado intermédio, só depois do cdk.
- **`karma.conf.js` foi apagado pela migração obrigatória do `@angular/cli` 21** ("Remove any karma configuration files that only contain the default content"), e o `angular.json` perdeu `"karmaConfig": "karma.conf.js"`. O README (§1) dizia que o `karma.conf.js` era preciso; o Angular 21 usa a mesma configuração por omissão. `npm test` corre as 26 specs sem ele.
- **Migrações obrigatórias do `@angular/core` 21 que mexeram em `src/`:** (1) "Converts the entire application to block control flow syntax" — 68 ficheiros (`*ngIf`/`*ngFor`/`ngSwitch` → `@if`/`@for`/`@switch` em todos os templates, e `CommonModule`/`NgIf`/`NgFor` retirados dos `imports` dos componentes que só os usavam para isso); inclui um ficheiro de stories, `src/stories/icon.stories.ts` (template inline). Não sobra nenhum `*ngIf`/`*ngFor`/`ngSwitch` nos `.html`. (2) "Migrates deprecated bootstrap options to providers" — acrescentou `provideZoneChangeDetection()` em `src/main.ts` e `src/main.server.ts`, porque o Angular 21 passou a ser zoneless por omissão; isto mantém o zone.js, como o plano pede. No `main.ts` fica (numa linha própria): o browser constrói os seus providers sem o `appConfig`, por isso sem ele passava a zoneless. No `main.server.ts` foi retirado na limpeza final: o `config` do servidor junta o `appConfig` (`mergeApplicationConfig`), que já tem `provideZoneChangeDetection({ eventCoalescing: true })`, e o ficheiro volta a ser igual ao da `develop`.
- **Passos agrupados em 3 commits, não um por passo.** O plano pede um commit por passo; o trabalho foi feito sem commits e dividido no fim: um `build(frontend)` com todas as dependências e a configuração (passos 1 e 3–6, mais o `package.json` do passo 2), um `refactor(frontend)` com a migração dos templates (passo 2) e um `docs(changes)`. Separar os passos 3–6 dentro do `package-lock.json` não era possível sem refazer as instalações.
- **Limpeza depois da análise ao diff:** o template inline de `src/stories/icon.stories.ts` voltou à indentação original (a migração tinha deixado um `<div` na coluna 0) e o `main.server.ts` voltou a ser igual ao da `develop` (ver o ponto acima).
- **Migrações opcionais recusadas** (corridas em modo não interativo, que não as aplica): `@angular/cli` `use-application-builder`; `@angular/core` `router-current-navigation`. O `ng update` não propôs Vitest nem zoneless como opcionais.
- **Automigrações do Storybook 11:** detetou `angular-to-angular-vite` e `skills`. `angular-to-angular-vite` é *opt-in* (troca `@storybook/angular` por `@storybook/angular-vite`, Vite + `@analogjs/vite-plugin-angular`, e reescreve os builders no `angular.json`): não foi aplicada, porque o plano pede `@storybook/angular` 11 e o `@storybook/angular@11` (webpack) já corrige a vulnerabilidade (`@storybook/builder-webpack5@11` → `webpack-dev-middleware ^8.3.0`). `skills` (instala skills para agentes de IA e escreve no `AGENTS.md`) foi selecionada pelo `--yes` mas cancelou-se sozinha ("The Storybook skills need @storybook/angular-vite, so they were not installed"); não criou ficheiros. O `upgrade` só alterou `package.json`/`package-lock.json`; `.storybook/` e `angular.json` ficaram iguais. Não precisou de `--force`.
- **Comandos corridos com `CI=1`.** O `npm run build` sem `CI=1` falhou na linha de base com `Error: Not enough space` (código 12) do `lmdb` (a cache persistente da build do Angular): a máquina tem o *commit* de memória quase esgotado (ver §4). Com `CI=1` o Angular desliga a cache persistente e a build passa. O mesmo para `npm test`, `npm run build-storybook` e `npm run storybook`. Não altera nada no repositório.
- **Comandos não interativos:** `npx ng update ... --allow-dirty` (o passo 1 estava por commitar) com `CI=1`; `npx storybook@11 upgrade --yes --disable-telemetry --package-manager npm`, depois de um `--dry-run` para ver as automigrações.

## 4. Por verificar

- **Linha de base do `npm run build-storybook`** — não obtida, outra vez. Três tentativas antes de qualquer alteração: (1) parou a 92% (`TerserPlugin`) sem mensagem, código 127, como no README; (2) em PowerShell, `Fatal process out of memory: Zone`; (3) com `NODE_OPTIONS=--max-old-space-size=6144`, `JavaScript heap out of memory` com o heap em ~72 MB e o próprio PowerShell a cair com `System.OutOfMemoryException`. A causa é a máquina, não o heap: 29 processos `asus_framework` ocupavam ~27 GB de memória *committed* e o `vmmemWSL` ~4,7 GB, com ~7 GB de memória virtual livre. Não fechei esses processos (não são deste trabalho). Depois das alterações, o `build-storybook` passou com `CI=1`, por isso o resultado do PR 3 existe, mas sem comparação com o Storybook 10.
- **`npm start` com o backend** — feito depois da implementação (2026-12-06), com o `ng serve` deste worktree na porta 4201 contra o backend e o Postgres do Docker, sessão de Admin. Sem diferenças em relação à `develop` (porta 4200, mesma base de dados): dashboard, Estatísticas (donut, gráfico de linha do `ngx-charts` 25 e card das métricas da sugestão), bancos, contas, cartões, categorias, transações (listas de contas e cartões, paginação, menu "Nova Transação", formulário de saída com seletor de data, sugestão de categoria ao sair da descrição, dropdowns, formulário de edição preenchido), despesas recorrentes (pendentes/concluídas, lista de regras, nova regra, editar regra com os campos condicionais da despesa anual) e utilizadores. Nada foi gravado. Na consola só aparece o `NG05105: Unexpected synthetic property @animationState` do gráfico de linha do `ngx-charts`, que **também aparece na `develop`** (a app não regista `provideAnimations`/`provideAnimationsAsync`); não é regressão deste PR e o gráfico desenha-se igual. A página de cartões mostra "Não existem cartões para o banco selecionado" nas duas versões (filtra pelo banco selecionado).
- **`npm run storybook` no browser** — feito depois da implementação (porta 6007): as stories renderizam (ex.: `Shared/TransacaoItem`, docs com a tabela de inputs do Compodoc) e o painel Accessibility corre ("No accessibility violations found" na story `Despesa`). Os avisos `Generating documentation with Compodoc: Error during ...` também aparecem no Storybook 10 da `develop` (contentor `poupame_storybook_local`).
- **SSR** (`npm run serve:ssr:frontend`) — não pedido para o PR 3; a build de produção inclui o bundle de servidor e compilou.
- **Cypress e2e** — não corrido (precisa da app a correr).

## 5. Como correr a verificação

- `cd frontend && npm ci` — instala de raiz a partir do lockfile novo; prova que nada depende de pacotes `extraneous` (antes deste PR, era aqui que o Karma desaparecia). Visto: OK (`npm ls` só mostra como `extraneous` `@napi-rs/wasm-runtime` e `@tybys/wasm-util`, dependências opcionais que já estavam no lockfile de `develop`).
- `npm run build` — build de produção + SSR em Angular 21. Visto: OK, sem avisos (`Application bundle generation complete`). Nesta máquina foi preciso `CI=1` (§3).
- `npm test` — 26 specs Karma em ChromeHeadless sem `karma.conf.js`. Visto: `TOTAL: 26 SUCCESS`.
- `npm run build-storybook` — Storybook 11 com `@storybook/angular` (webpack) e Compodoc. Visto: `Storybook build completed successfully`. Avisos do build: `No story files found for the specified pattern: src/**/*.mdx` e vários `... is part of the TypeScript compilation but it's unused` (sem linha de base para comparar).
- `npm audit --audit-level=high` — visto: exit 1, `23 vulnerabilities (19 moderate, 3 high, 1 critical)`; nenhuma entrada de `webpack-dev-middleware` nem de `storybook`. A crítica e as altas estão em §2.
- `npx ng version` — visto: `Angular CLI: 21.2.32`, `Angular: 21.2.27`, TypeScript 5.9.3, zone.js 0.15.1.
- *How to test* do PR 3: `npm start` com o backend e `npm run storybook` no browser foram feitos depois da implementação, ver §4.

Moderadas que ficam (não bloqueiam o PR 3; para o PR 4/PR 5): `@angular-devkit/build-angular`, `webpack-dev-server`, `terser`, `uuid` (cadeia do `@angular-devkit/build-angular` 21, correção no 22.3.0); `@angular/cli`, `pacote`, `npm-packlist`, `ignore-walk`, `minimatch`, `sigstore`, `@sigstore/tuf`, `tuf-js`, `@tufjs/models` (cadeia do `@angular/cli` 21, correção no 22.3.0); `@compodoc/compodoc` → `i18next` (já prevista no README, sem correção na linha atual); `karma` → `glob`/`rimraf` e `fork-ts-checker-webpack-plugin` → `minimatch` (sem correção disponível no `npm audit`).

## 6. Inventário de alterações

Por passo de §3 PR 3, pela ordem em que foram feitos (os commits agrupam-nos, ver §3):

1. **Dependências Karma:** `frontend/package.json` — alterado; `frontend/package-lock.json` — alterado.
2. **`ng update` core/cli 21:** `frontend/package.json` — alterado; `frontend/package-lock.json` — alterado; `frontend/angular.json` — alterado (sai `karmaConfig`); `frontend/karma.conf.js` — apagado; `frontend/src/main.ts` — alterado; `frontend/src/main.server.ts` — alterado pela migração e reposto como na `develop` na limpeza final (§3); `frontend/src/stories/icon.stories.ts` — alterado; e os seguintes de `frontend/src/app/`, todos alterados pela migração de control flow:
   - `features/auth/components/entrar/auth-entrar.component.html` e `.ts`
   - `features/auth/components/registar/auth-registar.component.html` e `.ts`
   - `features/bancos/components/criar/bancos-criar.component.html`
   - `features/bancos/components/editar/bancos-editar.component.html`
   - `features/bancos/components/listar/bancos-listar.component.html`
   - `features/cartoes-credito/components/criar/cartoes-credito-criar.component.html`
   - `features/cartoes-credito/components/editar/cartoes-credito-editar.component.html`
   - `features/cartoes-credito/components/listar/cartoes-credito-listar.component.html`
   - `features/cartoes-credito/components/pagar/cartoes-credito-pagar.component.html`
   - `features/categorias/components/cor-grupo-picker/cor-grupo-picker.component.html` e `.ts`
   - `features/categorias/components/criar/categorias-criar.component.html`
   - `features/categorias/components/editar/categorias-editar.component.html`
   - `features/categorias/components/grupos-criar/grupos-criar.component.html`
   - `features/categorias/components/grupos-editar/grupos-editar.component.html`
   - `features/categorias/components/listar/categorias-listar.component.html`
   - `features/contas/components/criar/contas-criar.component.html`
   - `features/contas/components/editar/contas-editar.component.html`
   - `features/contas/components/listar/contas-listar.component.html`
   - `features/dashboard/dashboard.component.html`
   - `features/despesas-recorrentes/components/editar-regra/despesas-recorrentes-editar-regra.component.html`
   - `features/despesas-recorrentes/components/editar-transacao/transacoes-editar.component.html`
   - `features/despesas-recorrentes/components/gerar-transacao/despesas-recorrentes-gerar-transacao.component.html`
   - `features/despesas-recorrentes/components/listar-regras/despesas-recorrentes-listar-regras.component.html`
   - `features/despesas-recorrentes/components/listar/despesas-recorrentes-listar.component.html`
   - `features/despesas-recorrentes/components/nova-regra/despesas-recorrentes-nova-regra.component.html`
   - `features/estatisticas/components/estatisticas.component.html`
   - `features/not_authorized/not_authorized.component.ts`
   - `features/not_found/not_found.component.ts`
   - `features/perfil/components/perfil.component.html`
   - `features/transacoes/components/criar-credito/transacoes-criar-credito.component.html`
   - `features/transacoes/components/criar-entradas/transacoes-criar-entradas.component.html`
   - `features/transacoes/components/criar-reembolso/transacoes-criar-reembolso.component.html`
   - `features/transacoes/components/criar-saidas/transacoes-criar-saidas.component.html`
   - `features/transacoes/components/editar/transacoes-editar.component.html`
   - `features/transacoes/components/listar/transacoes-listar.component.html`
   - `features/utilizadores/components/listar/utilizadores-listar.component.html`
   - `layout/app-layout.component.html` e `.ts`
   - `layout/footer/footer.component.html` e `.ts`
   - `layout/header/header.component.html` e `.ts`
   - `layout/nav/nav.component.html` e `.ts`
   - `layout/notification/notifications.component.html` e `.ts`
   - `shared/components/button/button.component.html`
   - `shared/components/confirm-dialog/confirm-dialog.component.html` e `.ts`
   - `shared/components/date-picker/date-picker.component.html` e `.ts`
   - `shared/components/entity-card/entity-card.component.html` e `.ts`
   - `shared/components/icon/icon.component.ts`
   - `shared/components/integer-input/integer-input.component.ts`
   - `shared/components/loading-coin/loading-coin.component.html`
   - `shared/components/money-input/money-input.component.ts`
   - `shared/components/nova-transacao-menu/nova-transacao-menu.component.html` e `.ts`
   - `shared/components/pagination/pagination.component.ts`
   - `shared/components/select/select.component.html`
   - `shared/components/sem-valor-section/sem-valor-section.component.html` e `.ts`
   - `shared/components/transacao-item/transacao-item.component.html`
3. **ngx-charts 25** (feito antes do cdk, ver §3): `frontend/package.json` — alterado; `frontend/package-lock.json` — alterado.
4. **cdk 21 + devkit** (os `@angular-devkit/*`, `@angular/build` e `@angular/ssr` já tinham subido no passo 2; aqui só o `@angular/cdk`, migração sem alterações): `frontend/package.json` — alterado; `frontend/package-lock.json` — alterado.
5. **Storybook 11:** `frontend/package.json` — alterado; `frontend/package-lock.json` — alterado.
6. **`npm audit fix`:** `frontend/package-lock.json` — alterado (o `package.json` não mudou).
7. **RESULT:** `docs/changes/bugfixes/B0019-vulnerabilidades-dependencias/RESULT-PR3.md` — novo.

Como nada foi commitado entre passos, o `package.json`/`package-lock.json` final contém os passos 1 e 3–6 juntos; para os separar em commits é preciso reaplicar os comandos pela ordem acima (os ficheiros de `src/`, `angular.json` e `karma.conf.js` são todos do passo 2).
