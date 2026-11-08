<?php
// Módulo cozinha — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU06: fila de pedidos por ordem de chegada e mudança de status um passo por vez (RF06/CA06).
// Quem mudou fica em pedidos.id_func_atualiza e quando em atualizado_em (não há histórico de status; D4).
// Prefixo das funções: cozinha_.

declare(strict_types=1);

/** GET /cozinha/fila — pedidos com atendimento (mesa/balcão), cliente e itens. */
function cozinha_listar_fila(array $params): void
{
    $fila = cozinha_buscar_fila();
    $ids = array_map(static fn (array $p): int => (int) $p['id_pedido'], $fila);

    $adicionaisPorLinha = [];
    foreach (cozinha_buscar_adicionais($ids) as $adicional) {
        $adicionaisPorLinha[(int) $adicional['id_pedido_item']][] = $adicional['nome'];
    }

    $itensPorPedido = [];
    foreach (cozinha_buscar_itens($ids) as $linha) {
        $itensPorPedido[(int) $linha['id_pedido']][] = [
            'nome'       => $linha['nome'],
            'quantidade' => (int) $linha['quantidade'],
            'observacao' => $linha['observacao'],
            'adicionais' => $adicionaisPorLinha[(int) $linha['id_pedido_item']] ?? [],
        ];
    }

    $pedidos = [];
    foreach ($fila as $pedido) {
        $id = (int) $pedido['id_pedido'];
        $pedidos[] = [
            'id_pedido'     => $id,
            'numero'        => (int) $pedido['numero'],
            'status'        => $pedido['status'],
            'alterado'      => (bool) $pedido['alterado'],
            'criado_em'     => str_replace(' ', 'T', $pedido['criado_em']),
            'atualizado_em' => str_replace(' ', 'T', $pedido['atualizado_em']),
            'id_comanda'    => (int) $pedido['id_comanda'],
            'tipo'          => $pedido['tipo'],
            'numero_mesa'   => $pedido['numero_mesa'] === null ? null : (int) $pedido['numero_mesa'],
            'nome_cliente'  => $pedido['nome_cliente'],
            'itens'         => $itensPorPedido[$id] ?? [],
        ];
    }

    resposta_json(['pedidos' => $pedidos]);
}

/** PUT /cozinha/pedidos/{id}/status  {"status": "em_preparo"} — só o próximo passo é aceito. */
function cozinha_mudar_status(array $params): void
{
    $id = cozinha_para_id($params['id'] ?? null);
    if ($id === null) {
        erro(400, 'Número do pedido inválido.');
    }

    $novo = entrada_json()['status'] ?? null;
    $problema = cozinha_validar_status_pedido($novo);
    if ($problema !== null) {
        erro(422, $problema);
    }

    $idFuncionario = usuario_logado()['id'];

    transacao(static function () use ($id, $novo, $idFuncionario): void {
        $pedido = cozinha_travar_pedido($id);
        if ($pedido === null) {
            erro(404, 'Pedido não encontrado.');
        }

        $conflito = cozinha_validar_mudanca($pedido['status'], $novo);
        if ($conflito !== null) {
            erro(409, $conflito);
        }

        cozinha_salvar_status($id, $novo, $idFuncionario);
    });

    resposta_json(['id_pedido' => $id, 'status' => $novo]);
}
