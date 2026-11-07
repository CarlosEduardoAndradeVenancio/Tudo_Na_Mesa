<?php
// Módulo pedidos — SQL. Só acesso a dados, sem regra de negócio.
// HU05: anotar pedidos (preço copiado do cardápio — RN03) e listar os pedidos da comanda com totais
// calculados no SQL (nunca gravados). O nome do item vem de itens_cardapio (o schema não copia o nome).
// Prefixo das funções: pedidos_.

declare(strict_types=1);

/** Total de uma linha: quantidade × (preço unitário + soma dos adicionais), com os preços copiados. */
const PEDIDOS_SQL_TOTAL_ITEM = 'pi.quantidade * (pi.preco_unitario + COALESCE(
        (SELECT SUM(pa.preco_unitario) FROM pedido_item_adicionais pa WHERE pa.id_pedido_item = pi.id_pedido_item), 0))';

function pedidos_buscar_comanda(int $idComanda): ?array
{
    return consultar_um('SELECT id_comanda, status FROM comandas WHERE id_comanda = ?', [$idComanda]);
}

/** Trava a comanda até o fim da transação, para ninguém encerrá-la no meio da anotação. */
function pedidos_travar_comanda(int $idComanda): ?array
{
    return consultar_um('SELECT id_comanda, status FROM comandas WHERE id_comanda = ? FOR UPDATE', [$idComanda]);
}

/** [id => ['nome', 'tipo', 'preco' (texto DECIMAL), 'ativo', 'categoria_ativa']] dos ids pedidos. */
function pedidos_buscar_cardapio(array $ids): array
{
    if ($ids === []) {
        return [];
    }
    $marcadores = implode(',', array_fill(0, count($ids), '?'));
    $linhas = consultar(
        "SELECT i.id_item, i.nome, i.tipo, i.preco, i.ativo, c.ativa AS categoria_ativa
           FROM itens_cardapio i
           JOIN categorias c ON c.id_categoria = i.id_categoria
          WHERE i.id_item IN ({$marcadores})",
        array_values($ids)
    );

    $cardapio = [];
    foreach ($linhas as $linha) {
        $cardapio[(int) $linha['id_item']] = [
            'nome'            => $linha['nome'],
            'tipo'            => $linha['tipo'],
            'preco'           => $linha['preco'],
            'ativo'           => (bool) $linha['ativo'],
            'categoria_ativa' => (bool) $linha['categoria_ativa'],
        ];
    }
    return $cardapio;
}

/** [id_item => [id_adicional, ...]] dos produtos pedidos. */
function pedidos_buscar_permitidos(array $idsItens): array
{
    if ($idsItens === []) {
        return [];
    }
    $marcadores = implode(',', array_fill(0, count($idsItens), '?'));
    $linhas = consultar(
        "SELECT id_item, id_adicional FROM item_adicionais_permitidos WHERE id_item IN ({$marcadores})",
        array_values($idsItens)
    );

    $permitidos = [];
    foreach ($linhas as $linha) {
        $permitidos[(int) $linha['id_item']][] = (int) $linha['id_adicional'];
    }
    return $permitidos;
}

/**
 * Grava o pedido, suas linhas e adicionais, COPIANDO os preços de $cardapio (RN03).
 * Usar dentro de transacao(). Devolve o id do pedido.
 */
function pedidos_inserir(int $idComanda, int $idFuncionario, array $itens, array $cardapio): int
{
    executar(
        'INSERT INTO pedidos (id_comanda, id_func_criacao, id_func_atualiza) VALUES (?, ?, ?)',
        [$idComanda, $idFuncionario, $idFuncionario]
    );
    $idPedido = ultimo_id();

    foreach ($itens as $item) {
        executar(
            'INSERT INTO pedido_itens (id_pedido, id_item, quantidade, preco_unitario, observacao)
             VALUES (?, ?, ?, ?, ?)',
            [$idPedido, $item['id_item'], $item['quantidade'], $cardapio[$item['id_item']]['preco'], $item['observacao']]
        );
        $idPedidoItem = ultimo_id();

        foreach ($item['adicionais'] as $idAdicional) {
            executar(
                'INSERT INTO pedido_item_adicionais (id_pedido_item, id_adicional, preco_unitario) VALUES (?, ?, ?)',
                [$idPedidoItem, $idAdicional, $cardapio[$idAdicional]['preco']]
            );
        }
    }

    return $idPedido;
}

/** Pedidos da comanda, em ordem de criação, com o total de cada um (itens cancelados não entram). */
function pedidos_buscar_da_comanda(int $idComanda): array
{
    return consultar(
        'SELECT p.id_pedido, p.status, p.criado_em, f.nome AS anotado_por,
                COALESCE(SUM(CASE WHEN pi.cancelado THEN 0 ELSE ' . PEDIDOS_SQL_TOTAL_ITEM . ' END), 0) AS total
           FROM pedidos p
           JOIN funcionarios f ON f.id_funcionario = p.id_func_criacao
           LEFT JOIN pedido_itens pi ON pi.id_pedido = p.id_pedido
          WHERE p.id_comanda = ?
          GROUP BY p.id_pedido
          ORDER BY p.id_pedido',
        [$idComanda]
    );
}

/** Linhas de todos os pedidos da comanda, com nome atual do item e total da linha. */
function pedidos_buscar_itens_da_comanda(int $idComanda): array
{
    return consultar(
        'SELECT pi.id_pedido_item, pi.id_pedido, i.nome, pi.quantidade, pi.preco_unitario,
                pi.observacao, pi.cancelado, ' . PEDIDOS_SQL_TOTAL_ITEM . ' AS total
           FROM pedido_itens pi
           JOIN pedidos p ON p.id_pedido = pi.id_pedido
           JOIN itens_cardapio i ON i.id_item = pi.id_item
          WHERE p.id_comanda = ?
          ORDER BY pi.id_pedido_item',
        [$idComanda]
    );
}

/** Adicionais escolhidos nas linhas da comanda, com o preço copiado. */
function pedidos_buscar_adicionais_da_comanda(int $idComanda): array
{
    return consultar(
        'SELECT pa.id_pedido_item, a.nome, pa.preco_unitario
           FROM pedido_item_adicionais pa
           JOIN pedido_itens pi ON pi.id_pedido_item = pa.id_pedido_item
           JOIN pedidos p ON p.id_pedido = pi.id_pedido
           JOIN itens_cardapio a ON a.id_item = pa.id_adicional
          WHERE p.id_comanda = ?
          ORDER BY a.nome',
        [$idComanda]
    );
}

/** Total da comanda: soma dos pedidos não cancelados, sem itens cancelados. */
function pedidos_total_da_comanda(int $idComanda): string
{
    $linha = consultar_um(
        'SELECT COALESCE(SUM(' . PEDIDOS_SQL_TOTAL_ITEM . '), 0) AS total
           FROM pedido_itens pi
           JOIN pedidos p ON p.id_pedido = pi.id_pedido
          WHERE p.id_comanda = ? AND p.status <> \'cancelado\' AND pi.cancelado = FALSE',
        [$idComanda]
    );
    return (string) $linha['total'];
}
