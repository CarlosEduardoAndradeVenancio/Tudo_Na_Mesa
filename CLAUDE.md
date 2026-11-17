# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

TudoNaMesa: internal management system for the Pizzaland pizzeria (comandas, pedidos, cozinha, mesas, reservas, pagamentos). Academic project (FATEC Ourinhos, Engenharia de Software II). **Everything is written in Portuguese**: code identifiers, DB tables/columns, comments, UI text, error messages, commit messages. Keep it that way.

The source of truth for requirements is `DOCUMENTAÇÃO DO DESENVOLVIMENTO.docx` (RF/RN/RNF, HU01–HU16, CAs; cite CAs by the numbering of its section 4.5). Colored shading in it marks the 2026-11-16 review (orange = changed, green = added, red = removed). Diagrams are code in `docs/arquitetura/diagramas.md` (Mermaid; use cases in `diagrams/casos-de-uso.puml`). `docs/arquitetura/especificacao.md` maps it to code: permission matrix, planned endpoints per HU, how each rule is enforced, model changes vs. the PDF (section 6), decisions pending group confirmation (section 7) and open points (section 8). Read it before implementing an HU. Domain vocabulary is fixed in `docs/referencia/glossario.md` (e.g. "Adicional", not "complemento"; "Funcionário", not "usuário").

Hard constraints (RT01, ADR 0003): PHP 8.3 **procedural** (no classes, no frameworks, no Composer), plain HTML/CSS/JS with **no libraries or build step**.

## Commands

Everything runs in Docker; there is no local PHP/Node toolchain requirement.

```bash
cp .env.example .env               # first time; compose refuses to start without DB_* vars
docker compose up --build          # app on http://localhost:${WEB_PORT:-8090}
docker compose --profile dev up    # also Adminer on ${ADMINER_PORT:-8091} and phpMyAdmin on ${PHPMYADMIN_PORT:-8082}
docker compose --profile docs up   # docs site on http://localhost:${DOCS_PORT:-8092}
docker compose run --rm docs build --strict   # validate docs links
docker compose logs -f app         # PHP errors/stack traces go ONLY here, never to the response
docker compose down -v             # wipe DB; reruns schema + migrations + seeds (needed after editing a seed)
./scripts/migrar.sh                # apply pending migrations to the existing DB (backs up first)
./scripts/backup.sh                # gzip dump into backups/ (daily via cron, RNF04)
curl localhost:8090/api/saude      # health check (also pings the DB)
```

- `frontend/` and `backend/` are bind-mounted: code edits need no rebuild. Changes under `docker/` need `--build`. `database/init/*` only run when the volume is first created, in order: `001-schema.sql` (frozen baseline) → `002-migrations.sh` → `003-seed.sql` → `004-seed-movimento.sql` (a day of comandas/pedidos in every status/pagamentos/reservas, times relative to `NOW()`).
- Seed logins (CPF + password): admin `00000000000`/`admin123`, garçom `11111111111`, caixa `22222222222`, cozinha `33333333333`, all `senha123`.
- Pure-rule tests live in `backend/testes/<modulo>_rules.php` (no framework, no DB): run one with `docker compose exec app php /var/www/backend/testes/<modulo>_rules.php` (exit code 0/1). There is no CI and no test for queries/endpoints; the rest is validated manually against the CAs. Syntax check: `php -l <file>` (or `docker compose exec app php -l <file>`). JS: `node --check` on a copy with `.mjs` extension (files use top-level `await`).
- Query the DB: `docker compose exec db mariadb -u"$DB_USER" -p"$DB_PASSWORD" "$DB_NAME"`.

## Architecture

Single Apache container serves `frontend/` at `/` and the API at `/api` (same origin: session cookie works, no CORS). Only `backend/public/` is exposed; `FallbackResource` sends every `/api/*` request to `backend/public/index.php`.

### Backend request flow

`public/index.php` → `src/bootstrap.php` (installs error/exception handlers, loads `core/*`, then **globs every `modules/*/*.php`**, then `routes.php`) → `sessao_iniciar()` → `despachar()` in `core/router.php`.

