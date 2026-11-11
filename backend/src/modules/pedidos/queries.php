<?php
// Módulo pedidos — SQL. Só acesso a dados, sem regra de negócio.
// HU05: anotar pedidos (preço copiado do cardápio — RN03) e listar os pedidos da comanda com totais
// calculados no SQL (nunca gravados). O nome do item vem de itens_cardapio (o schema não copia o nome).
// HU07: alterar quantidade, cancelar item/pedido e gravar pedido_historico com o motivo.
// Prefixo das funções: pedidos_.

declare(strict_types=1);

/** Total de uma linha: quantidade × (preço unitário + soma dos adicionais), com os preços copiados. */
const PEDIDOS_SQL_TOTAL_ITEM = 'pi.quantidade * (pi.preco_unitario + COALESCE(
        (SELECT SUM(pa.preco_unitario) FROM pedido_item_adicionais pa WHERE pa.id_pedido_item = pi.id_pedido_item), 0))';

/**
 * Nome da linha: o do item ou, se fracionada, os sabores na ordem ("½ Calabresa / ½ Mussarela").
 * Precisa de pi (pedido_itens) e i (itens_cardapio do id_item) na consulta.
 */
const PEDIDOS_SQL_NOME_ITEM = "COALESCE((
        SELECT GROUP_CONCAT(
                   CONCAT(IF((SELECT COUNT(*) FROM pedido_item_sabores s2
                               WHERE s2.id_pedido_item = s.id_pedido_item) = 2, '½', '¼'), ' ', si.nome)
                   ORDER BY s.posicao SEPARATOR ' / ')
          FROM pedido_item_sabores s
          JOIN itens_cardapio si ON si.id_item = s.id_item
         WHERE s.id_pedido_item = pi.id_pedido_item), i.nome)";

function pedidos_buscar_comanda(int $idComanda): ?array
{
    return consultar_um('SELECT id_comanda, status FROM comandas WHERE id_comanda = ?', [$idComanda]);
}

/** Trava a comanda até o fim da transação, para ninguém encerrá-la no meio da anotação. */
function pedidos_travar_comanda(int $idComanda): ?array
{
    return consultar_um('SELECT id_comanda, status FROM comandas WHERE id_comanda = ? FOR UPDATE', [$idComanda]);
}

