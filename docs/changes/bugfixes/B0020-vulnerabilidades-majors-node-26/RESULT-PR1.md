# B0020 — Resultado do PR 1: Node 26 em todo o lado

| | |
| :--- | :--- |
| **Tipo** | Bugfix (continua o B0019, issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93); fecha a issue [#92](https://github.com/DiogoMMP/poupa-me/issues/92) do lado do repo) |
| **PR** | 1 de 6 — branch `fix/vulnerabilidades-majors-node-26-1-node` (base: `develop` @ `e7aaf8c`) |
| **Estado** | Implementado: fases 1.1–1.4 feitas. Ficam os passos manuais de §4.3 passo 2 do plano (check `build` obrigatório, Render, Vercel) e os checks do próprio PR no GitHub (ver §4) |
| **Build** | Node `v26.14.0`. backend `npm run build`: passa (linha de base em Node 26: passa). frontend `CI=1 npm run build`: passa sem avisos (linha de base: igual); `CI=1 npm run build-storybook`: passa (linha de base: igual) |
| **Lint** | backend `npm run lint`: 58 problemas, 51 erros, 7 avisos — igual à linha de base em Node 26 e ao RESULT-PR2 do B0019 |
| **Testes** | backend `npm test -- --runInBand`: 22 suites, 213 testes a passar (linha de base: igual). frontend `CI=1 npm test`: 26 testes Karma a passar (linha de base: igual). Nenhum teste novo (só configuração, como o plano prevê) |
| **Audit** | backend: 1 baixa, 21 moderadas, `--audit-level=high` exit 0. frontend: 9 moderadas, exit 0. Iguais à linha de base (este PR não fecha alertas) |
| **Commits** | `55c7c3b` `docs(changes):` (spec), `3a96ac3` `ci:` (workflow, `Dockerfile`, `package.json` e lockfiles), `f261390` `docs:` (`README.md`, este RESULT e o índice); depois da análise ao diff, um `docs(changes):` de correções (§3) |

## 1. O que foi fechado

- **A.** Node 26 no repo:
  - [`.github/workflows/node.js.yml`](../../../../.github/workflows/node.js.yml) (fase 1.1): o job `build` deixa de ter `strategy`/`matrix` (e o comentário com o link do calendário do Node), passa a ter `name: build`, e o passo chama-se `Use Node.js 26.x` com `node-version: 26.x`. O job `audit` passa de `22.x` para `26.x` (nome do passo e `node-version`). YAML validado com `python -c "import yaml,sys; yaml.safe_load(open('.github/workflows/node.js.yml'))"` (exit 0).
  - [`backend/Dockerfile`](../../../../backend/Dockerfile) e [`frontend/Dockerfile`](../../../../frontend/Dockerfile) (fase 1.2): `FROM node:26-alpine`. As duas imagens foram construídas com `docker compose build` e o `node -v` dentro dos contentores dá `v26.14.0`.
  - [`backend/package.json`](../../../../backend/package.json) e [`frontend/package.json`](../../../../frontend/package.json) (fase 1.3): `"engines": { "node": "26.x" }` (backend a seguir a `"license"`, frontend a seguir a `"private"`); backend `@types/node` `^24.10.1` → `^26.6.11` (`npm install -D @types/node@^26.6.11`, instalado `26.6.11`, que traz `undici-types` 8.9.0). Os dois lockfiles foram regenerados com `npm install` em Node 26 e têm o `engines` no bloco raiz; `npm ci` limpo passa nos dois.
  - [`README.md`](../../../../README.md) linha 159 (fase 1.4): `- [Node.js](https://nodejs.org/) \`26.x\` (LTS)`; depois da análise ao diff, também o badge (linha 9) e a tabela da stack do backend (linha 137) passam a 26 (§3).

## 2. Pontos a decidir

- **O check `build` ainda não é obrigatório.** O nome do check passa de `build (22.x)` a `build` com este PR, mas só existe depois de correr uma vez. Consequência: até alguém o acrescentar aos checks obrigatórios de `main` e `develop` (§4.3 passo 2 do plano), um PR que parta o build pode ser integrado com o check vermelho; o antigo `build (22.x)` deixa de aparecer e, se estivesse em alguma regra, ficaria pendente para sempre (hoje não está, segundo o §1 do plano).
- **Render e Vercel só passam a Node 26 se nada no painel se sobrepuser ao `engines`.** Consequência: se o serviço do Render tiver `NODE_VERSION` definida, o backend em produção continua na versão do painel sem nenhum aviso no repo; só o log do deploy o mostra (§4.3 passo 2).
- **Quem tiver Node 22/24 localmente passa a ver `EBADENGINE` no `npm ci`/`npm install`** (aviso, não erro, porque não há `engine-strict`). É o risco já previsto no §5 do plano.

## 3. Desvios ao plano aprovado

- **Linha de base do frontend precisou de `npm ci` antes.** Os `node_modules` locais do frontend tinham o Angular 20.3.25 (o lockfile tem 22.3.2), e o primeiro `CI=1 npm run build` em Node 26 falhou com `ChangeDetectionStrategy.Eager`/`withNoIncrementalHydration` inexistentes. Depois de `npm ci` (lockfile de `develop`, sem alterações), build, testes e Storybook passaram; é essa a linha de base registada. Não é um defeito do repo, só da instalação local.
- **Contentor do frontend recriado com `-V`.** O `docker compose up -d` reutilizou o volume anónimo antigo de `/usr/src/app/node_modules` (Angular 20.3.25) e o `ng serve` deu 69 erros de compilação. Recriado com `docker compose up -d -V --no-deps poupame_frontend` (o que o §4.3 passo 5 do plano manda fazer no fim), ficou com Angular 22.3.2 e 0 erros. O mesmo vai acontecer a quem fizer o *How to test* sem `-V` (ver §5).
- **Lockfile do backend: além do `@types/node`/`undici-types`, o `punycode` passa de `"devOptional": true` a `"dev": true`.** Reclassificação feita pelo próprio `npm install` (a cadeia que o tornava opcional mudou com o `@types/node` novo); não muda a versão instalada.
- **Formatação do job `build`:** a linha em branco que estava entre `build:` e `runs-on:` deu lugar ao `name: build`, como no job `audit`.
- **O comentário da linha 1 do workflow** ("…run tests across different versions of node") deixou de ser verdade (uma só versão, e o job não corre testes) e nenhum PR do plano o corrigia; depois da análise ao diff passou a descrever o que o workflow faz (build do backend e do frontend em Node 26.x e `npm audit`).
- **Badge e tabela do `README.md` em Node 26 já neste PR** (o plano deixava-os para o PR 6): sem isso, o `README.md` dizia Node 22 nas linhas 9 e 137 e `26.x` na linha 159 até ao fecho.
- **Tipos dos commits diferentes do §6:** o `3a96ac3` é `ci:` mas inclui os `Dockerfile`, os `package.json` e os lockfiles (o §6 previa `ci`/`build(deps)`), e o `f261390` é `docs:` em vez de `docs(changes):`. Já estavam no GitHub quando a análise os apontou; não foram reescritos.
- **Porta do frontend no *How to test*:** o §4.2 do plano diz `http://localhost:4201`; o `docker-compose.yml` publica o frontend na `4200`. A porta certa é a 4200 (§5).

## 4. Por verificar

- **Checks do PR no GitHub** (*How to test* do PR 1): `build`, `audit (backend)` e `audit (frontend)` a passar, com Node 26.x no log do passo *Use Node.js 26.x*. Só existem depois do push e da abertura do PR, que não são feitos pelo agente.
- **Deploy de preview do Vercel deste PR**: tem de passar e o log do build tem de dizer Node 26.x. Precisa do PR aberto.
- **Login pelo browser**: o *How to test* pede abrir o frontend e fazer login. Foi feito por HTTP através do proxy do `ng serve` (ver §5), não clicando na página; abrir `http://localhost:4200` e fazer login à mão fica por fazer.
- **Passos manuais de §4.3 passo 2 do plano**, depois do merge: acrescentar `build` aos checks obrigatórios de `main` e `develop`; no Render, confirmar que `NODE_VERSION` não está definida e que o log do próximo deploy diz Node 26.x; no Vercel, confirmar Node 26.x no log do build. (A máquina local já tem o Node `v26.14.0`.)

## 5. Como correr a verificação

Com Node 26 (`node -v` → `v26.14.0`):

- `cd backend && npm ci && npm run build && npm run lint && npm test -- --runInBand && npm audit --audit-level=high` — prova que o lockfile novo instala limpo e que nada muda em Node 26: build passa, lint 51 erros/7 avisos (linha de base), 22 suites/213 testes, audit exit 0 (1 baixa, 21 moderadas).
- `cd frontend && npm ci && CI=1 npm run build && CI=1 npm test && CI=1 npm run build-storybook && npm audit --audit-level=high` — idem no frontend: build sem avisos, 26/26 testes, Storybook construído, audit exit 0 (9 moderadas).
- `python -c "import yaml,sys; yaml.safe_load(open('.github/workflows/node.js.yml'))"` — o workflow é YAML válido.

*How to test* do PR 1, o que foi visto:

1. `npm ci && npm run build` nos dois projetos — passam (acima).
2. `docker compose build poupame_backend poupame_frontend` — as duas imagens construídas sobre `node:26-alpine`.
3. `docker compose up -d poupame_db poupame_backend poupame_frontend` (sem o `ngrok`, que precisa de token, e sem o Storybook) — backend: `node -v` `v26.14.0`, `tsc-watch` com 0 erros, "Postgres DB loaded and connected", "TypeORM DataSource has been initialized", "Server listening on port: 3000"; `GET http://localhost:3000/docs/` → 200. Frontend: primeiro com 69 erros por causa do volume antigo de `node_modules` (§3); depois de `docker compose up -d -V --no-deps poupame_frontend`, Angular 22.3.2, "Application bundle generation complete" sem erros, `GET http://localhost:4200/` → 302. A porta do frontend no compose é a 4200 (o plano fala em 4201 "ou a porta do compose"). **Usar `docker compose up -d -V`** se a máquina já tinha contentores de antes.
4. Login através do proxy do frontend: `POST http://localhost:4200/api/auth/register` com um utilizador de teste (`b0020-pr1-teste@example.com`) → 201; `POST http://localhost:4200/api/auth/login` → 200. Este utilizador ficou na base de dados local do Docker (volume `poupame_db_data`); pode ser apagado à mão.
5. Contentores parados no fim com `docker compose stop poupame_frontend poupame_backend poupame_db`.

## 6. Inventário de alterações

- `.github/workflows/node.js.yml` — alterado (fase 1.1)
- `backend/Dockerfile` — alterado (fase 1.2)
- `frontend/Dockerfile` — alterado (fase 1.2)
- `backend/package.json` — alterado (fase 1.3)
- `backend/package-lock.json` — alterado (fase 1.3)
- `frontend/package.json` — alterado (fase 1.3)
- `frontend/package-lock.json` — alterado (fase 1.3)
- `README.md` — alterado (fase 1.4)
- `docs/changes/bugfixes/README.md` — alterado (linha do B0020)
- `docs/changes/bugfixes/B0020-vulnerabilidades-majors-node-26/README.md` — novo (spec aprovada, commit `55c7c3b`)
- `docs/changes/bugfixes/B0020-vulnerabilidades-majors-node-26/RESULT-PR1.md` — novo (este ficheiro)
