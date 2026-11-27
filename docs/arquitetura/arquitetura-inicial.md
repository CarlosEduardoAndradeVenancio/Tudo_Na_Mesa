# Arquitetura

Como o código do TudoNaMesa é organizado e por quê. As regras do negócio, as permissões e os endpoints estão em [`especificacao.md`](especificacao.md); as decisões e suas alternativas, em [`adr/`](adr/0001-monorepo-com-fronteiras-cliente-servidor.md).

## 1. Decisões principais

| Tema | Decisão | ADR |
| --- | --- | --- |
| Repositório | Monorepo: `frontend/`, `backend/`, `database/`, `docker/` | [0001](adr/0001-monorepo-com-fronteiras-cliente-servidor.md) |
| Linguagens | PHP 8.3 **procedural**, HTML, CSS e JavaScript puros, **sem frameworks nem bibliotecas** (RT01) | [0003](adr/0003-api-procedural-com-rotas-e-sessao.md) |
| Ambiente | Docker Compose: `php:8.3-apache` + `mariadb:11.4` (substitui o XAMPP) | [0002](adr/0002-php-apache-mariadb-em-docker.md) |
| Servidor | Um Apache serve o frontend em `/` e a API em `/api` (mesma origem, sem CORS) | [0002](adr/0002-php-apache-mariadb-em-docker.md) |
| API | Front controller único + tabela de rotas com permissões, respostas JSON | [0003](adr/0003-api-procedural-com-rotas-e-sessao.md) |
| Autenticação | Sessão PHP com cookie `HttpOnly` + `SameSite=Strict` | [0003](adr/0003-api-procedural-com-rotas-e-sessao.md) |
| Modelo | Situação da mesa calculada; funções acumuláveis; comanda como entidade | [0004](adr/0004-modelo-de-atendimento-e-permissoes.md), [0005](adr/0005-comanda-como-entidade.md) |
| Tempo real | Polling a cada 2–3 s (RNF02) | [0006](adr/0006-polling-em-vez-de-sse.md) |
| Frontend | Multipágina: uma pasta por tela, JS em módulos nativos (`import`) | — |
| Organização | Por funcionalidade, com os **mesmos nomes** no front e no back | — |
| Testes | Por enquanto manuais, pelos critérios de aceitação (CA01–CA13 da seção 4.5) | — |

## 2. Visão geral

```text
Navegador ──► Apache (container "app")
               ├─ /          → frontend/            (HTML, CSS, JS estáticos)
               └─ /api/*     → backend/public/index.php  (front controller)
                                  └─ routes.php → handler → rules / queries → MariaDB (container "db")
```

- O frontend **nunca** fala com o banco; só chama `/api/...` por `assets/js/api.js`.
- Só `backend/public/` é exposto pelo Apache. O código em `backend/src/` não é acessível pelo navegador.
- Front e API estão na mesma origem: o cookie de sessão funciona direto e não há CORS.

## 3. Estrutura de pastas

```text
Tudo_Na_Mesa/
├── README.md · mkdocs.yml · compose.yaml · .env.example
├── docker/
│   ├── Dockerfile
│   ├── apache/000-default.conf     front em /, API em /api, cabeçalhos de segurança
│   └── php/php.ini                 erros só no log, fuso, sessão
├── database/
│   ├── init/001-schema.sql         modelagem V2 (linha de base, congelada)
│   ├── init/002-migrations.sh      aplica as migrations na criação do volume
│   ├── init/003-seed.sql           dados de desenvolvimento
│   ├── init/004-seed-movimento.sql um dia de movimento (comandas, pedidos, pagamentos)
│   └── migrations/                 mudanças de schema depois da linha de base
├── scripts/
│   ├── backup.sh                   backup diário (cron)
│   └── migrar.sh                   aplica as migrations pendentes
├── docs/
│   ├── index.md                    home do site de documentação
│   ├── comecando/                  guias para iniciantes
│   ├── guia/                       guia do desenvolvedor e fluxo de trabalho
│   ├── arquitetura/                este arquivo, especificação, trade-offs e ADRs
│   └── referencia/                 glossário
├── backend/
│   ├── public/index.php            front controller (único arquivo PHP exposto)
│   └── src/
│       ├── bootstrap.php           carrega núcleo, módulos e rotas
│       ├── routes.php              TABELA DE ROTAS (rota + funções permitidas)
│       ├── core/                   http.php · db.php · auth.php · router.php
│       └── modules/<modulo>/       handlers.php · queries.php · rules.php
└── frontend/
    ├── index.html · index.js       leva para o login ou para o início
    ├── assets/
    │   ├── css/global.css          variáveis de cor, reset, componentes
    │   ├── img/                    ícones
    │   └── js/                     api.js · navegacao.js · guard.js · layout.js · polling.js
    └── features/<tela>/            index.html · index.js · (index.css)
```

Módulos/telas: `autenticacao`, `inicio` (só front), `cardapio`, `funcionarios`, `mesas`, `reservas`, `comandas`, `pedidos`, `cozinha`, `pagamentos` e `sistema` (só back, para `/api/saude`).

### Onde cada coisa vai

| Preciso de… | Vai em… |
| --- | --- |
| Um SQL novo | `backend/src/modules/<modulo>/queries.php` |
| Uma regra (ex.: RN05, RN06) | `backend/src/modules/<modulo>/rules.php` |
| Um endpoint | Handler em `handlers.php` **e** uma linha em `backend/src/routes.php` |
| Algo técnico usado por vários módulos | `backend/src/core/` |
| Uma regra de negócio usada por vários módulos | No módulo dono da regra (os outros chamam a função dele) |
| Uma tela nova | `frontend/features/<tela>/` + entrada em `TELAS` (`assets/js/navegacao.js`) |
| Algo usado por várias telas | `frontend/assets/` |
| Mudar uma tabela | `database/init/001-schema.sql` + tabela V2 da `especificacao.md` |

