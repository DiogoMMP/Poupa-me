# B0020 — Resultado do PR 4: backend com `overrides` do `glob`/`minimatch` e `globals` 17

| | |
| :--- | :--- |
| **Tipo** | Bugfix (continua o B0019, issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | 4 de 6 — branch `fix/vulnerabilidades-majors-node-26-4-backend-overrides` (base: `develop` @ `745a7b0`, já com os PRs 1, 1b, 2 e 3) |
| **Estado** | Implementado: fases 4.1–4.3 feitas; a fase 4.2 não teve nada a fazer (o `globals` já estava em `^17.15.0`, §3). O `GET /docs` no Docker foi verificado depois pelo agente principal (§3). Fica por ver os alertas a fechar no separador *Dependabot alerts* depois do merge |
| **Build** | Node `v26.14.0`. backend `npm run build` (`tsc`): passa (linha de base em Node 26, antes de mudar nada: passa) |
| **Lint** | `npm run lint`: 58 problemas, 51 erros, 7 avisos — igual à linha de base |
| **Testes** | `npm test -- --runInBand`: 22 suites, 215 testes a passar (linha de base: 22 suites, 215 testes; o plano diz 213, mas o PR 2 acrescentou 2). Nenhum teste novo |
| **Audit** | backend `npm audit`: `found 0 vulnerabilities` (linha de base: 20 moderadas, todas `glob`/`minimatch`); `--audit-level=high` exit 0 |
| **Commits** | `ffa0160` build(deps) — `overrides` e lockfile; `3f33153` docs(changes) — este RESULT; e o commit de correções depois da revisão (este RESULT) |

## 1. O que foi fechado

- **D.** Backend sem cópias vulneráveis de `glob`/`minimatch`:
  - Fase 4.1 — [`backend/package.json`](../../../../backend/package.json): campo de topo novo `"overrides"` a seguir a `"dependencies"`, com `"glob": "^14.0.8"` e `"minimatch@>=7": "^11.0.11"`, exatamente como no plano. O npm aceitou a chave `minimatch@>=7` sem avisos. `npm install` → `added 1 package, removed 47 packages, changed 8 packages … found 0 vulnerabilities`; instalados `glob@14.0.9` (uma só cópia, na raiz) e `minimatch@11.0.12`. O `minimatch@3.1.5` do ESLint fica, como previsto.
  - Fase 4.2 — `globals` 17: já estava em `^17.15.0` (instalado `17.15.0`), integrado pelo PR #100 do Dependabot; não foi reinstalado (§3). `backend/eslint.config.js:13` continua com `globals: globals.node`.
  - Fase 4.3 — verificação: build, lint, testes e audit em §5; `swagger-jsdoc` com o `glob` 14 gera a mesma especificação OpenAPI que antes (48 *paths*, 69 operações, 37 *schemas*; lista de *paths* igual).

Alertas do Dependabot que este PR deve fechar (mapa do §1 do plano), depois do merge:

| # | Pacote | Cadeia que tinha a versão vulnerável | Depois |
| :--- | :--- | :--- | :--- |
| 232, 65 | `glob` (runtime) | `swagger-jsdoc@6.3.0` → `glob@11.1.0` (a cadeia do `typeorm` já tinha saído no PR 2) | `glob@14.0.9` |
| 229, 63 | `minimatch` (runtime) | `swagger-jsdoc` → `glob@11.1.0` → `minimatch@10.2.6` | `minimatch@11.0.12` |
| 258 | `glob` (dev) | `@jest/reporters`, `jest-config`, `jest-runtime` → `glob@13.0.7`; também `test-exclude@7.0.2` → `glob@10.5.0` | `glob@14.0.9` |

O alerta 1 (`esbuild`) já tinha fechado com o #131 antes do PR 2. As outras cópias de `minimatch` que o `npm audit` contava (`nodemon@3.1.14` → `minimatch@10.2.6`, `test-exclude` → `minimatch@10.2.6`/`9.0.9`) também passam a `11.0.12`.

`npm ls glob minimatch --all`, resumido:

| Quem | Antes | Depois |
| :--- | :--- | :--- |
| `eslint`, `@eslint/config-array`, `@eslint/eslintrc` | `minimatch@3.1.5` | `minimatch@3.1.5` (fora dos alertas e do *override*) |
| `@jest/reporters`, `jest-config`, `jest-runtime` | `glob@13.0.7` → `minimatch@10.2.6` (3 cópias) | `glob@14.0.9` *deduped* |
| `nodemon@3.1.14` | `minimatch@10.2.6` | `minimatch@11.0.12` |
| `swagger-jsdoc@6.3.0` | `glob@11.1.0` → `minimatch@10.2.6` | `glob@14.0.9` → `minimatch@11.0.12` |
| `ts-jest` → `babel-plugin-istanbul` → `test-exclude@7.0.2` | `glob@10.5.0` → `minimatch@9.0.9`; `minimatch@10.2.6` | `glob@14.0.9` *deduped*; `minimatch@11.0.12` |
| `typescript-eslint` → `@typescript-eslint/typescript-estree` | `minimatch@11.0.10` | `minimatch@11.0.12` |

## 2. Pontos a decidir

- **Quando tirar os `overrides`.** O override é global: força o `glob` 14 no `swagger-jsdoc` (que fixa `11.1.0`), no `test-exclude` (`^10.4.1`) e no Jest (`^13.0.6`), e o `minimatch` 11 no `nodemon` e no `test-exclude` (`^10`), fora das versões que declaram. Funciona (a revisão leu e correu cada chamada, e o `npm run test:coverage` passa), mas enquanto existir as correções destes pacotes ficam presas às versões forçadas. Pode sair quando o `swagger-jsdoc`, o Jest/`test-exclude` e o `nodemon` aceitarem `glob` ≥ 14 e `minimatch` ≥ 11 (ver com `npm ls glob minimatch --all` depois de tirar o bloco e `npm audit`). Também: o `glob` 14.0.9 e o `minimatch` 11.0.12 foram publicados a 2026-12-08, o próprio dia do lockfile; a *provenance* (GitHub Actions, aprovada pelo `isaacs`) e as assinaturas do registry foram verificadas.

## 3. Desvios ao plano aprovado

- **Fase 4.2 sem nada a fazer.** O `backend/package.json` de `develop` @ `745a7b0` já tinha `"globals": "^17.15.0"` (o PR #100 do Dependabot foi integrado — *merged* pelo utilizador a 2026-12-08, não fechado pelo Dependabot — antes do PR 2, como o RESULT-PR2 regista); `npm ls globals` → `globals@17.15.0` (mais o `globals@14.0.0` interno do `@eslint/eslintrc`, que não muda). O `npm install -D globals@^17.15.0` do plano não foi corrido, porque não mudava nada. O passo manual 4 do §4.3 do plano (confirmar que o Dependabot fechou o #100) já não se aplica.
- **`GET /docs` verificado fora do Docker.** O plano pede o backend a arrancar no Docker e `GET /docs` com todas as rotas. O `docker compose` constrói a partir do checkout principal, não deste worktree, e arrancar o backend aqui precisa da base de dados e do `.env` (que não foi lido). Em vez disso, um script temporário em `backend/` chamou o `swagger-jsdoc` com o mesmo `apis` da app (`['./src/api/**/*.ts', './src/loaders/express.ts']`, `src/loaders/express.ts:146`; a `definition` mínima, porque só interessam os *paths*), antes e depois da mudança: **48 *paths*, 69 operações, 37 *schemas* nos dois casos, a lista de *paths* igual** (`diff` vazio). Confirmado também que o `glob` que o `swagger-jsdoc` resolve depois da mudança é `node_modules/glob` `14.0.9`. O script foi apagado no fim (ficava no lint com 2 erros `no-undef`, `console`, enquanto existiu; o lint do §5 foi corrido sem ele). **Depois, no Docker:** com o `package.json` e o lockfile deste PR copiados temporariamente para o checkout principal (repostos no fim com `git checkout --`), `docker compose up -d --build -V poupame_db poupame_backend`: no contentor, Node `v26.14.0` e `glob` `14.0.9`; log com `tsc-watch` "Found 0 errors", "TypeORM DataSource has been initialized" e "Server listening on port: 3000"; `GET http://localhost:3000/docs/` → 200, e o `swaggerDoc` servido em `/docs/swagger-ui-init.js` tem os mesmos **48 *paths* e 69 operações**.
- **Linha de base em Node 26 e com 215 testes.** O §4.1 do plano é em Node 22 e com 213 testes; a linha de base deste PR foi tirada neste worktree em Node `v26.14.0`, com `npm ci` do lockfile de `develop` @ `745a7b0`, antes de qualquer mudança: build passa, lint 58 (51/7), 22 suites/215 testes, `npm audit` 20 moderadas (sem a baixa do `esbuild`, que fechou com o #131).
- **Lockfile:** as entradas removidas são as cópias aninhadas do `glob`/`minimatch` e as suas dependências (`swagger-jsdoc/node_modules/{glob,minimatch,jackspeak,path-scurry,lru-cache,…}`, o mesmo dentro de `@jest/reporters`, `jest-config` e `jest-runtime`) e pacotes que só o `glob` ≤ 13 pedia (`jackspeak`, `@isaacs/cliui`, `foreground-child`, `package-json-from-dist`, `@pkgjs/parseargs`, `string-width-cjs`, `wrap-ansi-cjs`, …); entra `glob/node_modules/balanced-match`. Tudo vem do próprio `npm install`; nada foi editado à mão.

## 4. Por verificar

- **Os alertas 232, 65, 229, 63 e 258 fecharem no separador *Dependabot alerts*.** Só acontece depois do merge, quando o GitHub lê o lockfile novo; localmente o `npm audit` já dá 0.
- **`nodemon` com `minimatch@11.0.12`:** nenhum *script* do `package.json` o usa (o `dev` é `tsc-watch`, que arrancou sem erros no Docker, §3); só um uso manual (`npx nodemon …`) o exercitaria.

## 5. Como correr a verificação

Com Node 26 (`node -v` → `v26.14.0`), em `backend/`:

- `rm -rf node_modules && npm ci` — o lockfile novo instala limpo, `found 0 vulnerabilities`.
- `npm run build` — exit 0.
- `npm run lint` — `✖ 58 problems (51 errors, 7 warnings)`, igual à linha de base.
- `npm test -- --runInBand` — `Test Suites: 22 passed, 22 total`, `Tests: 215 passed, 215 total` (o Jest corre com o `glob@14.0.9`).
- `npm audit` — `found 0 vulnerabilities`, exit 0.
- `npm ls glob minimatch --all` — só `glob@14.0.9` e `minimatch@11.0.12`, mais o `minimatch@3.1.5` do ESLint.
- `npm ls globals` — `globals@17.15.0`.

*How to test* do PR 4 (`npm ci && npm run lint && npm test -- --runInBand && npm audit`): tudo como acima, sem alertas de `glob`/`minimatch`. A parte do `/docs` no Docker está em §3.

## 6. Inventário de alterações

- `backend/package.json` — alterado (fase 4.1, `overrides`)
- `backend/package-lock.json` — alterado (fase 4.1)
- `docs/changes/bugfixes/B0020-vulnerabilidades-majors-node-26/RESULT-PR4.md` — novo (este ficheiro)
