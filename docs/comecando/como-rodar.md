# Como rodar o TudoNaMesa

Guia direto ao ponto para subir o projeto localmente com Docker.

## Pré-requisitos

- Docker com o plugin Docker Compose (no Windows: Docker Desktop com WSL 2)
- Git

```bash
docker --version
docker compose version
```

## Primeira vez

```bash
# 1. Clone e entre na pasta
git clone https://github.com/CarlosEduardoAndradeVenancio/Tudo_Na_Mesa.git
cd Tudo_Na_Mesa
git switch dev

# 2. Crie o arquivo de ambiente e troque as senhas
cp .env.example .env

# 3. Suba (a primeira vez demora por causa do download e do build)
docker compose up --build
```

## Acessar

| O quê | Endereço |
| --- | --- |
| Aplicação | <http://localhost:8090> |
| Verificar a API | <http://localhost:8090/api/saude> → `{"sistema":"TudoNaMesa","status":"ok"}` |
| Painel do banco (Adminer) | <http://localhost:8091>, só com `docker compose --profile dev up` (servidor `db`, usuário e senha do `.env`) |
| Painel do banco (phpMyAdmin) | <http://localhost:8082>, só com `docker compose --profile dev up` (servidor `db`, usuário e senha do `.env`) |

Porta ocupada? Troque `WEB_PORT`, `ADMINER_PORT`, `PHPMYADMIN_PORT` ou `DOCS_PORT` no `.env` e suba de novo.

### Usuários de teste

O login é o **CPF** (com ou sem pontuação):

| Função | CPF | Senha |
| --- | --- | --- |
| Administrador | 000.000.000-00 | `admin123` |
| Garçom | 111.111.111-11 | `senha123` |
| Caixa | 222.222.222-22 | `senha123` |
| Cozinha | 333.333.333-33 | `senha123` |

## Site de documentação (opcional)

```bash
docker compose --profile docs up     # http://localhost:8092
```

O site lê `docs/` e `mkdocs.yml` direto do repositório, com recarga automática ao salvar um arquivo. Para validar os links antes de enviar:

```bash
docker compose run --rm docs build --strict
```

## Dia a dia

```bash
docker compose up -d          # sobe em segundo plano
docker compose logs -f app    # logs do Apache/PHP (os erros do PHP aparecem aqui)
docker compose down           # para (os dados do banco ficam no volume)
docker compose down -v        # para e APAGA o banco; na próxima subida schema, migrations e seed rodam de novo
./scripts/migrar.sh           # aplica as migrations novas (de um colega, por exemplo) sem apagar o banco
```

- **Alterou código** (`frontend/` ou `backend/`)? Só recarregue a página: o código é montado no container.
- **Chegou migration nova** (`database/migrations/`)? `./scripts/migrar.sh`.
- **Alterou o seed** (`database/init/`)? `docker compose down -v` e `docker compose up`: os scripts do `init/` só rodam quando o volume é criado.
- **Alterou o `docker/`** (Dockerfile, Apache, php.ini)? `docker compose up --build`.

## Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| `defina DB_PASSWORD no .env` | O `.env` não existe: `cp .env.example .env` |
| `/api/saude` responde 500 | O banco ainda está subindo ou a senha do `.env` mudou depois de criar o volume (`docker compose down -v`) |
| Mudei o schema e nada mudou | Faltou o `./scripts/migrar.sh` |
| A página não muda | Cache do navegador: Ctrl+Shift+R |
| Erro estranho na API | Veja `docker compose logs -f app`: o detalhe nunca aparece no navegador, de propósito |

Mais detalhes: [Início](../index.md), [arquitetura](../arquitetura/arquitetura-inicial.md) e [especificação](../arquitetura/especificacao.md).
