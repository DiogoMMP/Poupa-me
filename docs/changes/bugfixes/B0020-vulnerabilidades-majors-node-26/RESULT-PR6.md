# B0020 — Resultado do PR 6 (fecho): registos e estado final

| | |
| :--- | :--- |
| **Tipo** | Bugfix (continua o B0019, issues [#93](https://github.com/DiogoMMP/Poupa-me/issues/93) e [#92](https://github.com/DiogoMMP/Poupa-me/issues/92)) |
| **PR** | 6 de 6 — branch `fix/vulnerabilidades-majors-node-26-6-fecho` (base: `develop` @ `d364588`, já com os PRs 1–5) |
| **Estado** | Implementado. Ficam os passos manuais do §4 |
| **Build** | Sem código; `npm ci` dos dois projetos em Node `v26.14.0` passa |
| **Testes** | Sem testes novos (só documentação e o `docker-compose.yml`) |
| **Audit** | backend `npm audit`: `found 0 vulnerabilities`; frontend `npm audit`: `found 0 vulnerabilities` (`develop` @ `d364588`, Node `v26.14.0`, depois de `npm ci`) |
| **Commits** | `da6a9c9` docs — `CLAUDE.md`, wiki, `docker-compose.yml`, índice e este RESULT; e o commit de correções depois da revisão (`CLAUDE.md`, CI no README e no wiki, passos manuais) |

## 1. O que foi fechado

- **G.** Registos finais:
  - [`CLAUDE.md`](../../../../CLAUDE.md):
    - *Frontend*: o `npm test` passa de "Karma/Jasmine unit tests (ChromeHeadless)" a "Vitest unit tests (`@angular/build:unit-test`, jsdom; no browser needed)". O Storybook passa de "(Storybook 11 + Angular)" a "(Storybook 11, builder Vite `@storybook/angular-vite`; …)", com a nota de que fora do Docker só escuta em localhost (`core.allowedHosts`, PR 5).
    - *CI*: o job `build` passa a dizer Node 26.x, e os checks obrigatórios nos dois ramos passam a ser `build`, `audit (backend)` e `audit (frontend)`. O `build` já é obrigatório em `main` e `develop` (passo manual 2 do §4.3 do plano, feito depois do PR 1).
  - [`docs/wiki/Estrutura.md`](../../../wiki/Estrutura.md): *Testing* passa de "Karma/Jasmine (unit)" a "Vitest (unit, `@angular/build:unit-test` + jsdom)", e o Storybook passa a "(builder Vite)". O TypeORM 1.x já tinha sido atualizado no PR 2.
  - [`README.md`](../../../../README.md): o Node 26 (badge, tabela e pré-requisitos) entrou no PR 1 e o TypeORM 1.1 no PR 2; o README não menciona Karma, Jasmine nem Compodoc. Depois da revisão, a secção *CI/CD* foi corrigida (§3).
  - [Índice dos bugfixes](../README.md): a linha do B0020 passa a `Implementado`, com os 7 RESULT ligados (PR 1, 1b, 2, 3, 4, 5 e 6).

## 2. Estado final

**Alertas do Dependabot:** `gh api repos/DiogoMMP/Poupa-me/dependabot/alerts?state=open` devolve `[]` (0 abertos) a 2026-12-08. Os 10 alertas do §1 do plano estão todos `fixed`:

| Alerta | Pacote | Fechado por | `fixed_at` |
| :--- | :--- | :--- | :--- |
| 254 | `glob` (frontend) | PR 3 (#145, Vitest) | 2026-12-08T21:48Z |
| 63, 229 | `minimatch` (backend) | PR 4 (#146, `overrides`) | 2026-12-08T22:12Z |
| 65, 232, 258 | `glob` (backend) | PR 4 (#146, `overrides`) | 2026-12-08T22:12Z |
| 206, 233 | `minimatch` (frontend) | PR 5 (#147, Storybook Vite) | 2026-12-08T22:18Z |
| 213 | `i18next` (frontend) | PR 5 (#147) | 2026-12-08T22:18Z |
| 228 | `terser` (frontend) | PR 5 (#147) | 2026-12-08T22:18Z |

O alerta 1 (`esbuild`) tinha fechado antes, com o #131 do Dependabot.

**PRs do Dependabot:** não há nenhum aberto (`gh pr list --author app/dependabot --state open` vazio). Os do §1 do plano foram integrados pelo utilizador (#131, #130, #139, #100) ou fecharam sozinhos (#133). O #100 (`globals` 17) entrou antes do PR 2, por isso a fase 4.2 não teve nada a fazer (RESULT-PR4 §3).

**PRs do B0020, todos integrados em `develop` a 2026-12-08:**

- #141 (PR 1): Node 26.
- #142 (PR 1b): `openapi-types` como dependência direta.
- #144 (PR 2): TypeORM 1.x.
- #145 (PR 3): Vitest.
- #146 (PR 4): `overrides` do `glob` e do `minimatch`.
- #147 (PR 5): Storybook com o builder Vite.

## 3. Desvios ao plano aprovado

- **`docker-compose.yml`: saem as 3 linhas `WATCHPACK_POLLING=true`** (serviços do backend, do frontend e do Storybook). Isto não estava no plano. A variável só é lida pelo webpack, que deixou de existir no repo com o PR 5 (`npm ls webpack` vazio nos dois projetos). Para o *watch* dentro dos contentores fica o `CHOKIDAR_USEPOLLING=true`.
- **`CLAUDE.md`: "19 spec suites" passa a "22 spec suites"**. Isto também não estava no plano: o backend tem 22 suites desde antes do B0020, e a contagem estava desatualizada.
- **CI descrito como estava antes do B0019, corrigido (fora do plano, depois da revisão).** O README (*CI/CD*: só `main`, e "Execução dos testes", que o CI não faz), `docs/wiki/Estrutura.md` (linhas da árvore e da *Infra*) e `docs/wiki/Deploy-e-Infraestrutura.md` diziam que o CI corre só em `main`, só o build, sem `audit`. Passam a dizer: Node 26.x, push/PR para `main` e `develop`, jobs `build` e `audit`, os três checks obrigatórios, sem testes.
- **O wiki foi editado à mão**, não com o `compile-wiki`, como o plano prevê quando não é possível regenerá-lo.

## 4. Por verificar (passos manuais do utilizador)

- **Render e Vercel em Node 26:** no painel do Render, confirmar que a variável `NODE_VERSION` não está definida (ou apagá-la, para valer o `engines`); confirmar no log do próximo deploy do Render e do Vercel que diz Node 26.x (comentário na #92; RESULT-PR1 §4). No Render, confirmar também que as migrações correm ou que não há nenhuma pendente, e testar o login e uma transação em produção (RESULT-PR2 §4).
- **PR 1 e PR 2 pelo browser:** login na app local e um percurso pelo frontend e pelo Swagger (`/docs`); o PR 2 foi verificado pela API (RESULT-PR1 §4, RESULT-PR2 §4).
- **PR 2 com um `Admin`:** listar os dados de todos os utilizadores e criar uma categoria e um grupo de categoria (RESULT-PR2 §4).
- **PR 3:** `npm run test:ci` completo (unitários + Cypress contra `http://localhost:4200`, com o frontend e o backend a correr) e `npm run test:open` (modo *watch*) (RESULT-PR3 §4).
- **PR 5:**
  - Ver o Storybook no browser (`npm run storybook` → `http://localhost:6006`): as 26 stories com o aspeto da app; nas 9 páginas *Docs*, mudar um *control* atualiza a story, e as secções novas de *properties*/*methods* (§2 do RESULT-PR5); o painel *Accessibility* em duas ou três stories.
  - No Docker: `docker compose up -d --build -V poupame_storybook`. Um pedido pelo IP da máquina na rede deve dar 403 (RESULT-PR5 §4).
- **Reconstruir os contentores com `docker compose up -d --build -V`** (passo manual 5 do §4.3 do plano). Renova os `node_modules` anónimos, que ainda têm as versões antigas.
- **Issues:** a #92 e a #93 ficam abertas, para o utilizador as fechar quando confirmar a produção. A #143 (o `register` público aceita `role`) fica por corrigir num registo próprio.

## 5. Como correr a verificação

Em `develop`, com Node 26:

- `cd backend && npm ci && npm audit`: deve dar `found 0 vulnerabilities`.
- `cd frontend && npm ci && npm audit`: deve dar `found 0 vulnerabilities`.
- `gh api "repos/DiogoMMP/Poupa-me/dependabot/alerts?state=open"`: deve dar `[]`.
- Os links do índice dos bugfixes e deste RESULT devem abrir.

## 6. Inventário de alterações

- `CLAUDE.md`: alterado
- `README.md`: alterado (secção *CI/CD*, §3)
- `docs/wiki/Estrutura.md`: alterado
- `docs/wiki/Deploy-e-Infraestrutura.md`: alterado (CI, §3)
- `docker-compose.yml`: alterado (sem `WATCHPACK_POLLING`, §3)
- `docs/changes/bugfixes/README.md`: alterado (linha do B0020)
- `docs/changes/bugfixes/B0020-vulnerabilidades-majors-node-26/RESULT-PR6.md`: novo (este ficheiro)
