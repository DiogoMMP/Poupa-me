# B0019 — Resultado do PR 1: Dependabot desbloqueado e agrupado

| | |
| :--- | :--- |
| **Tipo** | Bugfix (issue [#93](https://github.com/DiogoMMP/poupa-me/issues/93)) |
| **PR** | PR 1 de 5 — branch `fix/vulnerabilidades-dependencias-1-dependabot` (base: `develop`) |
| **Estado** | Implementado; os passos do *How to test* que só podem correr depois do merge estão por verificar (§4) |
| **Build** | Não aplicável: o PR só altera YAML do GitHub e registos, nenhum ficheiro de `backend/` ou `frontend/`. Os três YAML alterados fazem parse com PyYAML 6.0.3 (linha de base: os mesmos três ficheiros já faziam parse antes) |
| **Testes** | Nenhum teste npm aplicável; 0 novos. A regex nova do `check-branch-name` foi testada à mão em bash (§5) |
| **Commits** | 5: os 4 de §6 do README (`ci: aceita branches do dependabot no check-branch-name`, `ci: não valida o título dos prs do dependabot`, `ci(dependabot): agrupa as atualizações e ignora majors do angular`, `docs(changes): regista B0019, vulnerabilidades nas dependências`) e um 5.º com as correções da análise antes do PR (§3) |

## 1. O que foi fechado

- **A.** `branch-guard.yml`, job `check-branch-name`: a regex passa a `^((feature|fix|refactor|docs|style|test|build|ci|chore|perf|revert)/.+|dependabot/.+)$` e a mensagem de erro menciona `dependabot/`. Fechado no código; o efeito nos PRs do Dependabot só se vê depois do merge (§4).
- **B.** `pr-title.yml`, job `validate-title`: `if: github.event.pull_request.user.login != 'dependabot[bot]'` a seguir a `runs-on`, com o comentário pedido. Fechado no código; idem.
- **C.** `dependabot.yml`: conteúdo substituído exatamente pelo do README §3 PR 1 passo 3 (grupos `backend-producao`/`backend-desenvolvimento` no backend; `angular`, `storybook`, `frontend-producao`, `frontend-desenvolvimento` e 7 regras `ignore` no frontend, mais uma 8.ª para o `@angular-devkit/architect`, ver §3). Fechado no código; a leitura pelo GitHub só se confirma depois do merge.
- **J (índice).** Linha do B0019 acrescentada a `docs/changes/bugfixes/README.md` com estado `Em curso (PR 1 de 5)`. Fechado.

## 2. Pontos a decidir

- **`CodeRabbit` obrigatório nos PRs do Dependabot** (risco do README §5). Não foi possível confirmar antes do merge. Consequência operacional: se o CodeRabbit continuar a aparecer como *skipping* nos PRs de bots, os PRs do Dependabot ficam `BLOCKED` mesmo com `check-branch-name` e `validate-title` verdes, e nenhum pode ser merged até alguém desligar a obrigatoriedade do CodeRabbit para bots ou configurar o CodeRabbit para os rever. Confirmar com `gh pr view <n> --json mergeStateStatus` no *How to test*. O mesmo para o check obrigatório `Vercel`, que pode recusar o deploy de commits do `dependabot[bot]` (autor que não é membro da equipa): ver o estado dele no mesmo PR.
- **As regras `ignore` também se aplicam às *security updates* do Dependabot.** *(Corrigido no `RESULT-PR5.md` §2: na prática não travam — o Dependabot abriu os #134–#136 com majors parciais do Angular.)* Consequência operacional: uma vulnerabilidade cuja única correção seja um major do Angular/Storybook/ngx-charts, ou um minor do TypeScript, do zone.js ou do `@angular-devkit/architect`, aparece como alerta em *Security and quality* mas sem PR automático; tem de ser tratada à mão com `ng update` (o job `audit` do PR 5 é a rede de segurança). É a consequência assumida da decisão de subir esses pacotes à mão.

## 3. Desvios ao plano aprovado

- **8.ª regra `ignore` no `dependabot.yml`, para o `@angular-devkit/architect` (major e minor)** — acrescentada depois da análise de código antes do PR, com o OK do utilizador. O `architect` segue o Angular em 0.x (`^0.2003.0` = Angular 20), por isso a passagem para a linha do Angular seguinte é, para o Dependabot, um *minor*, que o ignore de majors de `@angular-devkit/*` não apanha; sem esta regra, o grupo `angular` traria o `architect` de outro Angular com o resto parado.
- Os três YAML ficam com LF no repositório, como os restantes workflows (`git ls-files --eol`: `i/lf`); o CRLF só existe na cópia local (`core.autocrlf`). A falta de newline final do `branch-guard.yml` mantém-se, como estava.

## 4. Por verificar

- **`@dependabot rebase` num PR aberto do Dependabot (ex.: #111) e os checks `check-branch-name` verde e `validate-title` *skipped*** — só pode correr depois do merge em `develop`, porque os workflows usados são os do branch base.
- **`gh pr view <n> --json mergeStateStatus` não dá `BLOCKED`** nesse PR — depois do merge (ver §2).
- **Um PR do utilizador com título com maiúscula depois de `tipo:` continua a falhar o `validate-title`** — precisa de um PR real no GitHub. Pela leitura do diff, o `if` só exclui `dependabot[bot]`, por isso a regra para outros autores fica igual, mas não foi visto a correr.
- ***Insights → Dependency graph → Dependabot* sem erro de configuração para `/backend` e `/frontend`** — o GitHub só lê o `dependabot.yml` do branch por defeito; só depois do merge. O parse YAML local não valida o esquema do Dependabot (nomes de chaves, valores de `update-types`).
- **Passos manuais de §4.3** (fechar #100–#109 e #111–#115, etc.) — não são deste agente.

## 5. Como correr a verificação

- `python -c "import sys,yaml;yaml.safe_load(open(sys.argv[1],encoding='utf-8'))" <ficheiro>` para `.github/dependabot.yml`, `.github/workflows/branch-guard.yml` e `.github/workflows/pr-title.yml` — prova que os três são YAML válido. Resultado: OK nos três. Lido o resultado, o `dependabot.yml` tem os 2 grupos em `/backend`, os 4 grupos (pela ordem `angular`, `storybook`, `frontend-producao`, `frontend-desenvolvimento`) e 7 `ignore` em `/frontend`; o `if` do `validate-title` é a expressão pedida.
- Regex do `check-branch-name`, testada em bash com `[[ "$b" =~ $pattern ]]` — prova que aceita o Dependabot sem alargar a regra: aceites `dependabot/npm_and_yarn/backend/foo`, `fix/x`, `feature/y`; rejeitados `Dependabot/x`, `foo/bar`, `dependabot/`, `main`.
- *How to test* do PR 1 (README §4.2): só a parte de antes do merge (parse YAML) foi corrida; o resto está em §4.

## 6. Inventário de alterações

- `.github/workflows/branch-guard.yml` — alterado
- `.github/workflows/pr-title.yml` — alterado
- `.github/dependabot.yml` — alterado
- `docs/changes/bugfixes/README.md` — alterado (linha do B0019)
- `docs/changes/bugfixes/B0019-vulnerabilidades-dependencias/README.md` — novo (o spec aprovado; não alterado por este agente)
- `docs/changes/bugfixes/B0019-vulnerabilidades-dependencias/RESULT-PR1.md` — novo
