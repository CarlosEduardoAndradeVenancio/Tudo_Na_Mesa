<?php
// Módulo pagamentos — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU08 (RF07/CA07): fechar a conta — o pagamento e o encerramento da comanda acontecem na mesma
// transação; a mesa fica livre sozinha (vw_situacao_mesas).
// HU11 (RF09/CA10): histórico por período com total por forma de pagamento.
// Prefixo das funções: pagamentos_.

declare(strict_types=1);

function pagamentos_formatar(array $pagamento): array
{
    return [
        'id_pagamento'    => (int) $pagamento['id_pagamento'],
        'id_comanda'      => (int) $pagamento['id_comanda'],
        'numero'          => (int) $pagamento['numero'],
        'valor_total'     => (float) $pagamento['valor_total'], // só para exibir
        'forma_pagamento' => $pagamento['forma_pagamento'],
        'pago_em'         => str_replace(' ', 'T', $pagamento['pago_em']),
        'recebido_por'    => $pagamento['recebido_por'],
        'funcao_recebimento' => $pagamento['funcao_recebimento'],
        'aberta_por'      => $pagamento['aberta_por'],
        'tipo'            => $pagamento['tipo'],
        'numero_mesa'     => $pagamento['numero_mesa'] === null ? null : (int) $pagamento['numero_mesa'],
        'nome_cliente'    => $pagamento['nome_cliente'],
    ];
}

/**
 * POST /comandas/{id}/pagamento  {"forma_pagamento": "pix", "valor_total": 159.00}
 * valor_total é o total que o caixa viu e confirmou; o valor gravado é o calculado no SQL.
 */
function pagamentos_fechar_comanda(array $params): void
{
    $idComanda = pagamentos_para_id($params['id'] ?? null);
    if ($idComanda === null) {
        erro(400, 'Número da comanda inválido.');
    }

    $dados = entrada_json();
    $forma = $dados['forma_pagamento'] ?? null;
    $problema = pagamentos_validar_forma($forma);
    if ($problema !== null) {
        erro(422, $problema);
    }

    $conferido = pagamentos_para_centavos($dados['valor_total'] ?? null);
    if ($conferido === null) {
        erro(422, 'Informe o valor total conferido.');
    }

    $idFuncionario = usuario_logado()['id'];
    $funcoes = usuario_logado()['funcoes'];
    $funcaoRecebimento = in_array('administrador', $funcoes, true) ? 'administrador' : 'caixa';

    $idPagamento = transacao(static function () use ($idComanda, $forma, $conferido, $idFuncionario, $funcaoRecebimento): int {
        $comanda = pagamentos_travar_comanda($idComanda);
        if ($comanda === null) {
            erro(404, 'Comanda não encontrada.');
        }
        $problema = pagamentos_validar_comanda_aberta($comanda['status']);
        if ($problema !== null) {
            erro(409, $problema);
        }

        $total = pagamentos_total_da_comanda($idComanda);
        $totalCentavos = pagamentos_para_centavos($total);

        $problema = pagamentos_validar_total($totalCentavos);
        if ($problema !== null) {
            erro(422, $problema);
        }
        $problema = pagamentos_validar_conferencia($totalCentavos, $conferido);
        if ($problema !== null) {
            erro(409, $problema);
        }

        return pagamentos_registrar($idComanda, $total, $forma, $idFuncionario, $funcaoRecebimento);
    });

    resposta_json(pagamentos_formatar(pagamentos_buscar_por_id($idPagamento)), 201);
}

/**
 * GET /pagamentos?de=AAAA-MM-DD&ate=AAAA-MM-DD&forma=pix  (padrão: hoje, todas as formas)
 * HU11: pagamentos do período (= comandas encerradas), total e resumo por forma para o fechamento de caixa.
 * Os itens consumidos de cada comanda vêm de GET /comandas/{id}/pedidos.
 */
function pagamentos_listar(array $params): void
{
    $hoje  = date('Y-m-d');
    $de    = trim((string) ($_GET['de'] ?? $hoje));
    $ate   = trim((string) ($_GET['ate'] ?? $de));
    $forma = trim((string) ($_GET['forma'] ?? ''));

    $problema = pagamentos_validar_periodo($de, $ate) ?? pagamentos_validar_filtro_forma($forma);
    if ($problema !== null) {
        erro(422, $problema);
    }

    $resumo = [];
    $totalCentavos = 0; // soma em centavos inteiros, sem erro de float
    foreach (pagamentos_resumo_periodo($de, $ate, $forma) as $linha) {
        $centavos = pagamentos_para_centavos((string) $linha['total']);
        $totalCentavos += $centavos;
        $resumo[$linha['forma_pagamento']] = [
            'forma_pagamento' => $linha['forma_pagamento'],
            'quantidade'      => (int) $linha['quantidade'],
            'total'           => $centavos / 100, // só para exibir
        ];
    }
    // Sempre na ordem de PAGAMENTOS_FORMAS, só com as formas que tiveram pagamento.
    $resumo = array_values(array_filter(array_map(
        static fn (string $chave) => $resumo[$chave] ?? null,
        array_keys(PAGAMENTOS_FORMAS)
    )));

    resposta_json([
        'de'         => $de,
        'ate'        => $ate,
        'forma'      => $forma === '' ? null : $forma,
        'total'      => $totalCentavos / 100,
        'resumo'     => $resumo,
        'pagamentos' => array_map('pagamentos_formatar', pagamentos_buscar_periodo($de, $ate, $forma)),
    ]);
}

/** GET /comandas/{id}/pagamento — como a comanda foi paga (404 enquanto não foi). */
function pagamentos_buscar_comanda(array $params): void
{
    $idComanda = pagamentos_para_id($params['id'] ?? null);
    if ($idComanda === null) {
        erro(400, 'Número da comanda inválido.');
    }

    $pagamento = pagamentos_buscar_da_comanda($idComanda);
    if ($pagamento === null) {
        erro(404, 'Esta comanda ainda não foi paga.');
    }
    resposta_json(pagamentos_formatar($pagamento));
}
