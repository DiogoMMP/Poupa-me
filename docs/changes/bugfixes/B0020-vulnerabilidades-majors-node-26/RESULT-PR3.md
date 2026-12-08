# B0020 — Resultado do PR 3: frontend com Vitest

| | |
| :--- | :--- |
| **Tipo** | Bugfix (continua o B0019, issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | 3 de 6 — branch `fix/vulnerabilidades-majors-node-26-3-vitest` (base: `develop` @ `ffc1cae`) |
| **Estado** | Implementado: fases 3.1–3.6 feitas. Fica por ver o alerta 254 fechar no separador *Dependabot alerts* depois do merge (ver §4) |
| **Build** | Node `v26.14.0`. frontend `CI=1 npm run build`: passa sem avisos (linha de base em Node 26, antes de mudar nada: passa sem avisos). `CI=1 npm run build-storybook`: passa (linha de base: o RESULT-PR1 regista-o a passar em Node 26; não foi corrido de novo antes da mudança neste worktree) |
| **Testes** | frontend `CI=1 npm test`: 11 ficheiros, 26 testes Vitest a passar (linha de base: 26 testes Karma a passar, `TOTAL: 26 SUCCESS`). Nenhum teste novo (os mesmos 26, convertidos, como o plano prevê) |
| **Audit** | frontend `npm audit`: 6 moderadas (linha de base: 9 moderadas); saem as 3 da cadeia `glob`/`rimraf`/`karma`. `--audit-level=high` exit 0 |
| **Commits** | `333c01c` build(deps) — Vitest/jsdom no lugar do Karma/Jasmine, `angular.json`, `tsconfig.spec.json` e *scripts*; `b044901` test(frontend) — as 4 specs convertidas; `9ddcf79` docs(changes) — este RESULT; e o commit de correções depois da revisão (`afterEach` com `vi.restoreAllMocks()`, `vi.mocked` redundantes, ordem dos *imports* e este RESULT). Em `333c01c` as specs ainda não compilam (só a partir de `b044901`); com *squash merge* isso não fica no histórico de `develop` |

## 1. O que foi fechado

- **C.** Frontend com testes em Vitest em vez de Karma/Jasmine. Fecha o alerta 254 (`glob@7.2.3` ← `karma@6.4.4`, e `rimraf@3.0.2` ← `karma`).
  - Fase 3.1 — [`frontend/package.json`](../../../../frontend/package.json) e o lockfile: `npm uninstall karma karma-chrome-launcher karma-coverage karma-jasmine karma-jasmine-html-reporter jasmine-core @types/jasmine istanbul-lib-instrument`; `npm install -D vitest@^5.1.2 jsdom@^31.0.1` (instalados `vitest@5.1.2`, `jsdom@31.0.1`; o `vite@8.3.8` é o mesmo do `@angular/build`, *deduped*).
  - Fase 3.2 — `npx ng generate @schematics/angular:refactor-jasmine-vitest --interactive=false` (opções por omissão). Saída e conversões em §3 e §5. Ficheiros convertidos: [`bancos.service.spec.ts`](../../../../frontend/src/app/features/bancos/services/bancos.service.spec.ts), [`transacoes.service.spec.ts`](../../../../frontend/src/app/features/transacoes/services/transacoes.service.spec.ts), [`transacoes-listar.view-model.spec.ts`](../../../../frontend/src/app/features/transacoes/components/listar/transacoes-listar.view-model.spec.ts), [`despesas-recorrentes-listar.view-model.spec.ts`](../../../../frontend/src/app/features/despesas-recorrentes/components/listar/despesas-recorrentes-listar.view-model.spec.ts). Os outros 7 `*.spec.ts` não usam APIs do Jasmine e não mudam.
  - Fase 3.3 — [`frontend/angular.json`](../../../../frontend/angular.json), target `test`: `"builder": "@angular/build:unit-test"`; `options` só com `polyfills` (`zone.js`, `zone.js/testing`), `tsConfig` (`tsconfig.spec.json`) e `"runner": "vitest"`; saem `assets` e `styles`. Nenhuma spec precisou de asset ou estilo (os 26 passam sem eles).
  - Fase 3.4 — [`frontend/tsconfig.spec.json`](../../../../frontend/tsconfig.spec.json): `"types": ["vitest/globals"]`.
  - Fase 3.5 — scripts: `"test": "ng test --watch=false"`, `"test:ci": "ng test --watch=false && npx cypress run --config baseUrl=http://localhost:4200"`; `"test:open": "ng test"` fica.
  - Fase 3.6 — verificação: 26/26 em Vitest, build sem avisos, `npm ls glob rimraf karma` → `(empty)` (já não há nenhuma cópia de `glob`, `rimraf` ou `karma` no frontend).

## 2. Pontos a decidir

- **O `CLAUDE.md` continua a dizer "Karma/Jasmine unit tests (ChromeHeadless)" na secção *Frontend*** até ao PR 6, que é quem o muda (§3 PR 6 do plano). Consequência: até lá, quem ler o `CLAUDE.md` (pessoas ou agentes) espera Karma e um Chrome para os testes, que já não são precisos. O mesmo para `docs/wiki/Estrutura.md:62`, que também diz Karma/Jasmine e fica para o PR 6.

## 3. Desvios ao plano aprovado

- **Formatação do schematic desfeita.** O `refactor-jasmine-vitest` reescreveu os 4 ficheiros inteiros: indentação de 2 para 4 espaços, instruções de várias linhas juntas numa só e aspas duplas no código que acrescentou (o `prettier` do `frontend/package.json` pede `singleQuote` e o código usa 2 espaços). O diff ficava com os ficheiros inteiros. Guardei a saída do schematic, repus os originais e apliquei à mão **as mesmas conversões** que ele fez, uma a uma, mantendo a formatação original (2 espaços, aspas simples, quebras de linha onde já existiam). A única mudança de forma além das conversões: os `jasmine.createSpyObj('NotificationService', …)` numa linha passam a um bloco `{ provide, useValue: { success, error } }` de várias linhas, como o schematic fez, no formato do bloco `SelectedBancoService` ao lado.
- **Relatório do schematic apagado.** O schematic criou `frontend/jasmine-vitest-20261208T205924128Z.md` (opção `--report`, por omissão `true`); o conteúdo está em §5 e o ficheiro foi apagado, para não ir para o repo.
- **Conversões do schematic que não compilavam (3), corrigidas uma a uma** (o primeiro `CI=1 npm test` falhou com `TS2322` e `TS2532`):
  1. `despesas-recorrentes-listar.view-model.spec.ts:26` — o schematic trocou `jasmine.createSpyObj<TransacoesService>(…, [3 métodos])` por um objeto `{ getDespesaRecorrenteByStatus: vi.fn()…, … }` atribuído a uma variável `MockedObject<TransacoesService>`; o objeto só tem 3 métodos e o TypeScript recusa (`TS2322`, faltam `apiUrl`, `http`, …). Corrigido com `} as MockedObject<TransacoesService>;`. O `createSpyObj<T>` do Jasmine fazia o mesmo (devolvia `SpyObj<T>` com só os métodos listados); é uma asserção de tipo, não uma API do Vitest — o plano falava em "API equivalente do Vitest (`vi.fn`, `vi.spyOn`, …)", e esta é a forma de manter o tipo que o Jasmine dava sem tocar no resto do teste.
  2. `transacoes-listar.view-model.spec.ts:30` — o mesmo, para `getContaTransactionsPage`/`getCartaoTransactionsPage`/`delete`: `} as MockedObject<TransacoesService>;`.
  3. `transacoes-listar.view-model.spec.ts:111` — `calls.mostRecent().args[0]` passou a `vi.mocked(…).mock.lastCall[0]`, e `lastCall` é `T | undefined` (`TS2532`). Corrigido com `mock.lastCall![0]`: como no Jasmine, se não houver chamada o teste rebenta em vez de comparar com `undefined`.
- **`afterEach(() => vi.restoreAllMocks())` no `despesas-recorrentes-listar.view-model.spec.ts` (fora do plano, depois da revisão).** O `vi.spyOn(TransacoesMapper, 'toModelArray')` do `beforeEach` não é reposto entre testes, ao contrário do `spyOn` do Jasmine. E o Vitest não isola cada ficheiro aqui: o builder `@angular/build:unit-test` corre-o com `isolate: false`, por isso o *stub* podia passar para as specs que corressem a seguir no mesmo processo (hoje nenhuma falhava por isso). O `afterEach` repõe o método verdadeiro no fim de cada teste, como o Jasmine fazia.
- **Limpezas depois da revisão.** Em `transacoes-listar.view-model.spec.ts`, os 5 `vi.mocked(transacoes.…)` saem (o `transacoes` já é `MockedObject<TransacoesService>`, por isso o `vi.mocked` não muda o tipo); nas 2 specs de *view-model*, o `import type { … } from 'vitest'` passa para depois dos *imports* do `rxjs`, junto dos outros de bibliotecas, em vez de ser a primeira linha.
- **4 `*.spec.ts` alterados, não 11.** O §6 do plano conta 11 `*.spec.ts` nos ficheiros do PR; só 4 usam APIs do Jasmine (`toBeTrue`/`toBeFalse` em 2, `jasmine.`/`spyOn` em 2) e os outros 7 correm em Vitest sem mudanças.
- **Ordem das opções do target `test`.** O plano lista `tsConfig`, `polyfills`, `runner`; ficou `polyfills`, `tsConfig`, `runner`, a ordem que já existia, para o diff mostrar só o que muda.
- **Peers inválidos do Babel 8 contra o `@babel/core` 7 ficam** (§7 do plano: registar, não corrigir). Com o Karma fora, o `@babel/core@7.29.7` vem agora só de `istanbul-lib-instrument@6.0.3` ← `@angular-devkit/build-angular@22.3.0` (o builder webpack do Storybook); `npm ls --all` continua com linhas `invalid` (`"^8.0.0" from node_modules/@babel/plugin-transform-…`). O `@angular-devkit/build-angular` sai no PR 5.
- **Linha de base em Node 26, não em Node 22.** O §4.1 do plano é em Node 22.23.2; a linha de base deste PR foi tirada neste worktree em Node `v26.14.0` com `npm ci` do lockfile de `develop` @ `ffc1cae`, antes de qualquer mudança (§4.1 "linha de base em Node 26"). Os números são os mesmos do plano (build sem avisos, 26 testes, 9 moderadas).

## 4. Por verificar

- **O alerta 254 fechar no separador *Dependabot alerts*.** Só acontece depois do merge em `develop`/`main`, quando o GitHub lê o lockfile novo; localmente, `npm ls glob rimraf karma` está vazio e o `npm audit` já não mostra `glob`.
- **O `npm run test:ci` completo** (testes + Cypress contra `http://localhost:4200`) não foi corrido: precisa do frontend servido e do backend a correr. A parte de testes unitários é o mesmo `ng test --watch=false` que o `npm test` (26/26). O CI do GitHub não corre testes, por isso também não o prova.
- **O `npm test` em modo *watch* (`npm run test:open`)** não foi corrido (é interativo); a configuração é a mesma, sem `--watch=false`.

## 5. Como correr a verificação

Com Node 26 (`node -v` → `v26.14.0`), em `frontend/`:

- `npm ci` — o lockfile novo instala limpo (`added 1171 packages`, 6 moderadas). Os avisos `deprecated` (`whatwg-encoding`, `@angular/platform-browser-dynamic`, `node-abort-controller`, `@angular/animations`, `memfs`, `picmo`) já existiam: as mesmas entradas estão no lockfile de `develop`.
- `CI=1 npm test` — 11 ficheiros, 26 testes a passar, exit 0 (prova que os 26 testes do Karma correm em Vitest/jsdom com o mesmo resultado; nenhum aviso nem `stderr` na saída).
- `CI=1 npm run build` — exit 0, sem avisos (o build da app não depende do Karma).
- `CI=1 npm run build-storybook` — `Storybook build completed successfully` (o Storybook ainda usa o builder webpack; os `Error during … README read` / `Continuing without README.md file` do Compodoc são porque o `frontend/` não tem `README.md`, `CHANGELOG.md`, etc., e não vêm desta mudança).
- `npm ls glob rimraf karma` — `(empty)`.
- `npm audit` — 6 moderadas (`i18next`, `minimatch`, `terser` e dependentes, que fecham no PR 5); `npm audit --audit-level=high` exit 0.

Saída do schematic (`npx ng generate @schematics/angular:refactor-jasmine-vitest --interactive=false`):

```text
    Jasmine to Vitest Refactoring Summary:
    - 11 test file(s) scanned.
    - 4 file(s) transformed.
    - 7 file(s) skipped (no changes needed).
CREATE jasmine-vitest-20261208T205924128Z.md (350 bytes)
UPDATE src/app/features/transacoes/services/transacoes.service.spec.ts (2786 bytes)
UPDATE src/app/features/transacoes/components/listar/transacoes-listar.view-model.spec.ts (7675 bytes)
UPDATE src/app/features/despesas-recorrentes/components/listar/despesas-recorrentes-listar.view-model.spec.ts (6054 bytes)
UPDATE src/app/features/bancos/services/bancos.service.spec.ts (1334 bytes)
```

Relatório que criou: 11 ficheiros lidos, 4 transformados, 7 sem alterações, **0 TODOs** ("All identified patterns were successfully transformed"). Conversões feitas: `toBeTrue()`/`toBeFalse()` → `toBe(true)`/`toBe(false)`; `spyOn(…).and.callFake` → `vi.spyOn(…).mockImplementation`; `jasmine.createSpyObj` → objeto com `vi.fn().mockName(…)`; `jasmine.createSpy(n)` → `vi.fn().mockName(n)`; `jasmine.SpyObj<T>` → `MockedObject<T>`; `jasmine.Spy` → `Mock` (com `import type { … } from 'vitest'`); `.and.callFake`/`.and.returnValue` → `.mockImplementation`/`.mockReturnValue`; `.calls.reset()` → `.mockClear()`; `.calls.first().args` → `vi.mocked(…).mock.calls[0]`; `.calls.mostRecent().args` → `vi.mocked(…).mock.lastCall`. Três não compilavam (§3).

*How to test* do PR 3, o que foi visto:

1. `cd frontend && npm ci && CI=1 npm test` — `npm ci` limpo (com `node_modules` apagado antes), depois `Test Files 11 passed (11)`, `Tests 26 passed (26)`.
2. `npm ls karma` — `(empty)`.

## 6. Inventário de alterações

- `frontend/package.json` — alterado (fases 3.1 e 3.5)
- `frontend/package-lock.json` — alterado (fase 3.1)
- `frontend/angular.json` — alterado (fase 3.3)
- `frontend/tsconfig.spec.json` — alterado (fase 3.4)
- `frontend/src/app/features/bancos/services/bancos.service.spec.ts` — alterado (fase 3.2)
- `frontend/src/app/features/transacoes/services/transacoes.service.spec.ts` — alterado (fase 3.2)
- `frontend/src/app/features/transacoes/components/listar/transacoes-listar.view-model.spec.ts` — alterado (fase 3.2)
- `frontend/src/app/features/despesas-recorrentes/components/listar/despesas-recorrentes-listar.view-model.spec.ts` — alterado (fase 3.2)
- `docs/changes/bugfixes/B0020-vulnerabilidades-majors-node-26/RESULT-PR3.md` — novo (este ficheiro)
