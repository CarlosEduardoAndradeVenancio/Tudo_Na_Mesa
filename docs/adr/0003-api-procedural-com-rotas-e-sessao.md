# 0003 — API procedural com rotas explícitas e sessão PHP

**Status:** aceita

**Contexto:** a equipe conhece PHP procedural e ainda não usa orientação a objetos nem frameworks. Mesmo assim, o RNF03 exige que cada rota seja protegida pela função do funcionário.

**Decisão:**
- Um front controller (`backend/public/index.php`) recebe todas as requisições de `/api`.
- Uma **tabela de rotas** (`backend/src/routes.php`) liga método + caminho a uma função e declara quem pode acessá-la: `rota('POST', '/comandas', 'comandas_abrir', ['garcom', 'caixa']);`. O roteador responde 401/403/404/405 sozinho.
- Código **procedural organizado por módulo** (`handlers.php`, `rules.php`, `queries.php`), com o nome do módulo como prefixo das funções no lugar de namespaces.
- Autenticação por **sessão PHP** com cookie `HttpOnly` e `SameSite=Strict`. A sessão guarda só o id do funcionário; funções e situação são relidas do banco a cada requisição.

**Alternativas consideradas:** um framework (Laravel, Slim), que traz curva de aprendizado e foge da RT01; um arquivo PHP por endpoint, que espalha a checagem de permissão e facilita esquecer uma; tokens JWT, desnecessários com front e API na mesma origem.

**Consequências:** todas as permissões ficam visíveis em um arquivo e são checadas em um único ponto. As regras de negócio ficam isoladas em funções puras, fáceis de revisar e de testar. Em troca, a disciplina de camadas (nada de SQL no handler) depende de revisão nos pull requests.
