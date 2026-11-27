<?php
// Módulo pagamentos — SQL. Só acesso a dados, sem regra de negócio.
// HU08: travar a comanda, somar o total no SQL, gravar o pagamento e encerrar a comanda
// (tudo na mesma transação). HU11: histórico por período com resumo por forma de pagamento.
// Prefixo das funções: pagamentos_.

declare(strict_types=1);

/** Trava a comanda até o fim da transação: ninguém anota, edita ou paga ao mesmo tempo. */
function pagamentos_travar_comanda(int $idComanda): ?array
{
    return consultar_um('SELECT id_comanda, status FROM comandas WHERE id_comanda = ? FOR UPDATE', [$idComanda]);
}

/**
 * Total da comanda em texto DECIMAL ("159.00"): soma dos pedidos não cancelados, sem itens cancelados,
 * com os preços copiados (RN03). Mesma conta de pedidos_total_da_comanda — um módulo não chama o SQL
 * de outro, por isso ela se repete aqui.
 */
function pagamentos_total_da_comanda(int $idComanda): string
{
    $linha = consultar_um(
        "SELECT COALESCE(SUM(pi.quantidade * (pi.preco_unitario + COALESCE(
                    (SELECT SUM(pa.preco_unitario) FROM pedido_item_adicionais pa
                      WHERE pa.id_pedido_item = pi.id_pedido_item), 0))), 0) AS total
           FROM pedido_itens pi
           JOIN pedidos p ON p.id_pedido = pi.id_pedido
          WHERE p.id_comanda = ? AND p.status <> 'cancelado' AND pi.cancelado = FALSE",
        [$idComanda]
    );
    return (string) $linha['total'];
}

/** Quantos pedidos da comanda ainda não foram entregues (cancelados não contam). */
function pagamentos_contar_nao_entregues(int $idComanda): int
{
    $linha = consultar_um(
        "SELECT COUNT(*) AS quantidade FROM pedidos
          WHERE id_comanda = ? AND status NOT IN ('entregue', 'cancelado')",
        [$idComanda]
    );
    return (int) $linha['quantidade'];
}

/** Grava o pagamento e encerra a comanda. Usar dentro de transacao(). Devolve o id do pagamento. */
function pagamentos_registrar(int $idComanda, string $total, string $forma, int $idFuncionario): int
{
    executar(
        'INSERT INTO pagamentos (id_comanda, valor_total, forma_pagamento, id_funcionario) VALUES (?, ?, ?, ?)',
        [$idComanda, $total, $forma, $idFuncionario]
    );
    $idPagamento = ultimo_id();

    executar(
        "UPDATE comandas SET status = 'encerrada', encerrada_em = NOW()
          WHERE id_comanda = ?",
        [$idComanda]
    );

    return $idPagamento;
}

const PAGAMENTOS_SELECT = 'SELECT pg.id_pagamento, pg.id_comanda, c.numero, pg.valor_total, pg.forma_pagamento, pg.pago_em,
                                  CONCAT_WS(CHAR(32), f.nome, f.sobrenome) AS recebido_por,
                                  CONCAT_WS(CHAR(32), fo.nome, fo.sobrenome) AS aberta_por,
                                  c.tipo, c.nome_cliente, m.numero AS numero_mesa
                             FROM pagamentos pg
                             JOIN comandas c ON c.id_comanda = pg.id_comanda
                             JOIN funcionarios f ON f.id_funcionario = pg.id_funcionario
                             JOIN funcionarios fo ON fo.id_funcionario = c.id_func_abertura
                             LEFT JOIN mesas m ON m.id_mesa = c.id_mesa';

function pagamentos_buscar_por_id(int $idPagamento): ?array
{
    return consultar_um(PAGAMENTOS_SELECT . ' WHERE pg.id_pagamento = ?', [$idPagamento]);
}

/**
 * Pagamentos do período (datas AAAA-MM-DD, inclusive), do mais recente para o mais antigo.
 * $forma vazia = todas. Usa idx_pagamentos_pago_em.
 */
function pagamentos_buscar_periodo(string $de, string $ate, string $forma): array
{
    [$filtro, $valores] = pagamentos_filtro_periodo($de, $ate, $forma);
    return consultar(
        PAGAMENTOS_SELECT . " WHERE {$filtro} ORDER BY pg.pago_em DESC, pg.id_pagamento DESC",
        $valores
    );
}

/** Quantidade e soma por forma de pagamento no mesmo filtro (fechamento de caixa). Soma em DECIMAL. */
function pagamentos_resumo_periodo(string $de, string $ate, string $forma): array
{
    [$filtro, $valores] = pagamentos_filtro_periodo($de, $ate, $forma);
    return consultar(
        "SELECT pg.forma_pagamento, COUNT(*) AS quantidade, SUM(pg.valor_total) AS total
           FROM pagamentos pg
          WHERE {$filtro}
          GROUP BY pg.forma_pagamento",
        $valores
    );
}

/** WHERE comum às duas consultas do período: [sql, valores]. */
function pagamentos_filtro_periodo(string $de, string $ate, string $forma): array
{
    $sql = 'pg.pago_em >= ? AND pg.pago_em < ? + INTERVAL 1 DAY';
    $valores = [$de, $ate];
    if ($forma !== '') {
        $sql .= ' AND pg.forma_pagamento = ?';
        $valores[] = $forma;
    }
    return [$sql, $valores];
}

function pagamentos_buscar_da_comanda(int $idComanda): ?array
{
    return consultar_um(PAGAMENTOS_SELECT . ' WHERE pg.id_comanda = ?', [$idComanda]);
}
