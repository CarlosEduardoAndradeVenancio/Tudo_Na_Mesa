# 0001 — Monorepo com fronteiras entre cliente, servidor e banco

**Status:** aceita

**Contexto:** a equipe é pequena e está começando; o sistema tem frontend, API, banco e ambiente Docker, que mudam juntos a cada história.

**Decisão:** um único repositório, com diretórios independentes: `frontend/`, `backend/`, `database/`, `docker/` e `docs/`. O frontend só conversa com o backend pela API (`/api`); só o backend acessa o banco.

**Alternativas consideradas:** um repositório para o frontend e outro para o backend. Rejeitada porque cada história exigiria dois pull requests sincronizados e duas configurações de ambiente.

**Consequências:** uma história (tela + endpoint + tabela) cabe em uma branch e um pull request. As fronteiras são mantidas por convenção e revisão, não pela estrutura do repositório: nada de SQL no frontend nem HTML no backend.
