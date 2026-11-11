<?php
// Módulo cozinha — SQL. Só acesso a dados, sem regra de negócio.
// HU06: fila por ordem de chegada (criado_em) e mudança de status. O nome do item vem de
// itens_cardapio; itens cancelados não aparecem para a cozinha.
// Prefixo das funções: cozinha_.

declare(strict_types=1);

/**
 * Pedidos pendentes, em preparo e prontos (todos) mais os entregues HOJE, em ordem de chegada.
 * `numero` é a posição do pedido dentro da comanda ("Pedido 02"), igual à tela da comanda.
 * `alterado` avisa a cozinha que o garçom mudou quantidade ou cancelou item (HU07).
 */
function cozinha_buscar_fila(): array
{
    return consultar(
        "SELECT p.id_pedido, p.status, p.criado_em, p.atualizado_em,
                (SELECT COUNT(*) FROM pedidos p2
                  WHERE p2.id_comanda = p.id_comanda AND p2.id_pedido <= p.id_pedido) AS numero,
                EXISTS (SELECT 1 FROM pedido_historico h
                         WHERE h.id_pedido = p.id_pedido AND h.acao = 'edicao') AS alterado,
                c.id_comanda, c.tipo, c.nome_cliente, m.numero AS numero_mesa
           FROM pedidos p
           JOIN comandas c ON c.id_comanda = p.id_comanda
           LEFT JOIN mesas m ON m.id_mesa = c.id_mesa
          WHERE p.status IN ('pendente', 'em_preparo', 'pronto')
             OR (p.status = 'entregue' AND p.atualizado_em >= CURDATE())
          ORDER BY p.criado_em, p.id_pedido"
    );
}

/** Linhas não canceladas dos pedidos informados, com o nome atual do item (ou os sabores: "½ Calabresa / ½ Mussarela"). */
function cozinha_buscar_itens(array $idsPedidos): array
{
    if ($idsPedidos === []) {
        return [];
    }
    $marcadores = implode(',', array_fill(0, count($idsPedidos), '?'));
    return consultar(
        "SELECT pi.id_pedido_item, pi.id_pedido,
                COALESCE((
                    SELECT GROUP_CONCAT(
                               CONCAT(IF((SELECT COUNT(*) FROM pedido_item_sabores s2
                                           WHERE s2.id_pedido_item = s.id_pedido_item) = 2, '½', '¼'), ' ', si.nome)
                               ORDER BY s.posicao SEPARATOR ' / ')
                      FROM pedido_item_sabores s
                      JOIN itens_cardapio si ON si.id_item = s.id_item
                     WHERE s.id_pedido_item = pi.id_pedido_item), i.nome) AS nome,
                pi.quantidade, pi.observacao
           FROM pedido_itens pi
           JOIN itens_cardapio i ON i.id_item = pi.id_item
          WHERE pi.id_pedido IN ({$marcadores}) AND pi.cancelado = FALSE
          ORDER BY pi.id_pedido_item",
        array_values($idsPedidos)
    );
}

/** Nomes dos adicionais escolhidos nas linhas dos pedidos informados. */
function cozinha_buscar_adicionais(array $idsPedidos): array
{
    if ($idsPedidos === []) {
        return [];
    }
    $marcadores = implode(',', array_fill(0, count($idsPedidos), '?'));
    return consultar(
        "SELECT pa.id_pedido_item, a.nome
           FROM pedido_item_adicionais pa
           JOIN pedido_itens pi ON pi.id_pedido_item = pa.id_pedido_item
           JOIN itens_cardapio a ON a.id_item = pa.id_adicional
          WHERE pi.id_pedido IN ({$marcadores})
          ORDER BY a.nome",
        array_values($idsPedidos)
    );
}

/** Trava o pedido até o fim da transação (duas telas da cozinha clicando ao mesmo tempo). */
function cozinha_travar_pedido(int $idPedido): ?array
{
    return consultar_um('SELECT id_pedido, status FROM pedidos WHERE id_pedido = ? FOR UPDATE', [$idPedido]);
}

function cozinha_salvar_status(int $idPedido, string $status, int $idFuncionario): void
{
    executar(
        'UPDATE pedidos SET status = ?, id_func_atualiza = ? WHERE id_pedido = ?',
        [$status, $idFuncionario, $idPedido]
    );
}
