# Banco de dados

| Arquivo | O que faz |
| --- | --- |
| `init/001-schema.sql` | Cria as tabelas e a view `vw_situacao_mesas` (modelagem V2). |
| `init/002-seed.sql` | Dados de desenvolvimento: funcionários de teste, cardápio e mesas. |

O MariaDB executa os arquivos de `init/` **em ordem alfabética e só quando o volume é criado pela primeira vez**.
Mudou o schema ou o seed? Recrie o banco (apaga os dados locais):

```bash
docker compose down -v
docker compose up --build
```

## Regras para alterar o schema

- Toda mudança de tabela entra em `001-schema.sql` **e** na tabela "Alterações da modelagem (V2)" de `docs/arquitetura/especificacao.md`, para depois ir para a seção 5.10 da documentação.
- Nada de `DELETE` em dados de negócio: use `ativo`/`ativa = FALSE` ou mude o `status`.
- Dinheiro é sempre `DECIMAL(10,2)` e os totais são calculados no SQL (`SUM`), nunca com `float` no PHP.
- O número da comanda pode ser reutilizado depois do pagamento; o índice único vale somente para comandas abertas.
- Reservas e pedidos não registram quem os criou. O histórico de edição/cancelamento de pedidos é mantido; pagamentos guardam o funcionário e a função que recebeu, e comandas guardam quem as abriu.
- Senhas, CPFs e nomes de clientes são dados pessoais (LGPD, RNF06): nunca coloque dados reais no seed nem em commits.