## 4. Backend

### 4.1 Camadas de um módulo (sem OOP)

| Arquivo | Responsabilidade | Pode usar |
| --- | --- | --- |
| `handlers.php` | Lê a requisição, chama regras e queries, devolve JSON | `entrada_json()`, `campo_texto()`, `resposta_json()`, `erro()`, `usuario_logado()`, regras, queries |
| `rules.php` | Decide: valida, calcula, aplica RNs. **Sem HTTP e sem SQL** | só os argumentos que recebe |
| `queries.php` | SQL via `consultar()`, `consultar_um()`, `executar()`, `transacao()` | `core/db.php` |

Como PHP procedural não tem namespaces, **toda função começa com o nome do módulo**: `autenticacao_login`, `comandas_abrir`, `reservas_tem_conflito`. Isso evita colisão de nomes e mostra de onde a função vem.

Por que separar `rules.php`: funções que só recebem argumentos e devolvem uma decisão são fáceis de entender, de revisar e, quando o grupo quiser, de testar automaticamente.

### 4.2 Fluxo de uma requisição

1. O Apache manda tudo de `/api/*` para `backend/public/index.php` (`FallbackResource`).
2. `bootstrap.php` carrega o núcleo, todos os módulos (`glob`) e a tabela de rotas.
3. `despachar()` encontra a rota e chama `exigir_acesso()`: 401 sem login, 403 sem permissão, 404/405 automáticos.
4. O handler só cuida do caso feliz e dos erros de negócio (`erro(422, '...')`, `erro(409, '...')`).
5. Qualquer exceção ou warning não tratado vira um 500 genérico; o detalhe vai para `docker compose logs -f app`.

### 4.3 Sessão e permissões

- A sessão guarda só o `id_funcionario`. A cada requisição, `usuario_logado()` relê nome, funções e `ativo` no banco: inativar alguém ou mudar suas funções vale na hora.
- A checagem de permissão acontece **só no roteador**, a partir da linha de `routes.php`. Isso é o que protege as rotas (RNF03); a proteção do frontend apenas melhora a experiência.

## 5. Frontend

- **Uma tela = uma pasta** em `frontend/features/<tela>/`. Todo `index.js` começa com `const usuario = await abrirTela('<tela>');`, que confere login e permissão e monta o cabeçalho.
- **Quem pode abrir cada tela** fica em um lugar só: `TELAS`, em `assets/js/navegacao.js`. A tela inicial monta o menu a partir dele.
- Falar com a API **só** por `api()`: trata JSON, erros (`ErroApi`), sessão expirada (vai ao login).
- Dados frescos: `iniciarPolling(funcao, 3000)`, que pausa com a aba escondida.
- **Nunca** use `innerHTML` com dados da API ou do usuário: use `textContent` / `createElement` (XSS).
- **Nada de** `<script>` ou `style=""` inline: a CSP do Apache bloqueia.
- CSS: use as variáveis de `global.css` (cores dos protótipos), mobile-first. CSS de uma tela só fica na pasta dela.
- `features/cardapio/` é o modelo de tela de leitura; `features/autenticacao/login.js`, o de formulário.

## 6. Ambiente Docker

| Serviço | Imagem | Porta | Função |
| --- | --- | --- | --- |
| `app` | `php:8.3-apache` (build de `docker/`) | `WEB_PORT` (8090) | Apache + PHP. `frontend/` e `backend/` são **montados**: salvou, recarregou |
| `db` | `mariadb:11.4` | — | Banco; volume `db_data`; roda `database/init/` na criação; fuso `America/Sao_Paulo` |
| `adminer` | `adminer:4` (perfil `dev`) | `ADMINER_PORT` (8091) | Painel do banco, só em desenvolvimento |

Credenciais ficam em `.env` (fora do Git); o compose recusa subir sem elas. Passo a passo em [`como-rodar.md`](../comecando/como-rodar.md).

## 7. Boas práticas adotadas na base

- **SQL:** sempre prepared statements (`?`), nunca concatenar valores. `EMULATE_PREPARES` desligado.
- **Transações:** `transacao()` em operações com mais de uma escrita; `SELECT ... FOR UPDATE` nas checagens de disponibilidade (reserva, transferência).
- **Dinheiro:** `DECIMAL(10,2)` no banco e totais somados no SQL; `float` só para exibir.
- **Senhas:** `password_hash()`/`password_verify()`; mensagem única "CPF ou senha inválidos"; tempo de resposta igual para CPF existente ou não; senha definida pelo administrador (mínimo de 8 caracteres).
- **Sessão:** `session_regenerate_id(true)` no login; cookie `HttpOnly`, `SameSite=Strict` e `Secure` quando houver HTTPS; `session.use_strict_mode`.
- **Entrada:** validar no backend (o `required` do HTML não basta); `campo_texto()` recusa tipos errados com 400.
- **Saída:** `textContent` no front; JSON com `Cache-Control: no-store` no back.
- **Erros:** detalhe no log, mensagem genérica para o cliente; `display_errors` desligado.
- **Cabeçalhos:** CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`.
- **Dados:** nada é apagado (inativar/status); dados pessoais tratados conforme a LGPD (RNF06).
- **Nomes:** PHP `snake_case` com prefixo do módulo; tabelas e colunas `snake_case` em português; JS `camelCase` em português.
- **Git:** ver [`fluxo-de-desenvolvimento.md`](../guia/fluxo-de-desenvolvimento.md).
