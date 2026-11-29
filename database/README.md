# Banco de dados

| Arquivo | O que faz |
| --- | --- |
| `init/001-schema.sql` | **Linha de base**: as tabelas e a view `vw_situacao_mesas` (modelagem V2). Congelado: não se edita mais. |
| `init/002-migrations.sh` | Aplica as migrations de `migrations/` depois da linha de base. |
| `init/003-seed.sql` | Dados de desenvolvimento: funcionários de teste, cardápio e mesas. |
| `init/004-seed-movimento.sql` | Um dia de movimento: comandas abertas, encerradas e cancelada, pedidos em todos os status, histórico, pagamentos (hoje, ontem e há 3 dias) e reservas. Horários relativos ao momento em que o banco é criado. |
| `init/005-seed-volume.sql` | Volume para o sistema parecer em uso: 3 meses de movimento (~2.800 comandas, ~10 mil itens de pedido, pagamentos e reservas), mais funcionários, cardápio completo e mesas 7 a 20. Gerado por procedimentos SQL na criação do banco (dados fictícios; `@dias_historico` controla o tamanho). |
| `migrations/AAAA-MM-DD-descricao.sql` | Cada mudança de schema depois da linha de base. |
| `migrations/aplicar.sh` | Aplica as migrations pendentes e as registra em `migrations_aplicadas`. |

O MariaDB executa os arquivos de `init/` **em ordem alfabética e só quando o volume é criado pela primeira vez**: linha de base → migrations → seeds. Os seeds rodam por último, então sempre veem o schema atual.

## Mudar o schema: crie uma migration

O `001-schema.sql` não muda mais. Toda mudança é um arquivo novo em `migrations/`:

1. Crie `database/migrations/AAAA-MM-DD-descricao.sql` (data do dia, minúsculas, números e hífen), por exemplo `2026-11-20-adiciona-telefone-reserva.sql`:

   ```sql
   ALTER TABLE reservas ADD COLUMN telefone_cliente VARCHAR(20) NULL AFTER nome_cliente;
   ```

2. Aplique no seu banco, **sem apagar os dados**:

   ```bash
   ./scripts/migrar.sh
   ```

   Ele lista as pendentes, faz um backup (`scripts/backup.sh`) e aplica em ordem. Num banco novo (`down -v`) nada disso é preciso: o init aplica todas.
3. Se o seed usa a tabela alterada, ajuste o `003-seed.sql` ou o `004-seed-movimento.sql`.
4. Registre a mudança na tabela "Alterações da modelagem (V2)" de `docs/arquitetura/especificacao.md` (seção 6).
5. No PR, avise o grupo: cada um roda `./scripts/migrar.sh` depois de atualizar a branch.

Regras das migrations:

- **Nunca edite uma migration que já foi para a `dev`**: ela já rodou no banco dos colegas e não roda de novo. Errou? Crie outra que corrige.
- A ordem é a do nome; duas no mesmo dia rodam em ordem alfabética da descrição.
- `ALTER`/`CREATE` do MariaDB não voltam atrás: se uma migration falhar no meio, ela não é registrada e o script para. Corrija o banco à mão (ou restaure o backup que o `migrar.sh` acabou de fazer) antes de rodar de novo.
- Teste no seu banco antes de abrir o PR.

## Recriar o banco do zero

Apaga os dados locais e roda schema, migrations e seeds de novo:

```bash
docker compose down -v
docker compose up --build
```

Mudou só o seed? É o único caso em que o `down -v` ainda é o caminho.

## Regras para o schema

- Nada de `DELETE` em dados de negócio: use `ativo`/`ativa = FALSE` ou mude o `status`.
- Dinheiro é sempre `DECIMAL(10,2)` e os totais são calculados no SQL (`SUM`), nunca com `float` no PHP.
- O número da comanda pode ser reutilizado depois do pagamento; o índice único vale somente para comandas abertas.
- Reservas e pedidos não registram quem os criou. O histórico de edição/cancelamento de pedidos é mantido; pagamentos guardam o funcionário que recebeu, e comandas guardam quem as abriu.
- Senhas, CPFs e nomes de clientes são dados pessoais (LGPD, RNF06): nunca coloque dados reais no seed nem em commits.