- **All endpoints and their permissions live in `src/routes.php`**: `rota('POST', '/comandas', 'comandas_abrir', ['garcom', 'caixa'])`. Access is `PUBLICA` (null), `LOGADO` ([]) or a list of funções; `administrador` always passes. The router alone returns 401/403/404/405 and checks permission before calling the handler; handlers never re-check roles. URL params (`{id}`) arrive as the handler's `array $params`.
- Passwords are chosen by the administrador when creating or editing a funcionário (min. 8 chars, `autenticacao_validar_senha`); there is no temporary password or self-service password change.
- The session stores only `id_funcionario`. `usuario_logado()` (core/auth.php) reloads name/funções/ativo from the DB once per request by calling `autenticacao_buscar_usuario()` from the `autenticacao` module, so deactivation or role changes take effect immediately.
- Because module files are auto-loaded with `require_once` in arbitrary order, they must **only declare functions/constants** (no top-level code). There are no namespaces, so **every function is prefixed with its module name** (`reservas_tem_conflito`).
- Per module: `handlers.php` (HTTP in/out; no SQL), `rules.php` (pure decisions from arguments; no HTTP, no SQL), `queries.php` (SQL only, via `consultar`/`consultar_um`/`executar`/`transacao` from `core/db.php`). Cross-module calls go to the other module's rules, never its SQL. `cardapio` and `autenticacao` are the reference modules. Implemented: autenticacao, cardapio, funcionarios, mesas, reservas (HU03), comandas, pedidos, cozinha, pagamentos, reports (HU14 pedidos, HU15 pagamentos), backup (RNF04: admin downloads SQL dump / JSON / per-table CSV; daily `scripts/backup.sh` for cron). Comanda transfer is `PUT /comandas/{id}` with another mesa.
- Core helpers worth knowing: `entrada_json()`, `campo_texto($dados, 'campo')` (rejects non-scalars with 400), `resposta_json()`, `erro($status, $msg, $codigo = null)` (all `never`-returning), `transacao(fn)` (rolls back on any throwable; calling `erro()` inside it is also safe because `exit` closes the non-persistent connection without commit), `violou_restricao_unica($e, 'uq_...')` to map duplicate-key errors to 409.
- Warnings are converted to `ErrorException`; any uncaught throwable becomes a generic 500 with the detail logged. `display_errors` is off via `docker/php/php.ini`.
- Error convention: 400 malformed request, 409 conflict with current state, 422 business-rule violation. Error bodies are `{"erro": "mensagem em português"}`.

### Frontend

Multi-page, ES modules, no bundler. Each screen is `frontend/features/<tela>/index.html` + `index.js` (+ optional `index.css`), with the **same name as the backend module** (exception: `reservas` has no screen; HU03 is done from the `mesas` screen).

- **Who can open each screen is declared once in `TELAS` (`assets/js/navegacao.js`)**; it must mirror `routes.php`. The `inicio` menu is generated from it.
- Every screen script starts with `const usuario = await abrirTela('<tela>')` (`assets/js/layout.js`), which checks login/role via `/autenticacao/me` and builds the header.
- All API calls go through `api()` (`assets/js/api.js`), which throws `ErroApi` and redirects to the login on 401. `redirecionar()` returns a never-resolving promise so code after it doesn't run.
- Live screens (cozinha, mesas, comandas, pedidos) use `iniciarPolling(fn, 3000)` from `assets/js/polling.js` (polling instead of SSE/WebSocket, ADR 0006).
- Apache sends a strict CSP (`default-src 'self'`): **no inline `<script>` or `style=""`**. Render API data with `textContent`/`createElement`, never `innerHTML`. Use absolute paths (`/assets/js/api.js`). Colors come from CSS variables in `assets/css/global.css` (dark + orange theme from the prototypes).
- `features/cardapio/index.js` is the model for read screens; `features/autenticacao/login.js` for forms.

### Database (`database/init/001-schema.sql`, MariaDB 11.4)

- PK `id_<entidade>`; FKs reuse the referenced PK name; named constraints `uq_`/`ck_`/`fk_`/`idx_`. Lowercase ENUM values.
- Nothing is deleted: entities are deactivated (`ativo`/`ativa`) or change `status`. Only exception: a reserva is deleted when the client gives up (no `status`; `ON DELETE CASCADE` on `reserva_mesas`). Comandas are `aberta`/`encerrada` (paid)/`cancelada` (only with no valid pedido, with `motivo`).
- Derived values are never stored: mesa situation comes from the view `vw_situacao_mesas` (inativa > ocupada (open comanda) > reservada (from 1 h before the reserva, RN07) > livre); pedido/comanda totals are computed with `SUM` in SQL (money is `DECIMAL(10,2)`; `float` only for display).
- `pedido_itens` / `pedido_item_adicionais` copy the **price** at order time (RN03); the name comes from `itens_cardapio` by `JOIN`. Item-level cancel is the `cancelado` flag. Edits/cancellations write `pedido_historico` with a mandatory `motivo` (enforced by CHECK).
- Login is by CPF, stored as 11 digits only (`autenticacao_normalizar_cpf` strips formatting).
- Multi-write operations (payment + closing comanda, reservations, comanda edit/transfer) must use `transacao()`; availability checks (RN05 reservation overlap: `inicio_novo < fim_existente AND fim_novo > inicio_existente`) need `SELECT ... FOR UPDATE` inside the transaction.
- **Schema changes are migrations**: never edit `001-schema.sql`; add `database/migrations/AAAA-MM-DD-descricao.sql` and run `./scripts/migrar.sh` (applied files are tracked in `migrations_aplicadas`; never edit a migration already merged). See `database/README.md`.
- Any schema change must also be recorded in the V2 table of `docs/arquitetura/especificacao.md` (section 6), which feeds section 5.10 of the PDF.
- Timezone is `America/Sao_Paulo` in both PHP and MariaDB (`NOW()` in the view depends on it).

## Git workflow (`docs/guia/fluxo-de-desenvolvimento.md`)

Branch from `dev`: `feature/<modulo>-<resumo>`, `fix/...`, `docs/...`, `chore/...`. PRs go to `dev` (reviewed by another member); `dev` → `main` at sprint end. Commits: `tipo(área): descrição` in Portuguese, with tipo in `feat|fix|docs|style|refactor|chore` and área = module name or `docker`/`banco`/`estrutura`.
