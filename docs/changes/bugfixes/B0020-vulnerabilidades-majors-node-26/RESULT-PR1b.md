# B0020 — Resultado do PR 1b: `openapi-types` como dependência direta (lockfiles do Dependabot em Node 26)

| | |
| :--- | :--- |
| **Tipo** | Bugfix — PR fora do plano (desvio ao §6 da spec), consequência do PR 1 |
| **PR** | 1b — branch `fix/vulnerabilidades-majors-node-26-1b-openapi-types` (base: `develop` @ `339f8b3`, depois do merge do PR 1, #141) |
| **Estado** | Implementado |
| **Build / testes** | Node `v26.14.0`, backend: `npm ci` limpo passa; `npm run build` passa; `npm test -- --runInBand` 22 suites, 213 testes a passar (igual à linha de base); `npm audit --audit-level=high` exit 0. Nenhum teste novo (só dependências) |
| **Commits** | um `fix(deps)` com o `package.json`, o lockfile e este RESULT |

## 1. O problema

Depois do merge do PR 1 (#141), os PRs do Dependabot do backend (#130, #131, #133 e #100), já com *rebase* sobre a `develop`, falham no job `build`:

```
npm error `npm ci` can only install packages when your package.json and package-lock.json or npm-shrinkwrap.json are in sync.
npm error Missing: openapi-types@12.1.3 from lock file
```

- O `openapi-types` é uma *peer dependency* obrigatória (`>=7`) do `@apidevtools/swagger-parser`, que vem pelo `swagger-jsdoc`. Está no `backend/package-lock.json` desde o primeiro commit (`72b1ede`), como `"node_modules/openapi-types"` com `"peer": true` — a única *peer* do lockfile.
- Quando o Dependabot regenera o lockfile, essa entrada desaparece e as outras ficam (comparado o lockfile da `develop` @ `339f8b3` com o do #130 @ `104a5d1`).
- Com o Node 22 (npm 10) o `npm ci` tolerava a *peer* em falta; com o Node 26 (npm 11, PR 1) passa a falhar. O PR 1 não mudou o lockfile nesse ponto: só tornou o CI mais estrito.
- O #139 (frontend) passa: o lockfile do frontend não tem nenhuma entrada `"peer": true` que o Dependabot tire.

## 2. O que foi feito

- `backend/package.json`: `"openapi-types": "^12.1.3"` em `dependencies` (instalado com `npm install openapi-types@^12.1.3 --save`), porque o `swagger-jsdoc` está em `dependencies` e o `swagger-parser` precisa dele em runtime.
- `backend/package-lock.json`: o `openapi-types` 12.1.3 passa a dependência direta (sai o `"peer": true` da entrada; a versão não muda) e aparece em `dependencies` do bloco raiz.

Como deixa de ser uma *peer* implícita, qualquer versão do npm o mantém no lockfile, incluindo a do Dependabot.

## 3. Desvios ao plano aprovado

- **PR extra, não previsto no §6.** O problema só apareceu depois do merge do PR 1. Decisão do utilizador (2026-12-08): PR pequeno já, antes dos PRs 2 e 3, para desbloquear o Dependabot, em vez de o juntar ao PR 2.
- O índice dos bugfixes não é tocado (só o PR 1 e o PR 6 mexem nele, pelo §6); o PR 6 liga este RESULT.

## 4. Por verificar

- **Os PRs do Dependabot do backend a passar no `build`** depois deste merge: o Dependabot tem de regenerar os lockfiles (com conflito no `package.json`/lockfile fá-lo sozinho; senão, `@dependabot recreate`). Não dá para provar antes do merge, porque o lockfile é gerado pelo Dependabot.

## 5. Como correr a verificação

Com Node 26: `cd backend && npm ci && npm run build && npm test -- --runInBand && npm audit --audit-level=high` — instala limpo a partir do lockfile novo, build passa, 22 suites/213 testes, audit exit 0. `grep -n '"node_modules/openapi-types"' -A6 package-lock.json` — a entrada já não tem `"peer": true`.

## 6. Inventário de alterações

- `backend/package.json` — alterado
- `backend/package-lock.json` — alterado
- `docs/changes/bugfixes/B0020-vulnerabilidades-majors-node-26/RESULT-PR1b.md` — novo (este ficheiro)
