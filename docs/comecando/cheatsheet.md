# Cartão de bolso — TudoNaMesa

Uma página para consultar no dia a dia. Para entender com calma, leia [`entenda-o-projeto.md`](entenda-o-projeto.md).

## O caminho de um dado

```mermaid
flowchart LR
    T["Tela<br/>frontend"] -->|"api('/...')"| A["/api<br/>index.php"]
    A --> R["routes.php<br/>rota + permissão"]
    R --> H["handlers.php<br/>recebe"]
    H --> RU["rules.php<br/>decide"]
    H --> Q["queries.php<br/>SQL com ?"]
    Q --> DB[("MariaDB")]
    DB --> Q --> H
    H -->|"JSON"| T
```

## Onde coloco meu código?

| Preciso de... | Vai em... |
| --- | --- |
| SQL | `backend/src/modules/<modulo>/queries.php` |
| Regra de negócio | `backend/src/modules/<modulo>/rules.php` |
| Endpoint | `handlers.php` + linha em `backend/src/routes.php` |
| Tela | `frontend/features/<tela>/` + entrada em `TELAS` (`assets/js/navegacao.js`) |
| Algo compartilhado no front | `frontend/assets/` |
| Algo técnico comum | `backend/src/core/` |
| Mudar tabela | `database/init/001-schema.sql` |

## Regras de ouro

1. **SQL só em `queries.php`** — sempre com `?`, nunca juntando valores.
2. **Regra só em `rules.php`** — sem HTTP e sem SQL.
3. **Handler só recebe e responde.**
4. **Rota nova = handler + `routes.php` + (tela em `TELAS`).**
5. **Nunca `innerHTML` com dados** — use `textContent`.
6. **Tudo em português** e **nunca commite o `.env`**.

## Dia a dia

```bash
cp .env.example .env            # só na primeira vez
docker compose up --build       # subir
docker compose up -d            # subir em segundo plano
docker compose logs -f app      # ver erros do PHP
docker compose down -v          # apagar o banco (recria schema + migrations + seed)
./scripts/migrar.sh             # aplicar migrations novas sem apagar o banco
docker compose exec app php -l caminho/arquivo.php   # checar sintaxe
```

## Git

```bash
git switch dev && git pull                 # atualizar a dev
git switch -c feature/minha-tarefa         # criar a branch
git add caminho/do/arquivo
git commit -m "feat(modulo): descrição"    # commits pequenos
git push -u origin feature/minha-tarefa    # enviar
# abrir PR para dev e pedir revisão
```

## Deu erro? Olhe aqui

| Situação | Onde olhar |
| --- | --- |
| Erro estranho na API | `docker compose logs -f app` (o detalhe não aparece no navegador) |
| 401 | Não está logado / sessão expirou |
| 403 | Sem permissão |
| 404 | Rota não existe — confira `routes.php` |
| 405 | Método errado (GET × POST) |
| 422 | Regra de negócio violada |
| Mudei o banco e nada mudou | Migration: `./scripts/migrar.sh`; seed: `docker compose down -v` |
