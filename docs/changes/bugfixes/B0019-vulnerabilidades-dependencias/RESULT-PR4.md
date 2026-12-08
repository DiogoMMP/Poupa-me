# B0019 — Resultado do PR 4: frontend em Angular 22 / TypeScript 6, sem altas nem críticas

| | |
| :--- | :--- |
| **Tipo** | Bugfix (issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | 4 de 5 — branch `fix/vulnerabilidades-dependencias-4-angular-22` (base: `develop` @ `e862f9a`, depois do merge dos PRs 1–3) |
| **Estado** | Implementado: todos os passos de §3 PR 4 feitos; gate de §4.1 cumprido; os três pontos de §2 decididos pelo utilizador; *How to test* no browser feito em 2026-12-08 (§4) |
| **Build** | `npm run build` OK, sem avisos (linha de base em Angular 21, depois de `npm ci`: OK, sem avisos). Corrido com `CI=1` (ver §3) |
| **Testes** | `npm test`: 26 testes Karma, todos a passar (`TOTAL: 26 SUCCESS`; linha de base em Angular 21: 26/26). Nenhum teste novo (alterações só de dependências e de migrações automáticas) |
| **Storybook** | `npm run build-storybook` OK (`Storybook build completed successfully`). Linha de base: não corrida de novo neste PR (a do PR 3, em Angular 21, foi OK) |
| **Audit** | `npm audit --audit-level=high`: **exit 0** — 9 moderadas, 0 altas, 0 críticas, 0 baixas. Linha de base (Angular 21, depois de `npm ci`): exit 1, 23 (1 crítica, 3 altas, 19 moderadas) |
| **Lint** | O frontend não tem script de lint |
| **Commits** | 3 iniciais, feitos no fim e não um por passo (ver §3): `a370567` `build(frontend)` (dependências, configuração e migrações fora dos componentes), `c778a82` `refactor(frontend)` (`ChangeDetectionStrategy.Eager` nos componentes) e `4852915` `docs(changes)` (este RESULT e o índice); depois da análise ao diff, um `build(frontend)` de limpeza e um `docs(changes)` que corrige este RESULT (§3) |

## 1. O que foi fechado

- **H.** Angular 21.2 → 22.3: `@angular/*` 22.3.2; `@angular/cli`, `@angular/build`, `@angular/ssr`, `@angular-devkit/build-angular`, `@angular-devkit/core` 22.3.0; `@angular-devkit/architect` 0.2203.0 — todos subidos pelo próprio `ng update`, nenhum precisou de `npm install` à parte. `@angular/cdk` 22.3.2. `typescript` `~6.0.3` (instalado 6.0.3) em `dependencies` **e** em `devDependencies` (ver §3). `zone.js` `~0.16.3` (instalado 0.16.3). Storybook continua em 11.0.2, que é o último 11.x publicado (passo 4 sem nada a fazer). `@swimlane/ngx-charts` continua em 25.0.4. `npx ng version` mostra `Angular CLI: 22.3.0`, `Angular: 22.3.2`, TypeScript 6.0.3, zone.js 0.16.3. Fechado.
- **A crítica e as 3 altas que o PR 3 deixou** (ver `RESULT-PR3.md` §2):
  - `websocket-driver` (crítica) e `sockjs` (alta): desapareceram — o `@angular-devkit/build-angular` 22.3.0 traz `webpack-dev-server` 6.1.0, que já não usa `sockjs`. `npm ls websocket-driver sockjs` → `(empty)`.
  - `tar` (alta): **desapareceu por completo**, não ficou em 8.x. O `@angular/cli` 22.3.0 deixou de depender de `pacote` (dependências: `zod`, `yargs`, `listr2`, `semver`, `jsonc-parser`, `npm-package-arg`, `@inquirer/prompts`, `@schematics/angular`, `@angular-devkit/*`, `@modelcontextprotocol/server`, `parse5-html-rewriting-stream`, `@listr2/prompt-adapter-inquirer`), e nada mais no lockfile puxa `tar` nem `node-gyp`. `npm ls tar` → `frontend@1.0.0 … └── (empty)`; `npm ls pacote node-gyp` → `(empty)`; o `package-lock.json` não tem nenhuma entrada `node_modules/tar`. O requisito "confirmar que o `tar` fica em 8.x" fica cumprido no sentido mais forte: não há `tar` instalado.
  - `http-proxy-middleware` (alta, GHSA-hvp5-3mrg-q5hg): o `@angular-devkit/build-angular` 22.3.0 fixa a versão exata `4.2.1`, que continua no intervalo vulnerável (`4.0.0-beta.0 - 4.2.1`); o `npm audit fix` não a resolveu. Fechada com um `overrides` `"http-proxy-middleware": "^4.2.2"` (regra do PR 2 passo 3: mesmo major 4.x que o pai pede, por isso não houve motivo para parar). `npm ls http-proxy-middleware` → `@angular-devkit/build-angular@22.3.0 → http-proxy-middleware@4.2.2` e `webpack-dev-server@6.1.0 → http-proxy-middleware@4.2.2 deduped` (o `webpack-dev-server` pede `^4.1.1`).

Dependências diretas que mudaram de versão (`git diff frontend/package.json`):

| Pacote | Antes | Depois | Origem |
| :--- | :--- | :--- | :--- |
| `@angular/animations`, `common`, `compiler`, `core`, `forms`, `platform-browser`, `platform-server`, `router` | ^21.2.27 | ^22.3.2 | `ng update` |
| `@angular/compiler-cli`, `@angular/platform-browser-dynamic` (dev) | ^21.2.27 | ^22.3.2 | `ng update` |
| `@angular/ssr` | ^21.2.32 | ^22.3.0 | `ng update` |
| `@angular/cli`, `@angular/build`, `@angular-devkit/build-angular`, `@angular-devkit/core` (dev) | ^21.2.32 | ^22.3.0 | `ng update` |
| `@angular-devkit/architect` (dev) | ^0.2102.32 | ^0.2203.0 | `ng update` |
| `@angular/cdk` | ^21.2.14 | ^22.3.2 | `ng update @angular/cdk@22` |
| `typescript` (`dependencies` e `devDependencies`) | ~5.9.2 | ~6.0.3 | `ng update` (+ reposição em `devDependencies`, ver §3) |
| `zone.js` | ~0.15.0 | ~0.16.3 | `npm install zone.js@~0.16.3` |
| `@types/node` (dev) | ^20.17.19 | ^26.6.11 | `ng update` (não pedido pelo plano, ver §2) |
| `istanbul-lib-instrument` (dev) | — | ^6.0.3 (novo) | migração obrigatória do `@angular/cli` 22 (ver §3) |
| `overrides.http-proxy-middleware` | — | ^4.2.2 (novo) | passo 5, regra do PR 2 passo 3 |

As restantes (`@swimlane/ngx-charts`, Storybook, Karma, `rxjs`, `express`, `react`…) ficaram iguais. O `npm audit fix` não alterou o `package.json`.

## 2. Pontos a decidir

- **O servidor SSR do Angular 22 responde `400 Bad Request` a qualquer pedido enquanto não houver `allowedHosts` configurado.** Com `npm run serve:ssr:frontend` e `curl http://localhost:4000/`, a resposta foi `400` com o corpo `Header "host" with value "localhost:4000" is not allowed.` e na consola do servidor `ERROR: Bad Request ("http://localhost:4000/"). … see https://angular.dev/best-practices/security#preventing-server-side-request-forgery-ssrf`. No Angular 21.2 a mesma situação só escrevia o erro e **caía para CSR** (o `@angular/ssr@21.2.32` dizia `Falling back to client side rendering. This will become a 400 Bad Request in a future major version.`); no 22 passou a ser 400. Com `NG_ALLOWED_HOSTS=localhost` no ambiente (sem alterar nada no repositório) o servidor responde normalmente (§5). Não alterei `angular.json` nem `src/server.ts` por iniciativa própria: o plano não o prevê. **Consequência operacional:** o deploy de produção no Vercel não usa este servidor (o `vercel.json` serve `dist/frontend/browser` estático com rewrite para `index.csr.html`) e o contentor Docker usa `ng serve`, por isso nada em produção nem no Docker muda; só quem correr `npm run serve:ssr:frontend` (ou um deploy Node futuro) recebe 400 em todas as rotas. Opções: (a) acrescentar `"security": { "allowedHosts": ["localhost"] }` (mais os domínios reais, se algum dia houver deploy Node) às `options` do alvo `build` no `angular.json`; (b) documentar `NG_ALLOWED_HOSTS` como variável obrigatória desse servidor; (c) deixar como está, já que o servidor não é usado.
  **Decidido pelo utilizador (2026-12-06): `security.allowedHosts: ["localhost"]` nas opções de build do `angular.json`.** Feito depois do RESULT do agente: `npm run build` OK e `npm run serve:ssr:frontend` sem variáveis de ambiente responde `/` → 302 para `/dashboard`, `/auth/entrar` → 200 e `/dashboard` → 200, sem erros na consola do servidor.
- **`trustProxyHeaders` acrescentado ao `src/server.ts` pela migração obrigatória** do `@angular/cli` 22, com o comentário `// TODO: This is a security-sensitive option. Remove if not needed.` e o valor `['x-forwarded-host', 'x-forwarded-proto']` (mantém o comportamento do 21, que confiava nesses cabeçalhos por omissão). Ficou como a migração o escreveu. **Consequência operacional:** nenhuma enquanto o servidor SSR não for usado em produção (ponto anterior); se for, decidir se fica (atrás de um proxy que os define) ou sai (servidor exposto diretamente, onde um cliente podia forjar o `Host`).
  **Decidido pelo utilizador (2026-12-06): fica como a migração deixou**, com o comentário do Angular; mantém o comportamento do Angular 21 e só importa se o servidor SSR for para deploy.
- **`@types/node` subiu de ^20.17.19 para ^26.6.11** pelo próprio `ng update` (não é pedido pelo plano). O runtime continua Node 22 (local 22.23.2, CI `22.x`, Docker `node:22-alpine`); os tipos do Node 26 podem declarar APIs que o Node 22 não tem. Build, testes e Storybook passam. **Consequência operacional:** só afeta a verificação de tipos do `src/server.ts`/`main.server.ts`; se se quiser alinhar com o runtime, `npm install -D @types/node@^22` (não feito, para não sair do que o `ng update` decidiu).
  **Decidido pelo utilizador (2026-12-06): fica `^26.6.11`.**

## 3. Desvios ao plano aprovado

- **`typescript` reposto em `devDependencies`.** O plano diz que o `typescript` aparece nos dois blocos e que os dois ficam iguais `~6.0.x`. O `ng update @angular/core@22 @angular/cli@22` atualizou o de `dependencies` para `~6.0.3` mas **apagou** a entrada de `devDependencies` (e tirou o `\n` final do `package.json`). Voltei a pôr `"typescript": "~6.0.3"` em `devDependencies` e o `\n` final, à mão, antes do `ng update @angular/cdk@22`. O `package-lock.json` regista `~6.0.3` nos dois blocos.
- **`zone.js` com `~` em vez de `^`.** `npm install zone.js@~0.16.3` gravou `"zone.js": "^0.16.3"` (o prefixo por omissão do npm). Passei para `~0.16.3`, que é o que o plano escreve e o que o `dependabot.yml` pressupõe (no 0.x um minor pode partir), e corri `npm install` para o lockfile ficar igual.
- **`overrides` de `http-proxy-middleware`** — previsto pelo passo 5 (regra do PR 2 passo 3), não é desvio; fica registado porque é o único `overrides` acrescentado (ver §1).
- **Migrações obrigatórias do `@angular/core` 22 que mexeram em `src/` e na configuração:**
  1. "Adds `ChangeDetectionStrategy.Eager` to all components" — 33 ficheiros: `changeDetection: ChangeDetectionStrategy.Eager` (e o import) em todos os componentes que não declaravam estratégia, porque no Angular 22 a estratégia por omissão passou a ser `OnPush`; `Eager` mantém o comportamento do 21. Os 23 componentes que já tinham `OnPush` não mudaram. Inclui `src/stories/icon.stories.ts` (componente de catálogo de ícones).
  2. "Adds withNoIncrementalHydration() opt out to provideClientHydration()" — `src/app/app.config.ts`: `provideClientHydration(withEventReplay(), withNoIncrementalHydration())`, para manter o comportamento anterior ao 22.
  3. "Disables the 'nullishCoalescingNotNullable & optionalChainNotNullable extended diagnostics" — `tsconfig.app.json` e `tsconfig.spec.json` ganham `angularCompilerOptions.extendedDiagnostics.checks` com os dois diagnósticos a `suppress`. Foi a migração que alterou os `tsconfig*.json`, não eu; o TypeScript 6 não deu nenhum erro (passo 3 do plano sem nada a reportar).
  4. Sem alterações: "Adds the required third argument to canMatch callsites", "Adds 'withXhr' to 'provideHttpClient'…", "Migrate broken duplicate outputs", "Wraps optional chaining expressions in $safeNavigationMigration()", "Adds 'strictTemplates: false' in tsconfig.json when not set".
- **Migrações obrigatórias do `@angular/cli` 22:** (1) "Add 'istanbul-lib-instrument' to 'devDependencies' if Karma unit testing is used" — acrescentou `istanbul-lib-instrument ^6.0.3`; (2) "Add 'trustProxyHeaders' configuration to 'AngularNodeAppEngine'" — `src/server.ts` (ver §2); (3) "Update the angular workspace configuration" — sem alterações (`angular.json` igual).
- **3 commits em vez dos 5 do plano** (core/cli 22; cdk; zone.js; `npm audit fix`; RESULT): o trabalho foi feito sem commits e o `package-lock.json` junta os passos 1–5, por isso ficou um `build(frontend)` com as dependências e a configuração, um `refactor(frontend)` com o `ChangeDetectionStrategy.Eager` nos componentes e um `docs(changes)`.
- **Limpeza depois da análise ao diff:** o `allowedHosts` do `angular.json` passou a um elemento por linha, como o resto do ficheiro; o `frontend/Dockerfile` instala o `@angular/cli@22` em vez do `@21` (a linha não tem efeito nos scripts, que usam o `ng` local, mas ficava desatualizada).
- **Migrações opcionais recusadas** (o `ng update` em modo não interativo não as aplica; não corri nenhuma): `@angular/cli` `migrate-karma-to-vitest`, `use-application-builder`, `use-library-builder`. O `ng update` não propôs zoneless; `provideZoneChangeDetection` continua em `app.config.ts` e `main.ts`. `ng update @angular/cdk@22`: migração "Updates the Angular CDK to v22" sem alterações.
- **Comandos corridos com `CI=1`** (desliga a cache persistente do Angular; a máquina está curta de memória, ver `RESULT-PR3.md` §3): `npm run build`, `npm test`, `npm run build-storybook`, `npx ng update`, `npx ng version`. Não altera nada no repositório. O `ng update @angular/cdk@22` levou `--allow-dirty` (o passo 1 estava por commitar); o primeiro `ng update` correu com a árvore limpa.

## 4. Por verificar

- **`npm start` com o backend e `npm run storybook` no browser** — feito depois do RESULT do agente (2026-12-08), com o `ng serve` deste worktree na porta 4201 contra o backend e o Postgres do Docker, sessão de Admin. Igual ao PR 3: dashboard, Estatísticas (donut e gráfico de linha do `ngx-charts`), bancos, contas, categorias, transações (lista; formulário de saída com seletor de data, sugestão de categoria ao sair da descrição e dropdowns; formulário de edição preenchido), despesas recorrentes, editar regra (campos condicionais da despesa anual, seletor de emoji). Nada foi gravado. Na consola só aparece o `NG05105 @animationState` do gráfico de linha, que já existia na `develop` (ver `RESULT-PR3.md` §4), e nenhum erro novo da change detection `Eager`. A lista de transações mostra menos linhas do que no PR 3 por causa do filtro "Este Mês" (outro dia); a API devolve o mesmo número que a lista mostra. Storybook 11 (porta 6007): a story `Shared/TransacaoItem/Despesa` renderiza e o painel Accessibility dá 0 violações.
- **SSR "renderizado no servidor"** — o *How to test* pede que a página seja servida por SSR. O `src/app/app.routes.server.ts` deste projeto põe todas as rotas em `RenderMode.Client` (`path: '**'`), por isso o servidor Node devolve a *shell* CSR (`<app-root></app-root>` vazio) e não HTML renderizado; é o comportamento já existente, não deste PR. O que foi verificado: o servidor arranca, serve as rotas com 200 quando o host é permitido e não escreve erros (§5); sem `allowedHosts`, 400 (§2).
- **Deploy de preview do Vercel** (risco "Node do deploy abaixo do que o Angular 22 pede", §5 do README) — só aparece no PR; o check `Vercel` tem de ficar verde.
- **Cypress e2e** — não corrido (precisa da app a correr).
- **Linha de base do `build-storybook` em Angular 21** — não repetida neste worktree para poupar memória; a comparação possível é com o `RESULT-PR3.md` §5 (mesmos avisos: `No story files found for the specified pattern: src/**/*.mdx` e os `... is part of the TypeScript compilation but it's unused`, aqui 164 linhas).

## 5. Como correr a verificação

- `cd frontend && npm ci` — instala de raiz a partir do lockfile novo. Visto: OK; `npm ls` (só o nível de topo) sem nenhum `extraneous`, `invalid` nem `missing`. O `npm ls --all` sai com 1: 77 linhas `invalid` de *peers* — os plugins do Babel 8 içados para a raiz pedem `@babel/core ^8`, mas o da raiz é o 7.29.7 que o `istanbul-lib-instrument` 6 e o `karma-coverage` precisam (cada pacote do Angular traz o seu `@babel/core` 8.1.0), e o `@angular-devkit/core` 22 tem um *peer* opcional `chokidar ^6` com o 4.0.3 na raiz. Funciona (build, Karma e Storybook passam); rever quando o Karma passar a Vitest. Avisos de `deprecated` novos do Angular 22: `@angular/animations@22.3.2` ("Use `animate.enter` and `animate.leave` instead") e `@angular/platform-browser-dynamic@22.3.2` ("Use `@angular/platform-browser` instead") — não bloqueiam; ficam para quando se quiser tirar essas dependências.
- `npm run build` — build de produção + bundle de servidor em Angular 22 / TypeScript 6. Visto: `Application bundle generation complete.`, sem avisos nem erros de TypeScript. Nesta máquina com `CI=1`.
- `npm test` — 26 specs Karma em ChromeHeadless. Visto: `TOTAL: 26 SUCCESS`.
- `npm run build-storybook` — Storybook 11.0.2 (`@storybook/angular`, webpack) + Compodoc. Visto: `Storybook build completed successfully`; avisos iguais aos do PR 3 (ver §4).
- `npm audit --audit-level=high` — visto: **exit 0**, `9 moderate severity vulnerabilities` (`{ info: 0, low: 0, moderate: 9, high: 0, critical: 0, total: 9 }`).
- `npm ls tar` — visto: `frontend@1.0.0 …` `└── (empty)` (ver §1).
- `npx ng version` — visto: `Angular CLI: 22.3.0`, `Angular: 22.3.2`, Node 22.23.2, `typescript 6.0.3 (~6.0.3)`, `zone.js 0.16.3 (~0.16.3)`, `@angular/cdk 22.3.2`, `@angular-devkit/architect 0.2203.0`, `@angular-devkit/build-angular`/`core`, `@angular/build`, `@angular/ssr` 22.3.0.
- SSR: `npm run build` seguido de `npm run serve:ssr:frontend` → `Node Express server listening on http://localhost:4000`; antes da decisão de §2, `curl http://localhost:4000/` → **400** (`Header "host" with value "localhost:4000" is not allowed.`, e o mesmo `ERROR: Bad Request` na consola do servidor; ver §2). Com `NG_ALLOWED_HOSTS=localhost node dist/frontend/server/server.mjs`: `/` → 302 para `/dashboard`; `/auth/entrar` → 200 (14 053 bytes, a *shell* CSR com `<app-root></app-root>`); `/dashboard` → 200 (14 469 bytes); a consola do servidor só mostrou a linha de arranque, sem erros. Os dois servidores foram parados no fim.
- SSR depois de `security.allowedHosts: ["localhost"]` no `angular.json` (§2): `npm run build` e `npm run serve:ssr:frontend` sem variáveis de ambiente → `/` 302 para `/dashboard`, `/auth/entrar` 200, `/dashboard` 200, sem erros na consola do servidor.

Moderadas que ficam (não bloqueiam; para o RESULT do PR 5, com a justificação do *dismiss*):

| Pacote | Cadeia (`npm ls`) | Correção |
| :--- | :--- | :--- |
| `terser@5.51.2` (GHSA-6jpm-p5cq-9q44) — e por isso `@angular-devkit/build-angular` aparece como moderada | `@angular-devkit/build-angular@22.3.0` → `terser@5.51.2` (fixado); também `@angular/build@22.3.0` → `vite@8.3.8` → `terser` e `@storybook/builder-webpack5@11.0.2` → `terser-webpack-plugin@5.6.1` → `terser`, deduplicados | só com `--force` (o `npm audit` propõe *downgrade* para `@angular-devkit/build-angular@21.2.32`) |
| `i18next@26.3.3` (GHSA-6jcc-5g8w-32mx) | `@compodoc/compodoc@2.0.0` → `i18next` | só com `--force` (downgrade para `@compodoc/compodoc@1.1.3`); já previsto no README |
| `minimatch@9.0.9` (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) | `@storybook/builder-webpack5@11.0.2` → `fork-ts-checker-webpack-plugin@9.2.4` → `minimatch@9.0.9` | o `npm audit` diz "fix available via `npm audit fix`", mas o `npm audit fix` não a aplicou |
| `glob@7.2.3` (GHSA-c6wh-w8c3-cv3g) — e `rimraf@3.0.2`, `karma` | `karma@6.4.4` → `glob@7.2.3`; `karma@6.4.4` → `rimraf@3.0.2` → `glob` | sem correção |

## 6. Inventário de alterações

Por passo de §3 PR 4:

1. **`ng update` core/cli 22 (+ TS 6):** `frontend/package.json` — alterado (incluindo a reposição do `typescript` em `devDependencies`, ver §3); `frontend/package-lock.json` — alterado; `frontend/tsconfig.app.json` — alterado (migração); `frontend/tsconfig.spec.json` — alterado (migração); `frontend/src/server.ts` — alterado (`trustProxyHeaders`); `frontend/src/app/app.config.ts` — alterado (`withNoIncrementalHydration`); `frontend/src/stories/icon.stories.ts` — alterado (`Eager`); e os seguintes de `frontend/src/app/`, todos alterados pela migração `ChangeDetectionStrategy.Eager`:
   - `app.ts`
   - `features/bancos/components/criar/bancos-criar.component.ts`
   - `features/bancos/components/editar/bancos-editar.component.ts`
   - `features/bancos/components/listar/bancos-listar.component.ts`
   - `features/cartoes-credito/components/criar/cartoes-credito-criar.component.ts`
   - `features/cartoes-credito/components/editar/cartoes-credito-editar.component.ts`
   - `features/cartoes-credito/components/listar/cartoes-credito-listar.component.ts`
   - `features/cartoes-credito/components/pagar/cartoes-credito-pagar.component.ts`
   - `features/categorias/components/criar/categorias-criar.component.ts`
   - `features/categorias/components/editar/categorias-editar.component.ts`
   - `features/categorias/components/grupos-criar/grupos-criar.component.ts`
   - `features/categorias/components/grupos-editar/grupos-editar.component.ts`
   - `features/categorias/components/listar/categorias-listar.component.ts`
   - `features/contas/components/criar/contas-criar.component.ts`
   - `features/contas/components/editar/contas-editar.component.ts`
   - `features/contas/components/listar/contas-listar.component.ts`
   - `features/despesas-recorrentes/components/editar-regra/despesas-recorrentes-editar-regra.component.ts`
   - `features/despesas-recorrentes/components/editar-transacao/transacoes-editar.component.ts`
   - `features/despesas-recorrentes/components/gerar-transacao/despesas-recorrentes-gerar-transacao.component.ts`
   - `features/despesas-recorrentes/components/listar-regras/despesas-recorrentes-listar-regras.component.ts`
   - `features/despesas-recorrentes/components/listar/despesas-recorrentes-listar.component.ts`
   - `features/despesas-recorrentes/components/nova-regra/despesas-recorrentes-nova-regra.component.ts`
   - `features/perfil/components/perfil.component.ts`
   - `features/transacoes/components/criar-credito/transacoes-criar-credito.component.ts`
   - `features/transacoes/components/criar-entradas/transacoes-criar-entradas.component.ts`
   - `features/transacoes/components/criar-reembolso/transacoes-criar-reembolso.component.ts`
   - `features/transacoes/components/criar-saidas/transacoes-criar-saidas.component.ts`
   - `features/transacoes/components/editar/transacoes-editar.component.ts`
   - `features/transacoes/components/listar/transacoes-listar.component.ts`
   - `features/utilizadores/components/listar/utilizadores-listar.component.ts`
   - `layout/notification/notifications.component.ts`
   - `shared/components/confirm-dialog/confirm-dialog.component.ts`
2. **cdk 22 + devkit** (os `@angular-devkit/*`, `@angular/build` e `@angular/ssr` já tinham subido no passo 1; aqui só o `@angular/cdk`, migração sem alterações): `frontend/package.json` — alterado; `frontend/package-lock.json` — alterado.
3. **zone.js 0.16:** `frontend/package.json` — alterado; `frontend/package-lock.json` — alterado.
4. **Storybook:** sem alterações (11.0.2 já é o último 11.x).
5. **`npm audit fix` + `overrides`:** `frontend/package-lock.json` — alterado; `frontend/package.json` — alterado (`overrides.http-proxy-middleware`).
6. **Registos:** `docs/changes/bugfixes/B0019-vulnerabilidades-dependencias/RESULT-PR4.md` — novo; `docs/changes/bugfixes/README.md` — alterado (linha do B0019).

`angular.json` não mudou com o `ng update`. Fora dos passos do plano: `frontend/angular.json` — alterado por decisão do utilizador (§2, `security.allowedHosts`); `frontend/Dockerfile` — alterado na limpeza depois da análise (§3). Os commits estão descritos no topo e em §3.
