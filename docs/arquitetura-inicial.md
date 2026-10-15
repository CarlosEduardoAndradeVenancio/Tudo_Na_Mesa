# Arquitetura inicial

## Responsabilidades

| Área | Responsabilidade |
| --- | --- |
| `frontend/` | Páginas HTML, CSS e JavaScript organizados por funcionalidade. |
| `backend/public/` | Única entrada pública da API (`/api`). |
| `backend/src/modules/` | Handlers HTTP, regras de negócio e consultas ao banco por módulo. |
| `database/init/` | Schema inicial do MariaDB. |
| `docker/` e `compose.yaml` | Ambiente de desenvolvimento idêntico para toda a equipe. |

## Fluxo de uma requisição

```text
Página HTML → /api/... → front controller → rota → handler → regras → consultas MariaDB
```

O frontend não acessa o banco diretamente. O backend também não serve arquivos de `src`: apenas `backend/public` é exposto pelo Apache.

## Regras que orientam o modelo

- A situação da mesa é calculada: comanda aberta tem prioridade sobre reserva vigente; mesa inativa não pode ser usada.
- Uma comanda de mesa exige uma mesa; comandas de balcão ou retirada não ocupam mesa.
- O preço e o nome de um item são copiados para o item de pedido, preservando o histórico.
- Reservas da mesma mesa não podem ter intervalos sobrepostos; essa validação ficará nas regras do módulo `reservas`.
- Pedido pronto ou entregue não pode ser alterado nem cancelado pelo fluxo normal.
- O MVP registra um pagamento integral por comanda. Pagamento dividido é uma ampliação futura, não um comportamento implícito.

## Convenções de implementação

- PHP é procedural; evitem classes e frameworks enquanto o projeto mantiver essa decisão.
- `handlers.php` não deve conter SQL e `queries.php` não deve decidir permissões ou regras de negócio.
- Alterações de pedido ou cancelamentos devem gerar uma auditoria com funcionário e justificativa.
- Credenciais ficam no `.env` local; o repositório contém apenas `.env.example`.
