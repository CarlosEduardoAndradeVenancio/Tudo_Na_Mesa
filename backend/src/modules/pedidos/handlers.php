<?php
// Módulo pedidos — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU05: anotar pedido numa comanda aberta e listar os pedidos da comanda com totais (RF05/CA05, RN03).
// HU07: alterar quantidades, cancelar itens ou o pedido inteiro, com motivo em pedido_historico (CA05, RN06).
// Relatório do caixa: itens mais pedidos num período.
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

    $historicoPorPedido = [];
    foreach (pedidos_buscar_historico_da_comanda($idComanda) as $registro) {
        $historicoPorPedido[(int) $registro['id_pedido']][] = [
            'acao'        => $registro['acao'],
            'motivo'      => $registro['motivo'],
            'detalhes'    => $registro['detalhes'],
            'funcionario' => $registro['funcionario'],
            'criado_em'   => str_replace(' ', 'T', $registro['criado_em']),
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
            'historico'   => $historicoPorPedido[$idPedido] ?? [],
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
 *   {"itens": [{"id_item": 1, "quantidade": 2, "observacao": "sem cebola", "adicionais": [7]},
 *              {"sabores": [2, 1], "quantidade": 1, "adicionais": []}]}   <- ½ Calabresa / ½ Mussarela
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
        $permitidos = pedidos_buscar_permitidos(pedidos_produtos_citados($itens));

        $problema = pedidos_validar_itens($itens, $cardapio, $permitidos);
        if ($problema !== null) {
            erro(422, $problema);
        }

        return pedidos_inserir($idComanda, $idFuncionario, $itens, $cardapio);
    });

    resposta_json(['id_pedido' => $idPedido, 'id_comanda' => $idComanda, 'status' => 'pendente'], 201);
}

/**
 * Trava o pedido e confere se ainda pode mudar: 404 se não existe, 409 se a comanda
 * foi encerrada, 422 se o pedido já está pronto, entregue ou cancelado (RN06).
 * Usar dentro de transacao().
 */
function pedidos_travar_alteravel(int $idPedido): array
{
    $pedido = pedidos_travar_pedido($idPedido);
    if ($pedido === null) {
        erro(404, 'Pedido não encontrado.');
    }

    $problema = pedidos_validar_comanda_alteravel($pedido['status_comanda']);
    if ($problema !== null) {
        erro(409, $problema);
    }

    $problema = pedidos_validar_alteravel($pedido['status']);
    if ($problema !== null) {
        erro(422, $problema);
    }

    return $pedido;
}

/** Lê e valida o motivo obrigatório do corpo (CA05). */
function pedidos_ler_motivo(array $dados): string
{
    $motivo = trim(campo_texto($dados, 'motivo'));
    $problema = pedidos_validar_motivo($motivo);
    if ($problema !== null) {
        erro(422, $problema);
    }
    return $motivo;
}

/**
 * PUT /pedidos/{id}
 *   {"motivo": "cliente desistiu de uma", "itens": [{"id_pedido_item": 5, "quantidade": 1},
 *                                                  {"id_pedido_item": 6, "cancelado": true}]}
 * Só altera quantidade ou cancela item; item novo vai num pedido novo.
 */
function pedidos_editar(array $params): void
{
    $idPedido = pedidos_para_inteiro($params['id'] ?? null);
    if ($idPedido === null) {
        erro(400, 'Número do pedido inválido.');
    }

    $dados = entrada_json();
    $motivo = pedidos_ler_motivo($dados);

    $alteracoes = pedidos_normalizar_alteracoes($dados['itens'] ?? null);
    if (is_string($alteracoes)) {
        erro(422, $alteracoes);
    }

    $idFuncionario = usuario_logado()['id'];

    transacao(static function () use ($idPedido, $alteracoes, $motivo, $idFuncionario): void {
        pedidos_travar_alteravel($idPedido);

        $conferido = pedidos_conferir_alteracoes($alteracoes, pedidos_buscar_linhas_do_pedido($idPedido));
        if (is_string($conferido)) {
            erro(422, $conferido);
        }

        pedidos_aplicar_mudancas($idPedido, $conferido['mudancas']);
        pedidos_marcar_atualizacao($idPedido, $idFuncionario);
        pedidos_registrar_historico($idPedido, $idFuncionario, 'edicao', $motivo, $conferido['detalhes']);
    });

    resposta_json(['id_pedido' => $idPedido, 'alterado' => true]);
}

/** POST /pedidos/{id}/cancelar  {"motivo": "cliente foi embora"} — o pedido sai da fila da cozinha. */
function pedidos_cancelar(array $params): void
{
    $idPedido = pedidos_para_inteiro($params['id'] ?? null);
    if ($idPedido === null) {
        erro(400, 'Número do pedido inválido.');
    }

    $motivo = pedidos_ler_motivo(entrada_json());
    $idFuncionario = usuario_logado()['id'];

    transacao(static function () use ($idPedido, $motivo, $idFuncionario): void {
        $pedido = pedidos_travar_alteravel($idPedido);

        $anterior = $pedido['status'] === 'em_preparo' ? 'em preparo' : $pedido['status'];
        pedidos_marcar_atualizacao($idPedido, $idFuncionario, 'cancelado');
        pedidos_registrar_historico($idPedido, $idFuncionario, 'cancelamento', $motivo, "Status anterior: {$anterior}");
    });

    resposta_json(['id_pedido' => $idPedido, 'status' => 'cancelado']);
}

/**
 * GET /pedidos/mais-pedidos?de=AAAA-MM-DD&ate=AAAA-MM-DD (padrão: hoje; até 31 dias)
 * Relatório do caixa: itens mais pedidos no período, com quantidade e valor vendido.
 * O período segue a mesma regra do histórico de pagamentos (pagamentos_validar_periodo).
 */
function pedidos_listar_mais_pedidos(array $params): void
{
    $de  = trim((string) ($_GET['de'] ?? date('Y-m-d')));
    $ate = trim((string) ($_GET['ate'] ?? $de));

    $problema = pagamentos_validar_periodo($de, $ate);
    if ($problema !== null) {
        erro(422, $problema);
    }

    resposta_json([
        'de'    => $de,
        'ate'   => $ate,
        'itens' => array_map(static fn (array $item): array => [
            'id_item'    => (int) $item['id_item'],
            'nome'       => $item['nome'],
            'tipo'       => $item['tipo'],
            'categoria'  => $item['categoria'],
            'quantidade' => (float) $item['quantidade'], // ½ e ¼ dão frações (2,5 pizzas)
            'total'      => (float) $item['total'],      // só para exibir
        ], pedidos_buscar_mais_pedidos($de, $ate)),
    ]);
}