/** [id => ['nome', 'tipo', 'preco' (texto DECIMAL), 'ativo', 'categoria_ativa', 'id_categoria', 'aceita_fracao']]. */
function pedidos_buscar_cardapio(array $ids): array
{
    if ($ids === []) {
        return [];
    }
    $marcadores = implode(',', array_fill(0, count($ids), '?'));
    $linhas = consultar(
        "SELECT i.id_item, i.nome, i.tipo, i.preco, i.ativo, c.ativa AS categoria_ativa,
                c.id_categoria, c.aceita_fracao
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
            'id_categoria'    => (int) $linha['id_categoria'],
            'aceita_fracao'   => (bool) $linha['aceita_fracao'],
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
 * Grava o pedido, suas linhas, sabores e adicionais, COPIANDO os preços de $cardapio (RN03).
 * Linha fracionada: preco_unitario = pedidos_preco_fracionado() dos sabores. Usar dentro de transacao().
 * Devolve o id do pedido.
 */
function pedidos_inserir(int $idComanda, int $idFuncionario, array $itens, array $cardapio): int
{
    executar(
        'INSERT INTO pedidos (id_comanda, id_func_criacao, id_func_atualiza) VALUES (?, ?, ?)',
        [$idComanda, $idFuncionario, $idFuncionario]
    );
    $idPedido = ultimo_id();

    foreach ($itens as $item) {
        $preco = $item['sabores'] === []
            ? $cardapio[$item['id_item']]['preco']
            : pedidos_preco_fracionado(array_map(static fn (int $id): string => $cardapio[$id]['preco'], $item['sabores']));
        executar(
            'INSERT INTO pedido_itens (id_pedido, id_item, quantidade, preco_unitario, observacao)
             VALUES (?, ?, ?, ?, ?)',
            [$idPedido, $item['id_item'], $item['quantidade'], $preco, $item['observacao']]
        );
        $idPedidoItem = ultimo_id();

        foreach ($item['sabores'] as $indice => $idSabor) {
            executar(
                'INSERT INTO pedido_item_sabores (id_pedido_item, posicao, id_item, preco_unitario) VALUES (?, ?, ?, ?)',
                [$idPedidoItem, $indice + 1, $idSabor, $cardapio[$idSabor]['preco']]
            );
        }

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
        'SELECT pi.id_pedido_item, pi.id_pedido, ' . PEDIDOS_SQL_NOME_ITEM . ' AS nome, pi.quantidade, pi.preco_unitario,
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

// --- HU07: edição e cancelamento -------------------------------------------

/** Trava o pedido (e a comanda dele) até o fim da transação: a cozinha pode mudar o status ao mesmo tempo. */
function pedidos_travar_pedido(int $idPedido): ?array
{
    return consultar_um(
        'SELECT p.id_pedido, p.status, p.id_comanda, c.status AS status_comanda
           FROM pedidos p
           JOIN comandas c ON c.id_comanda = p.id_comanda
          WHERE p.id_pedido = ?
            FOR UPDATE',
        [$idPedido]
    );
}

/** [id_pedido_item => ['nome', 'quantidade' (int), 'cancelado' (bool)]] do pedido. */
function pedidos_buscar_linhas_do_pedido(int $idPedido): array
{
    $linhas = consultar(
        'SELECT pi.id_pedido_item, ' . PEDIDOS_SQL_NOME_ITEM . ' AS nome, pi.quantidade, pi.cancelado
           FROM pedido_itens pi
           JOIN itens_cardapio i ON i.id_item = pi.id_item
          WHERE pi.id_pedido = ?',
        [$idPedido]
    );

    $porId = [];
    foreach ($linhas as $linha) {
        $porId[(int) $linha['id_pedido_item']] = [
            'nome'       => $linha['nome'],
            'quantidade' => (int) $linha['quantidade'],
            'cancelado'  => (bool) $linha['cancelado'],
        ];
    }
    return $porId;
}

/** Aplica as mudanças já conferidas (pedidos_conferir_alteracoes). Usar dentro de transacao(). */
function pedidos_aplicar_mudancas(int $idPedido, array $mudancas): void
{
    foreach ($mudancas as $mudanca) {
        if ($mudanca['cancelar']) {
            executar(
                'UPDATE pedido_itens SET cancelado = TRUE WHERE id_pedido_item = ? AND id_pedido = ?',
                [$mudanca['id_pedido_item'], $idPedido]
            );
        } else {
            executar(
                'UPDATE pedido_itens SET quantidade = ? WHERE id_pedido_item = ? AND id_pedido = ?',
                [$mudanca['quantidade'], $mudanca['id_pedido_item'], $idPedido]
            );
        }
    }
}

/**
 * Marca quem mexeu por último no pedido. atualizado_em vai explícito porque o ON UPDATE
 * não dispara quando nenhuma coluna de pedidos muda (só as linhas mudaram).
 */
function pedidos_marcar_atualizacao(int $idPedido, int $idFuncionario, ?string $novoStatus = null): void
{
    if ($novoStatus === null) {
        executar(
            'UPDATE pedidos SET id_func_atualiza = ?, atualizado_em = NOW() WHERE id_pedido = ?',
            [$idFuncionario, $idPedido]
        );
        return;
    }
    executar(
        'UPDATE pedidos SET status = ?, id_func_atualiza = ?, atualizado_em = NOW() WHERE id_pedido = ?',
        [$novoStatus, $idFuncionario, $idPedido]
    );
}

function pedidos_registrar_historico(int $idPedido, int $idFuncionario, string $acao, string $motivo, ?string $detalhes): void
{
    executar(
        'INSERT INTO pedido_historico (id_pedido, id_funcionario, acao, motivo, detalhes) VALUES (?, ?, ?, ?, ?)',
        [$idPedido, $idFuncionario, $acao, $motivo, $detalhes]
    );
}

/** Histórico de todos os pedidos da comanda, do mais antigo para o mais novo. */
function pedidos_buscar_historico_da_comanda(int $idComanda): array
{
    return consultar(
        'SELECT h.id_pedido, h.acao, h.motivo, h.detalhes, h.criado_em, f.nome AS funcionario
           FROM pedido_historico h
           JOIN pedidos p ON p.id_pedido = h.id_pedido
           JOIN funcionarios f ON f.id_funcionario = h.id_funcionario
          WHERE p.id_comanda = ?
          ORDER BY h.criado_em, h.id_historico',
        [$idComanda]
    );
}

// --- Relatório: itens mais pedidos -------------------------------------------

/**
 * Quantidade e valor vendido de cada item nos pedidos do período (datas AAAA-MM-DD, inclusive, pela
 * hora do pedido). Não entram pedidos nem itens cancelados. Cada sabor de um item em ½ ou ¼ conta
 * quantidade ÷ nº de sabores (2 meias Calabresa = 1 Calabresa), com o valor pelo preço copiado do sabor;
 * cada adicional conta a quantidade da linha. Os valores são aproximados no centavo (o total cobrado
 * de verdade é o das comandas). Ordem: mais pedidos primeiro.
 */
function pedidos_buscar_mais_pedidos(string $de, string $ate): array
{
    $doPeriodo = "p.status <> 'cancelado' AND pi.cancelado = FALSE
                  AND p.criado_em >= ? AND p.criado_em < ? + INTERVAL 1 DAY";
    return consultar(
        "SELECT i.id_item, i.nome, i.tipo, c.nome AS categoria,
                SUM(x.quantidade) AS quantidade, ROUND(SUM(x.valor), 2) AS total
           FROM (
                 -- Itens inteiros (sem sabores).
                 SELECT pi.id_item, pi.quantidade, pi.quantidade * pi.preco_unitario AS valor
                   FROM pedido_itens pi
                   JOIN pedidos p ON p.id_pedido = pi.id_pedido
                  WHERE {$doPeriodo}
                    AND NOT EXISTS (SELECT 1 FROM pedido_item_sabores s WHERE s.id_pedido_item = pi.id_pedido_item)
                 UNION ALL
                 -- Sabores de itens em ½ ou ¼.
                 SELECT s.id_item, pi.quantidade / n.sabores, pi.quantidade * s.preco_unitario / n.sabores
                   FROM pedido_item_sabores s
                   JOIN (SELECT id_pedido_item, COUNT(*) AS sabores
                           FROM pedido_item_sabores GROUP BY id_pedido_item) n
                     ON n.id_pedido_item = s.id_pedido_item
                   JOIN pedido_itens pi ON pi.id_pedido_item = s.id_pedido_item
                   JOIN pedidos p ON p.id_pedido = pi.id_pedido
                  WHERE {$doPeriodo}
                 UNION ALL
                 -- Adicionais (valem para cada unidade da linha).
                 SELECT pa.id_adicional, pi.quantidade, pi.quantidade * pa.preco_unitario
                   FROM pedido_item_adicionais pa
                   JOIN pedido_itens pi ON pi.id_pedido_item = pa.id_pedido_item
                   JOIN pedidos p ON p.id_pedido = pi.id_pedido
                  WHERE {$doPeriodo}
                ) x
           JOIN itens_cardapio i ON i.id_item = x.id_item
           JOIN categorias c ON c.id_categoria = i.id_categoria
          GROUP BY i.id_item
          ORDER BY quantidade DESC, total DESC, i.nome",
        [$de, $ate, $de, $ate, $de, $ate]
    );
}
