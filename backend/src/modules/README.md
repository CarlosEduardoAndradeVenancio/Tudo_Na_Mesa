# Módulos do backend

Cada pasta é uma área do negócio, com os **mesmos nomes** das pastas de `frontend/features/`:

| Arquivo | Responsabilidade | Pode usar |
| --- | --- | --- |
| `handlers.php` | Lê a requisição, chama regras e queries, devolve JSON | `entrada_json()`, `resposta_json()`, `erro()`, `usuario_logado()`, regras e queries |
| `rules.php` | Decide: valida, calcula, aplica as RNs. **Sem HTTP e sem SQL** | só os argumentos que recebe |
| `queries.php` | SQL com `consultar()`, `consultar_um()`, `executar()`, `transacao()` | `core/db.php` |

- PHP procedural não tem namespaces, então **toda função começa com o nome do módulo**: `comandas_abrir`, `reservas_tem_conflito`.
- Todos os arquivos daqui são carregados automaticamente pelo `bootstrap.php`. Eles só podem **declarar** funções e constantes (nada de código solto).
- Novo endpoint = handler em `handlers.php` **e** uma linha em `src/routes.php`, com as funções que podem acessá-lo.
- Um módulo pode chamar `rules.php` de outro quando a regra pertence ao outro (ex.: `funcionarios` usa `autenticacao_gerar_hash`), mas nunca o SQL de outro módulo diretamente.
- `cardapio` e `autenticacao` estão implementados e servem de modelo.
