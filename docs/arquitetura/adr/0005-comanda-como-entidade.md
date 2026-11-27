# 0005 — Comanda como entidade própria

**Status:** aceita

**Contexto:** no MER entregue, a comanda era só um número dentro de `pedidos`. A HU04 exige abrir a comanda com mesa e nome do cliente **antes** de existir qualquer pedido, e a comanda precisa de status "encerrada" (RF07); com o número dentro do pedido, não há onde guardar nada disso.

**Decisão:** a comanda é uma tabela (`comandas`) com tipo (mesa ou balcão), mesa opcional, cliente, status (aberta, encerrada, cancelada) e quem abriu e quem encerrou. `pedidos` aponta para `comandas`, e o pagamento quita a comanda (1:1).

**Alternativas consideradas:** manter o número da comanda em `pedidos` e criar um "pedido vazio" na abertura (mistura dois conceitos e quebra os totais).

**Consequências:** o MER/MR muda (V2 na `especificacao.md`, seção 6). Comandas de balcão (RF08) são só `tipo = 'balcao'` sem mesa e não afetam o mapa do salão.

**Atualização (2026-11-09):** o commit `91e43cd` simplificou a tabela. O tipo de balcão se chama `retirada` (`tipo = 'retirada'`, sem mesa), e o status é só `aberta` ou `encerrada`: não há cancelamento de comanda (D2 em [Decisões para revisar](../decisoes-para-revisar.md)).

**Atualização (2026-11-16):** o cancelamento voltou, com regra estreita: `status = 'cancelada'` só para comanda aberta **sem pedido válido** (aberta por engano ou sem consumo), com motivo e funcionário obrigatórios (`id_func_cancelamento`, `motivo_cancelamento`, `ck_comandas_cancelamento`). Sem isso, a comanda sem consumo ficava aberta para sempre, porque o pagamento exige valor > 0. Editar a comanda (`PUT /comandas/{id}`) inclui trocar a mesa, que é a transferência.
