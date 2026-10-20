# Bem-vindo(a) ao TudoNaMesa

Sistema interno de gestão da **Pizzaland** (comandas, pedidos, cozinha, mesas, reservas e pagamentos). Este site reúne toda a documentação do projeto — do primeiro passo de quem nunca programou até os detalhes de arquitetura.

!!! tip "Você é novo no projeto?"
    Comece pela **trilha do iniciante** abaixo. Não pule direto para a arquitetura: primeiro entenda o caminho que um dado percorre.

## Trilha do iniciante

- [ ] **1. Rode o projeto** — siga o [Como rodar](comecando/como-rodar.md) e faça login com um usuário de teste.
- [ ] **2. Entenda o caminho de um dado** — leia [Entenda o projeto](comecando/entenda-o-projeto.md).
- [ ] **3. Rastreie uma requisição** — abra o DevTools, veja o `/api/cardapio` e siga o código até o banco.
- [ ] **4. Faça os exercícios** — [Roteiro de apresentação](comecando/roteiro-apresentacao.md#exercícios-de-onboarding).
- [ ] **5. Implemente uma HU** — use o tutorial do [Guia do desenvolvedor](guia/guia-do-desenvolvedor.md#8-tutorial-implementando-uma-hu-de-ponta-a-ponta).

## Atalhos

| Quero... | Vá para |
| --- | --- |
| Rodar o projeto no meu computador | [Como rodar](comecando/como-rodar.md) |
| Entender como o sistema funciona | [Entenda o projeto](comecando/entenda-o-projeto.md) |
| Consultar comandos e regras rápidas | [Cartão de bolso](comecando/cheatsheet.md) |
| Aprender a implementar uma funcionalidade | [Guia do desenvolvedor](guia/guia-do-desenvolvedor.md) |
| Saber quem pode acessar o quê | [Especificação](arquitetura/especificacao.md) |
| Entender uma decisão técnica | [Decisões e trade-offs](arquitetura/decisoes-e-trade-offs.md) / [ADRs](arquitetura/adr/0001-monorepo-com-fronteiras-cliente-servidor.md) |
| Conferir o vocabulário do domínio | [Glossário](referencia/glossario.md) |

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

Em uma frase: **a tela pede, a rota confere, o handler recebe, a regra decide, a consulta busca no banco e a resposta volta em JSON**.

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

## Sobre este site

O site é gerado com **MkDocs Material** a partir dos arquivos Markdown do repositório (pasta `docs/`). Para rodar localmente:

```bash
docker compose --profile docs up
```

Depois abra <http://localhost:8092>.

!!! note "Documentação também disponível no GitHub"
    Todos os arquivos são Markdown e podem ser lidos direto no repositório. O site só deixa a navegação, a busca e os diagramas mais confortáveis.
