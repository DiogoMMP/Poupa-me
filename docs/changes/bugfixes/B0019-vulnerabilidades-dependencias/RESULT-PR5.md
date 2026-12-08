# B0019 — Resultado do PR 5 (fecho): audit no CI e registos finais

| | |
| :--- | :--- |
| **Tipo** | Bugfix (issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | 5 de 5 — branch `fix/vulnerabilidades-dependencias-5-audit-ci` (base: `develop` @ `357b49d`, depois do merge dos PRs 1–4) |
| **Estado** | Implementado: passos 1–4 de §3 PR 5 feitos. Ficam os passos manuais de §4.3 (ver §4) |
| **Audit** | backend `npm audit --audit-level=high`: **exit 0** — 1 baixa, 21 moderadas (antes do B0019: 46, com 3 críticas e 7 altas). frontend: **exit 0** — 9 moderadas (antes: 65, com 9 críticas e 32 altas) |
| **Build / testes** | Não corridos neste PR: só muda o workflow e documentação. O job `build` do próprio PR passa a correr no CI, porque o PR vai para `develop` |
| **Commits** | `852e3e4` `ci:` (workflow), `16a8fd3` `docs:` (`CLAUDE.md`, `README.md`, wiki) e `4c4652b` `docs(changes):` (este RESULT e o índice); depois da análise ao diff, um `docs:` de correções (§3) |

## 1. O que foi fechado

- **I.** [`.github/workflows/node.js.yml`](../../../../.github/workflows/node.js.yml): `on.push.branches` e `on.pull_request.branches` passam a `[ "main", "develop" ]`, e há um job `audit` novo, com matriz `projeto: [backend, frontend]`, que corre `npm audit --audit-level=high` no lockfile de cada projeto (dev incluídas). Os checks chamam-se `audit (backend)` e `audit (frontend)`. O YAML foi validado com PyYAML.
- **J.** [`CLAUDE.md`](../../../../CLAUDE.md): o parágrafo da secção `### CI` foi substituído pelo texto exato do plano; `Angular 20` passa a `Angular 22` (duas vezes) e `Storybook 10` a `Storybook 11`. Índice dos bugfixes: a linha do B0019 passa a `Implementado`, com os 5 RESULT ligados.

## 2. Pontos a decidir

- **O `ignore` do `dependabot.yml` não trava as *security updates*, ao contrário do que o `RESULT-PR1.md` §2 diz.** Depois do PR 1, o Dependabot abriu os #134, #135 e #136, que subiam o `@angular/cli` ou o `@angular-devkit/build-angular` de 21 para 22 só para corrigir dependências transitivas (`tar`, `websocket-driver`, `uuid`), apesar do `ignore` dos majors de `@angular/*` e `@angular-devkit/*`. Foram fechados pelo próprio Dependabot depois do merge do PR 4 (#138). Consequência: um alerta cuja correção precise de um major do Angular pode voltar a gerar um PR parcial (só um pacote do Angular num major novo); esses PRs não devem ser merged — o Angular sobe inteiro com `ng update`.
- **Não fechar à mão os PRs do Dependabot.** O §4.3 passo 1 do plano mandava fechar os PRs antigos depois do PR 1; na prática o Dependabot reagrupou-os e fechou os que ficaram sem efeito, e fechar um PR do Dependabot à mão faz com que ele ignore essa versão. O passo 1 de §4.3 ficou sem efeito.
- **O job `audit` passa a poder falhar sem nenhuma alteração no PR**, quando sai uma *advisory* nova (risco já previsto no §5 do plano). A resposta é atualizar a dependência. Se não houver correção na linha atual: o *dismiss* no Dependabot só limpa o alerta no GitHub (o `npm audit` não o lê); para o `audit` voltar a passar é preciso um `override` dentro do mesmo major (regra do PR 2 passo 3); se nem isso existir, decide-se caso a caso (por exemplo, subir o pacote pai de major).

## 3. Desvios ao plano aprovado

- **`README.md` e `docs/wiki/Estrutura.md` também atualizados** (o plano só pedia o `CLAUDE.md`): o badge e a árvore do `README.md` passam a Angular 22; o wiki passa a Angular 22 e Storybook 11 em três sítios. No `README.md`, a tabela da stack do frontend passa a Angular 22 e TypeScript 6.0; o badge `TypeScript-5.9` e a tabela do backend não mudam, porque o backend continua em TypeScript 5.9. O `docs/wiki/Estrutura.md` é regenerado pelo `compile-wiki`; a próxima regeneração substitui estas edições (com os mesmos valores).
- **A atualização do Node para 24 (#92) ficou fora do B0019**, por decisão do utilizador (2026-12-08): toca no mesmo `node.js.yml` (o job `audit` usa Node `22.x`), nos `Dockerfile` e no Render, e é tratada à parte depois deste fecho.

## 4. Por verificar

Passos manuais de §4.3 do plano, que não são feitos pelo agente e precisam do OK do utilizador:

1. ~~Fechar os PRs antigos do Dependabot~~ — sem efeito (ver §2).
2. **Depois do merge deste PR:** acrescentar `audit (backend)` e `audit (frontend)` aos checks obrigatórios de `main` e `develop`. Os checks só existem depois de terem corrido pelo menos uma vez (neste PR).
3. **Depois do merge deste PR:** em *Security and quality → Dependabot*, confirmar zero alertas altos/críticos abertos e fazer *dismiss* (`tolerable_risk`) das moderadas e baixas da tabela de §5 que não têm correção, com a justificação da tabela.
4. **Na semana seguinte:** confirmar que o Dependabot abriu pelo menos um PR agrupado com todos os checks a verde, incluindo `audit`.

Também: os checks `audit (backend)` e `audit (frontend)` têm de aparecer e passar neste PR (*How to test* do PR 5). A prova negativa do plano (um PR de teste com `multer@2.0.2` para ver o `audit (backend)` falhar) só pode ser feita depois deste merge, e precisa do OK do utilizador porque abre e fecha um PR.

## 5. Saída final do `npm audit` (todos os níveis)

Corrido com `npm audit --package-lock-only` em `develop` @ `357b49d`. `npm audit fix` (sem `--force`) não muda nada nos dois projetos. Tirando o `esbuild` do backend, que tem correção dentro do major e chega pelo `tsx` 4.23 do PR #133 do Dependabot, as correções exigem um major (`glob` ≥14.0.6, `minimatch` ≥11.0.8, `typeorm` 1, `@compodoc/compodoc` com `i18next` ≥26.3.4) ou ainda não existem. Um `override` para essas versões sairia do intervalo que os pacotes pedem, o que a regra do PR 2 passo 3 não permite.

### Backend — 1 baixa, 21 moderadas

| Pacote | Cadeia (`npm ls`) | Correção | Justificação para o *dismiss* |
| :--- | :--- | :--- | :--- |
| `esbuild@0.27.3` (baixa, GHSA-g7r4-m6w7-qqqr) | `tsx` → `esbuild` | `esbuild` 0.28 via `tsx` 4.23 — **PR #133 do Dependabot** (e #131) | Não fazer *dismiss*: fecha com o merge do #133 |
| `glob@10.5.0` / `11.1.0` / `13.0.7` (GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c, GHSA-c6wh-w8c3-cv3g) | `typeorm@0.3.31` → `glob@10`; `swagger-jsdoc@6.3.0` → `glob@11`; `jest@30.5.2` → `@jest/core` → `@jest/reporters` / `jest-config` / `jest-runtime` → `glob@13`; `ts-jest` → `@jest/transform` → `babel-plugin-istanbul` → `test-exclude` → `glob@10` | só `glob` ≥14.0.6 (major para todos os pais); `typeorm` 1.x (major); o `--force` faria *downgrade* do `swagger-jsdoc` para 6.2.8 | Em runtime, só o `typeorm` o usa, para resolver os caminhos de entidades/migrações definidos no código (sem *input* do utilizador); o resto é de desenvolvimento (Jest, Swagger em build) |
| `minimatch@9.0.9` / `10.2.6` (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) | os mesmos pais do `glob`, mais `nodemon@3.1.14` → `minimatch@10` | `minimatch` ≥11.0.8 (major) | ReDoS com padrões controlados por quem os escreve; aqui os padrões são fixos no código e na configuração |
| `@jest/*`, `jest`, `jest-*`, `babel-jest`, `babel-plugin-istanbul`, `test-exclude`, `nodemon`, `swagger-jsdoc`, `typeorm` | pais das cadeias acima (o `npm audit` conta-os à parte) | as mesmas | Herdados do `glob`/`minimatch`; fecham quando estes tiverem correção |

### Frontend — 9 moderadas

| Pacote | Cadeia (`npm ls`) | Correção | Justificação para o *dismiss* |
| :--- | :--- | :--- | :--- |
| `terser@5.51.2` (GHSA-6jpm-p5cq-9q44) | `@angular-devkit/build-angular@22.3.0` → `terser` | `terser` ≥5.51.3, fixado pelo `build-angular` (o `npm audit` só propõe um *downgrade* para 0.1000.8) | Só de build (minificação no Storybook/webpack); não vai para o bundle |
| `i18next` <26.3.4 (GHSA-6jcc-5g8w-32mx) | `@compodoc/compodoc` → `i18next` | sem correção no `compodoc` atual | Só de desenvolvimento (documentação do Storybook) |
| `minimatch@9.0.9` (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) | `@storybook/builder-webpack5@11.0.2` → `fork-ts-checker-webpack-plugin` → `minimatch` | `minimatch` ≥11.0.8 (major) | Só de desenvolvimento; padrões fixos |
| `glob@7.2.3` (GHSA-c6wh-w8c3-cv3g), `rimraf@3.0.2`, `karma@6.4.4` | `karma` → `glob`; `karma` → `rimraf` → `glob` | sem correção no Karma 6 | Só de testes; desaparece se o Karma passar a Vitest |
| `@angular-devkit/build-angular`, `@compodoc/compodoc`, `fork-ts-checker-webpack-plugin` | pais das cadeias acima | as mesmas | Herdados |

## 6. Inventário de alterações

- `.github/workflows/node.js.yml` — alterado (passo 1)
- `CLAUDE.md` — alterado (passo 2)
- `README.md` — alterado (desvio, §3)
- `docs/wiki/Estrutura.md` — alterado (desvio, §3)
- `docs/changes/bugfixes/README.md` — alterado (passo 3)
- `docs/changes/bugfixes/B0019-vulnerabilidades-dependencias/RESULT-PR5.md` — novo (passo 4)
