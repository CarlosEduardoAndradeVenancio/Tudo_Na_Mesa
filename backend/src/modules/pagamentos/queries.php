<?php
// Módulo pagamentos — SQL. Só acesso a dados, sem regra de negócio.
// HU08: travar a comanda, somar o total no SQL, gravar o pagamento e encerrar a comanda
// (tudo na mesma transação). Lista do dia para a tela de pagamentos.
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

/** Grava o pagamento e encerra a comanda. Usar dentro de transacao(). Devolve o id do pagamento. */
function pagamentos_registrar(int $idComanda, string $total, string $forma, int $idFuncionario): int
{
    executar(
        'INSERT INTO pagamentos (id_comanda, valor_total, forma_pagamento, id_funcionario) VALUES (?, ?, ?, ?)',
        [$idComanda, $total, $forma, $idFuncionario]
    );
    $idPagamento = ultimo_id();

    executar(
        "UPDATE comandas SET status = 'encerrada', encerrada_em = NOW(), id_func_encerramento = ?
          WHERE id_comanda = ?",
        [$idFuncionario, $idComanda]
    );

    return $idPagamento;
}

const PAGAMENTOS_SELECT = 'SELECT pg.id_pagamento, pg.id_comanda, pg.valor_total, pg.forma_pagamento, pg.pago_em,
                                  f.nome AS recebido_por, c.tipo, c.nome_cliente, m.numero AS numero_mesa
                             FROM pagamentos pg
                             JOIN comandas c ON c.id_comanda = pg.id_comanda
                             JOIN funcionarios f ON f.id_funcionario = pg.id_funcionario
                             LEFT JOIN mesas m ON m.id_mesa = c.id_mesa';

function pagamentos_buscar_por_id(int $idPagamento): ?array
{
    return consultar_um(PAGAMENTOS_SELECT . ' WHERE pg.id_pagamento = ?', [$idPagamento]);
}

/** Pagamentos de um dia (AAAA-MM-DD), do mais recente para o mais antigo. Usa idx_pagamentos_pago_em. */
function pagamentos_buscar_do_dia(string $data): array
{
    return consultar(
        PAGAMENTOS_SELECT . ' WHERE pg.pago_em >= ? AND pg.pago_em < ? + INTERVAL 1 DAY
                              ORDER BY pg.pago_em DESC, pg.id_pagamento DESC',
        [$data, $data]
    );
}

function pagamentos_buscar_da_comanda(int $idComanda): ?array
{
    return consultar_um(PAGAMENTOS_SELECT . ' WHERE pg.id_comanda = ?', [$idComanda]);
}
