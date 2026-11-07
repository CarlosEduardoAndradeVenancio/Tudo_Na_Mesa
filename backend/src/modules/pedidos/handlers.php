<?php
// Módulo pedidos — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU05: anotar pedido numa comanda aberta e listar os pedidos da comanda com totais (RF05/CA05, RN03).
// A fazer: HU07 (editar/cancelar com motivo em pedido_historico; RN06 trava pronto/entregue/cancelado).
// Prefixo das funções: pedidos_.

declare(strict_types=1);

/** GET /comandas/{id}/pedidos — pedidos com linhas, adicionais e totais (calculados no SQL). */
function pedidos_listar_da_comanda(array $params): void
{
    $idComanda = pedidos_para_inteiro($params['id'] ?? null);
    if ($idComanda === null) {
        erro(400, 'Número da comanda inválido.');
    }

    $comanda = pedidos_buscar_comanda($idComanda);
    if ($comanda === null) {
        erro(404, 'Comanda não encontrada.');
    }

    $adicionaisPorLinha = [];
    foreach (pedidos_buscar_adicionais_da_comanda($idComanda) as $adicional) {
        $adicionaisPorLinha[(int) $adicional['id_pedido_item']][] = [
            'nome'           => $adicional['nome'],
            'preco_unitario' => (float) $adicional['preco_unitario'], // só para exibir
        ];
    }

    $linhasPorPedido = [];
    foreach (pedidos_buscar_itens_da_comanda($idComanda) as $linha) {
        $idLinha = (int) $linha['id_pedido_item'];
        $linhasPorPedido[(int) $linha['id_pedido']][] = [
            'id_pedido_item' => $idLinha,
            'nome'           => $linha['nome'],
            'quantidade'     => (int) $linha['quantidade'],
            'preco_unitario' => (float) $linha['preco_unitario'],
            'observacao'     => $linha['observacao'],
            'cancelado'      => (bool) $linha['cancelado'],
            'adicionais'     => $adicionaisPorLinha[$idLinha] ?? [],
            'total'          => (float) $linha['total'],
        ];
    }

    $pedidos = [];
    foreach (pedidos_buscar_da_comanda($idComanda) as $indice => $pedido) {
        $idPedido = (int) $pedido['id_pedido'];
        $pedidos[] = [
            'id_pedido'   => $idPedido,
            'numero'      => $indice + 1, // "Pedido 01, 02..." dentro da comanda
            'status'      => $pedido['status'],
            'criado_em'   => str_replace(' ', 'T', $pedido['criado_em']),
            'anotado_por' => $pedido['anotado_por'],
            'total'       => (float) $pedido['total'],
            'itens'       => $linhasPorPedido[$idPedido] ?? [],
        ];
    }

    resposta_json([
        'id_comanda'     => $idComanda,
        'status_comanda' => $comanda['status'],
        'total'          => (float) pedidos_total_da_comanda($idComanda),
        'pedidos'        => $pedidos,
    ]);
}

/**
 * POST /comandas/{id}/pedidos
 *   {"itens": [{"id_item": 1, "quantidade": 2, "observacao": "sem cebola", "adicionais": [7]}]}
 * O garçom responsável é quem está logado (CA05); os preços são copiados agora (RN03).
 */
function pedidos_anotar(array $params): void
{
    $idComanda = pedidos_para_inteiro($params['id'] ?? null);
    if ($idComanda === null) {
        erro(400, 'Número da comanda inválido.');
    }

    $itens = pedidos_normalizar_itens(entrada_json()['itens'] ?? null);
    if (is_string($itens)) {
        erro(422, $itens);
    }

    $idFuncionario = usuario_logado()['id'];

    $idPedido = transacao(static function () use ($idComanda, $itens, $idFuncionario): int {
        $comanda = pedidos_travar_comanda($idComanda);
        if ($comanda === null) {
            erro(404, 'Comanda não encontrada.');
        }
        $problema = pedidos_validar_comanda_aberta($comanda['status']);
        if ($problema !== null) {
            erro(409, $problema);
        }

        $cardapio = pedidos_buscar_cardapio(pedidos_ids_citados($itens));
        $permitidos = pedidos_buscar_permitidos(array_column($itens, 'id_item'));

        $problema = pedidos_validar_itens($itens, $cardapio, $permitidos);
        if ($problema !== null) {
            erro(422, $problema);
        }

        return pedidos_inserir($idComanda, $idFuncionario, $itens, $cardapio);
    });

    resposta_json(['id_pedido' => $idPedido, 'id_comanda' => $idComanda, 'status' => 'pendente'], 201);
}
