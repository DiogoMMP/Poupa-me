# B0020 — Resultado do PR 5: Storybook com o builder Vite

| | |
| :--- | :--- |
| **Tipo** | Bugfix (continua o B0019, issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | 5 de 6 — branch `fix/vulnerabilidades-majors-node-26-5-storybook-vite` (base: `develop` @ `745a7b0`; depois da revisão, com `develop` @ `8637cab` integrado, já com o PR 4 #146) |
| **Estado** | Implementado: fases 5.1–5.6 feitas, mais as decisões da revisão (§3). Fica por ver os alertas 206, 213, 228 e 233 fecharem no separador *Dependabot alerts* depois do merge, o passo com Docker da fase 5.6 e a verificação visual no browser (§4) |
| **Build** | Node `v26.14.0`. frontend `CI=1 npm run build`: passa sem avisos (linha de base, antes de mudar nada: passa sem avisos) |
| **Storybook** | `CI=1 npm run build-storybook`: `Storybook build completed successfully`, 35 entradas no `index.json` (linha de base com o builder webpack: passa, as mesmas 35). `npm run storybook`: as 26 stories e as 9 páginas *Docs* renderizam sem erro, as *Docs* mostram os *inputs* de cada componente com *controls*, o painel *Accessibility* corre (visto num Chrome *headless*, ver §5) |
| **Testes** | frontend `CI=1 npm test`: 11 ficheiros, 26 testes Vitest a passar (linha de base: os mesmos 11/26). Nenhum teste novo |
| **Audit** | frontend `npm audit`: **0 vulnerabilidades** (linha de base: 6 moderadas — `i18next`, `@compodoc/compodoc`, `minimatch`, `fork-ts-checker-webpack-plugin`, `terser`, `@angular-devkit/build-angular`). `--audit-level=high` exit 0 |
| **Commits** | `7e84f36` build(deps) — dependências, lockfile e `angular.json`; `7bb574f` refactor(frontend) — os *imports* nos 11 ficheiros e o `preview.ts` sem Compodoc; `3def1dc` docs(changes) — este RESULT; o *merge* de `develop` (`07fcb34`); e o commit das decisões da revisão (`host`, `allowedHosts`, bloco `FEATURES`, `docker-compose.yml` e este RESULT) |

## 1. O que foi fechado

- **E.** Storybook com `@storybook/angular-vite`, sem `@storybook/angular`, `@angular-devkit/build-angular` e `@compodoc/compodoc`. Fecha os alertas 228 (`terser@5.51.2` ← `build-angular`), 206 e 233 (`minimatch@9.0.9` ← `fork-ts-checker-webpack-plugin` ← `@storybook/builder-webpack5`) e 213 (`i18next@26.3.3` ← `@compodoc/compodoc`). O `npm ls terser minimatch i18next fork-ts-checker-webpack-plugin @angular-devkit/build-angular webpack` fica `(empty)`.
  - Fase 5.1 — [`frontend/package.json`](../../../../frontend/package.json) e o lockfile: `npm uninstall @storybook/angular @angular-devkit/build-angular @compodoc/compodoc`; `npm install -D @storybook/angular-vite@11.0.3 @analogjs/vite-plugin-angular@^3.0.1 storybook@11.0.3 @storybook/addon-a11y@11.0.3 @storybook/addon-docs@11.0.3 @storybook/addon-onboarding@11.0.3`. Instalados `@storybook/angular-vite@11.0.3`, `@analogjs/vite-plugin-angular@3.0.1`, `storybook@11.0.3` e os 3 *addons* em 11.0.3; o `vite@8.3.8` é o mesmo do `@angular/build` (*deduped*), não foi preciso o `npm install -D vite`. O `npm ci` passa de 1171 para 470 pacotes (o lockfile de 1380 para 698 entradas `node_modules/`).
  - Fase 5.2 — [`frontend/angular.json`](../../../../frontend/angular.json), targets `storybook` e `build-storybook`: `"builder": "@storybook/angular-vite:start-storybook"` / `":build-storybook"`; saem `compodoc` e `compodocArgs`; entra `"zoneless": false` (o *schema* do builder tem `zoneless` com `default: true`, por isso é preciso). `configDir`, `tsConfig`, `browserTarget`, `host`, `port`, `open` e `outputDir` ficam.
  - Fase 5.3 — o módulo `'@storybook/angular'` passa a `'@storybook/angular-vite'` nos 11 ficheiros: [`.storybook/main.ts`](../../../../frontend/.storybook/main.ts) (também `"framework": "@storybook/angular-vite"`), [`.storybook/preview.ts`](../../../../frontend/.storybook/preview.ts) e os 9 `*.stories.ts` de [`frontend/src/stories/`](../../../../frontend/src/stories/) (`button`, `entity-card`, `icon`, `loading-coin`, `nova-transacao-menu`, `pagination`, `select`, `sem-valor-section`, `transacao-item`). Os 7 nomes usados (`Meta`, `StoryObj`, `Preview`, `StorybookConfig`, `applicationConfig`, `componentWrapperDecorator`, `moduleMetadata`) estão todos no `export { … }` de `node_modules/@storybook/angular-vite/dist/index.d.ts`, por isso não houve paragem.
  - Fase 5.4 — `.storybook/preview.ts`: saem o `import { setCompodocJson } …`, o `import docJson from "../documentation.json"` e o `setCompodocJson(docJson);`. O bloco `FEATURES.angularFilterNonInputControls` fica. [`.storybook/tsconfig.json`](../../../../frontend/.storybook/tsconfig.json): sai `"../documentation.json"` do `include`. `frontend/.gitignore:47` fica.
  - Fase 5.5 — `npm ls http-proxy-middleware` → `(empty)` depois de tirar o `build-angular`, por isso sai `"http-proxy-middleware": "^4.2.2"` de `overrides` em `frontend/package.json`.
  - Fase 5.6 — verificação em §5.
- **Peers inválidos do Babel 8 (registados no RESULT-PR3) desaparecem.** O `@babel/core@7.29.7` vinha só do `build-angular`; agora `npm ls @babel/core` mostra só `@babel/core@8.1.0` (← `@angular/build` e `@angular/compiler-cli`) e o `npm ls --all` já não tem nenhuma linha `invalid` do Babel. Fica outra, do `oxc-parser` (ver §2).

## 2. Pontos a decidir

- **13 avisos novos do `lightningcss` no `build-storybook`: `'ng-deep' is not recognized as a valid pseudo-element`.** Vêm das regras `.picmo-container ::ng-deep …` dos estilos globais ([`src/styles/_forms.css:181-257`](../../../../frontend/src/styles/_forms.css), 12 regras, e [`src/styles/_components.css:1039`](../../../../frontend/src/styles/_components.css)), que o Storybook carrega pelo `browserTarget`. O builder webpack não os mostrava; o `npm run build` da app continua sem avisos. Num ficheiro de estilos global o `::ng-deep` não é tratado pelo Angular e o browser descarta a regra inteira por causa do pseudo-elemento desconhecido, por isso estas 13 regras provavelmente **já não se aplicam hoje na app** (o *picker* de emojis do `picmo` fica com o estilo por omissão). Não foi mexido (fora do âmbito). Opções: (a) deixar; (b) num PR próprio, tirar o `::ng-deep` destas regras globais (`.picmo-container .picmo__picker …`) e ver no browser se o *picker* muda de aspeto.
- ~~**Aviso novo do Storybook 11 por causa de `"host": "0.0.0.0"`.**~~ **Decidido na revisão: corrigido neste PR** (§3).
- **As tabelas das páginas *Docs* mostram agora também *properties* e *methods*** (secções separadas e recolhíveis, além de *inputs* e *outputs*); por exemplo, em *Select* aparecem `activeIndex`, `writeValue`, `registerOnChange`… Não comparei com a linha de base (o Compodoc) no browser, por isso não sei se antes apareciam. Os *controls* editáveis estão nas linhas dos *inputs*. Se não forem desejados, o `angularFilterNonInputControls` do `preview.ts` já não os esconde com este builder; a alternativa seria `parameters.controls.include`/`exclude` por story. Fica para o utilizador ver (§4). **Decidido na revisão: fica assim.** É o modo por omissão do `@storybook/angular-vite` (`propsTable: 'api'`); o modo antigo, só *inputs*, seria `framework: { name: '@storybook/angular-vite', options: { propsTable: 'inputs' } }` em `.storybook/main.ts`.
- **`invalid` do `@oxc-parser/binding-wasm32-wasi`.** O `@analogjs/vite-plugin-angular@3.0.1` traz o seu `oxc-parser@0.124.0` (aninhado), cuja dependência opcional `@oxc-parser/binding-wasm32-wasi@0.124.0` é resolvida para a cópia `0.158.0` da raiz (do `@angular/build`), e o `npm ls --all` marca-a `invalid` (3 linhas). É só o *fallback* WebAssembly: no Windows usa o `binding-win32-x64-msvc@0.124.0` aninhado, e o lockfile tem os `binding-linux-x64-musl`/`-gnu@0.124.0` aninhados para o Docker. Não impede nada (`npm ci`, `build-storybook` e o `storybook` correm). Fica registado; desaparece quando o `@analogjs/vite-plugin-angular` subir o `oxc-parser`.
- **`@analogjs/vite-plugin-angular` é de terceiros** (risco do §5 do plano): o `@storybook/angular-vite@11.0.3` pede `@angular/* >=21 <23` e `@analogjs/vite-plugin-angular >=2.7.3`. No Angular 23 é preciso esperar por versões novas dos dois; o `ignore` de majors do Angular no Dependabot dá esse tempo.

## 3. Desvios ao plano aprovado

- **O `vite` não é *peer* do `@storybook/angular-vite`, é dependência** (`"vite": ">=8.0.0"` em `dependencies` e em `peerDependencies`). O plano dizia "vem como *peer*"; o efeito é o mesmo (resolve para o `vite@8.3.8` já instalado), e o `npm install -D vite@^8.3.8` não foi preciso.
- **Versões no `package.json` com `^`.** O plano instala `@storybook/angular-vite@11.0.3`, `storybook@11.0.3` e os *addons* `@11.0.3`; o npm gravou-os como `^11.0.3` (o prefixo por omissão), como já estavam os `^11.0.2` anteriores. O lockfile fixa 11.0.3.
- **Dev server na porta 6016, não 6006.** A 6006 estava ocupada pelo Docker Desktop (`com.docker.backend`, outra verificação em curso, não mexida). Corri `npm run storybook -- --port 6016`; a configuração do `angular.json` (porta 6006) não mudou.
- **Verificação no browser feita num Chrome *headless*, não visualmente.** As stories, as *Docs* e o painel *Accessibility* foram vistos por um script que abre cada página num Chrome *headless* (perfil temporário) e lê o DOM pelo protocolo DevTools (§5). Prova que renderizam e que as tabelas e o painel existem com conteúdo, não que o aspeto visual está igual ao da linha de base — ver §4.
- **Passo com Docker da fase 5.6 (`docker compose up -d --build poupame_storybook`) não foi feito**: o pedido para este PR era não usar o Docker (outra verificação está a usá-lo). Fica em §4.
- **Linha de base em Node 26, não em Node 22.** Tirada neste worktree em Node `v26.14.0` com `npm ci` do lockfile de `develop` @ `745a7b0`, antes de qualquer mudança (§4.1 do plano, "linha de base em Node 26"). O `npm audit` da linha de base são as 6 moderadas que o RESULT-PR3 deixou (o §4.1 do plano diz 9, mas é anterior ao PR 3).

- **Bloco `FEATURES.angularFilterNonInputControls` apagado do `preview.ts` (contra a fase 5.4, decisão da revisão).** Com o builder Vite o servidor de *docgen* está ligado e o caminho do Compodoc que lia esta *flag* nunca corre; o modo da tabela vem da opção `propsTable` do *framework*. O bloco não fazia nada, e o comentário ("prevent TypeError inside extractArgTypesFromData") deixou de ser verdade.
- **Storybook só na rede local quando é preciso (fora do plano, decisão da revisão).** O plano mantinha o `"host": "0.0.0.0"` do target `storybook`. Com ele e sem `allowedHosts`, o Storybook 11 não valida o `Host` e, a partir de qualquer máquina da rede, dá para ler o código e escrever ficheiros do projeto pelo canal WebSocket e pelo servidor MCP (já era assim com o builder webpack). Mudanças:
  - `frontend/angular.json`: sai o `"host": "0.0.0.0"` do target `storybook` (o do target `serve` não muda). Fora do Docker, o Storybook escuta só em `127.0.0.1`/`::1`.
  - `docker-compose.yml`: o serviço `poupame_storybook` passa a `command: ["npm", "run", "storybook", "--", "--host=0.0.0.0"]`, porque dentro do contentor tem de escutar em todas as interfaces para o mapeamento de portas funcionar.
  - `frontend/.storybook/main.ts`: `core: { allowedHosts: ["localhost"] }`. Com uma lista não vazia, o Storybook passa a validar o `Host`: aceita `localhost`, o nome dado em `--host` e os IPs da própria máquina (no contentor, os IPs do contentor), e responde 403 aos outros. Assim, `http://localhost:6006` pelo mapeamento do Docker continua a funcionar e um pedido pelo IP da máquina na rede é recusado.
  - Visto fora do Docker: `npx ng run frontend:storybook --port 6017` escuta só em `127.0.0.1:6017` e `[::1]:6017`; `GET /index.json` com `Host: localhost` → 200, com `Host: 192.168.1.50:6017` → 403. Com `npm run storybook -- --host=0.0.0.0 --port 6018`: escuta em `0.0.0.0:6018`; `Host: attacker.example` e `Host: 10.0.0.9` → 403; pelo IP da própria máquina (`192.168.1.94`) → 200, porque o Storybook aceita sempre os endereços da máquina onde corre (`isOwnAddress`). No contentor esse IP é o do contentor, não o da máquina, por isso o pedido de outra máquina pela rede deve dar 403 — fica para o passo com Docker (§4). `CI=1 npm run build-storybook` (35 entradas) e `CI=1 npm test` (11/26) depois destas mudanças: passam.

## 4. Por verificar

- **Ver no browser, de forma visual**, em `cd frontend && npm run storybook` → `http://localhost:6006`:
  1. Abrir cada uma das 26 stories (lista em §5) e confirmar que o componente aparece com o aspeto da app (estilos globais, ícones `dazzle-icons`), em especial *Icon → Catálogo pesquisável*, *Select → Agrupado* e *Transacao Item → Em processamento*.
  2. Abrir as 9 páginas *Docs* e confirmar que a tabela mostra os *inputs* com *controls* editáveis e que mexer num *control* muda a story; decidir se as secções *properties*/*methods* novas são aceitáveis (§2).
  3. Em 2 ou 3 stories, abrir o painel *Accessibility* e confirmar que mostra *Violations*/*Passes*.
- **Docker:** `docker compose up -d --build -V poupame_storybook` (o `-V` é obrigatório: sem ele, o volume anónimo de `node_modules` fica com o Storybook webpack e o builder `@storybook/angular-vite` não é encontrado) e abrir `http://localhost:6006` → as stories aparecem. Depois, de outra máquina da rede (ou com `curl -H "Host: <IP da máquina>:6006" http://localhost:6006/index.json`), confirmar que dá 403 (§3).
- **Os alertas 206, 213, 228 e 233 fecharem no separador *Dependabot alerts*.** Só depois do merge, quando o GitHub ler o lockfile novo; localmente o `npm audit` já dá 0.
- **O CI (`build`, `audit (frontend)`) no PR.** O `build` do CI não corre o `build-storybook`, por isso o Storybook só é provado localmente.

## 5. Como correr a verificação

Com Node 26 (`node -v` → `v26.14.0`), em `frontend/`:

- `npm ci` (com `node_modules` apagado antes) — `added 470 packages`, `found 0 vulnerabilities`. Único aviso `deprecated`: `picmo@5.8.5`, que já existia.
- `CI=1 npm run build-storybook` — exit 0, `Storybook build completed successfully`. Avisos: `No story files found for the specified pattern: src/**/*.mdx` (já existia), os 13 do `lightningcss` sobre `::ng-deep` (§2) e `Some chunks are larger than 500 kB` (o maior é `icon-registry-*.js`, 2,3 MB, o catálogo do `dazzle-icons`). Já não há `documentation.json` (o Compodoc não corre).
- `storybook-static/index.json` — 35 entradas, as mesmas 35 ids da linha de base (0 em falta, 0 a mais).
- `npm run storybook -- --port 6016` (ver §3) — `Storybook ready!`; `GET /index.json` devolve as mesmas 35 entradas.
- Renderização, por um script Node (Chrome *headless* com perfil temporário, protocolo DevTools) que abre `iframe.html?id=<id>&viewMode=story|docs` para cada uma das 35 entradas: nenhuma com `sb-show-errordisplay`, todas as stories com conteúdo em `#storybook-root`, todas as *Docs* com a tabela de argumentos, os exemplos das stories e *controls*. Única falha de rede: `404 /favicon.ico`.

  | Componente | Stories | *Inputs* na tabela das *Docs* (`*` = obrigatório) | *Controls* |
  | :--- | :--- | :--- | :--- |
  | Shared/Button | Primary, Secondary, Danger, Outline, Loading | disabled, icon, loading, routerLink, size, type, variant | 16 |
  | Shared/EntityCard | Default, Without Delete, Com Icone Dazzle | actionIcon, actionRoute, actionText, deleteText, editIcon, editRoute, editText, icon, showActions, showDelete, title\*, value | 23 |
  | Shared/Icon | Default, Catalogo Pesquisavel, Tamanhos | color, name, size | 11 |
  | Shared/LoadingCoin | Medium, Large | message, size | 7 |
  | Shared/NovaTransacaoMenu | Default, Com Opcoes De Cartao | showCartaoOptions | 10 |
  | Shared/Pagination | Default, With Page Size Selector, Middle Page | totalPages, currentPage\*, pageSize, pageSizeOptions\*, totalItems\* | 19 |
  | Shared/Select | Default, Com Icones, Agrupado | ariaLabel, options\*, placeholder | 36 |
  | Shared/SemValorSection | Default, Vazio | items, label\* | 17 |
  | Shared/TransacaoItem | Despesa, Receita, Em Processamento | editRoutePrefix, iconOverride, isBusy, showActions, showConcluir, showStatus, transacao\* | 39 |

  (A contagem de *controls* é de todos os elementos editáveis da tabela, incluindo os botões de *reset*.)
- Painel *Accessibility*, pelo mesmo método no *manager* (`/?path=/story/<id>&addonPanel=storybook/a11y/panel`): *Button → Primary* `Violations 0, Passes 5, Inconclusive 1`; *Select → Default* `Violations 0, Passes 11`; *TransacaoItem → Despesa* `Violations 0, Passes 12` — "No accessibility violations found".
- `CI=1 npm run build` — exit 0, sem avisos.
- `CI=1 npm test` — `Test Files 11 passed (11)`, `Tests 26 passed (26)`.
- `npm ls terser minimatch i18next fork-ts-checker-webpack-plugin @angular-devkit/build-angular webpack http-proxy-middleware` — `(empty)`.
- `npm audit` — `found 0 vulnerabilities`; `npm audit --audit-level=high` exit 0.

*How to test* do PR 5 (§4.2 do plano), o que foi visto: `npm ci` limpo, `CI=1 npm run build-storybook` a passar, `npm run storybook` com as stories, *Docs* com *controls* e *Accessibility* a correr (num Chrome *headless*; a confirmação visual fica em §4), `npm audit` sem alertas.

## 6. Inventário de alterações

- `frontend/package.json` — alterado (fases 5.1 e 5.5)
- `frontend/package-lock.json` — alterado (fases 5.1 e 5.5)
- `frontend/angular.json` — alterado (fase 5.2; sem `host` no target `storybook`, §3)
- `frontend/.storybook/main.ts` — alterado (fase 5.3; `core.allowedHosts`, §3)
- `frontend/.storybook/preview.ts` — alterado (fases 5.3 e 5.4; sem o bloco `FEATURES`, §3)
- `frontend/.storybook/tsconfig.json` — alterado (fase 5.4)
- `frontend/src/stories/button.stories.ts` — alterado (fase 5.3)
- `frontend/src/stories/entity-card.stories.ts` — alterado (fase 5.3)
- `frontend/src/stories/icon.stories.ts` — alterado (fase 5.3)
- `frontend/src/stories/loading-coin.stories.ts` — alterado (fase 5.3)
- `frontend/src/stories/nova-transacao-menu.stories.ts` — alterado (fase 5.3)
- `frontend/src/stories/pagination.stories.ts` — alterado (fase 5.3)
- `frontend/src/stories/select.stories.ts` — alterado (fase 5.3)
- `frontend/src/stories/sem-valor-section.stories.ts` — alterado (fase 5.3)
- `frontend/src/stories/transacao-item.stories.ts` — alterado (fase 5.3)
- `docker-compose.yml` — alterado (`--host=0.0.0.0` no serviço `poupame_storybook`, §3)
- `docs/changes/bugfixes/B0020-vulnerabilidades-majors-node-26/RESULT-PR5.md` — novo (este ficheiro)
