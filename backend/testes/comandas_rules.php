<?php
// Testes das regras puras de comandas (HU04, HU10) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/comandas_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha — assim dá para usar em CI.

declare(strict_types=1);

require __DIR__ . '/../src/modules/comandas/rules.php';

$total  = 0;
$falhas = 0;

/**
 * Executa uma verificação e compara o resultado com o esperado usando ===.
 *
 * O valor esperado é comparado com o retorno da closure $obter. Se a chamada
 * lançar erro (por exemplo, função ainda não implementada), isso conta como
 * falha e a mensagem da exceção aparece na saída — é o RED do TDD.
 */
function verificar(string $descricao, mixed $esperado, callable $obter): void
{
    global $total, $falhas;
    $total++;

    try {
        $recebido = $obter();
    } catch (Throwable $erro) {
        $falhas++;
        echo "FALHA  {$descricao}\n";
        echo '       esperado: ' . var_export($esperado, true) . "\n";
        echo '       erro:     ' . get_class($erro) . ': ' . $erro->getMessage() . "\n";
        return;
    }

    if ($recebido === $esperado) {
        echo "ok     {$descricao}\n";
        return;
    }

    $falhas++;
    echo "FALHA  {$descricao}\n";
    echo '       esperado: ' . var_export($esperado, true) . "\n";
    echo '       recebido: ' . var_export($recebido, true) . "\n";
}


// --- Id ---------------------------------------------------------------------
verificar('id: inteiro', 12, static fn () => comandas_para_id(12));
verificar('id: texto', 12, static fn () => comandas_para_id('12'));
verificar('id: zero é recusado', null, static fn () => comandas_para_id(0));
verificar('id: "retirada" é recusado', null, static fn () => comandas_para_id('retirada'));
verificar('id: ausente é recusado', null, static fn () => comandas_para_id(null));

// comandas_para_numero (SMALLINT UNSIGNED: 1 a 65535)
verificar('número: inteiro', 7, static fn () => comandas_para_numero(7));
verificar('número: texto', 7, static fn () => comandas_para_numero(' 7 '));
verificar('número: 65535 em texto é aceito', 65535, static fn () => comandas_para_numero('65535'));
verificar('número: zero é recusado', null, static fn () => comandas_para_numero('0'));
verificar('número: acima de 65535 é recusado', null, static fn () => comandas_para_numero(65536));
verificar('número: acima de 65535 em texto é recusado', null, static fn () => comandas_para_numero('70000'));
verificar('número: decimal é recusado', null, static fn () => comandas_para_numero('7.5'));

// --- Cliente (CA04) ---------------------------------------------------------
verificar('cliente: nome aceito', null, static fn () => comandas_validar_cliente('Ana Souza'));
verificar('cliente: vazio é recusado', 'Informe o nome do cliente.', static fn () => comandas_validar_cliente(''));
verificar(
    'cliente: mais de 100 caracteres é recusado',
    'O nome do cliente deve ter no máximo 100 caracteres.',
    static fn () => comandas_validar_cliente(str_repeat('a', 101))
);
verificar('cliente: 100 caracteres com acento é aceito', null, static fn () => comandas_validar_cliente(str_repeat('é', 100)));

// --- Mesa (RN04/CA04) -------------------------------------------------------
verificar('mesa: ativa é aceita', null, static fn () => comandas_validar_mesa(['ativa' => 1]));
verificar('mesa: inexistente é recusada', 'Escolha uma mesa existente.', static fn () => comandas_validar_mesa(null));
verificar(
    'mesa: inativa é recusada',
    'Esta mesa está inativa e não pode receber comandas.',
    static fn () => comandas_validar_mesa(['ativa' => 0])
);

// --- Filtro de status -------------------------------------------------------
verificar('status: aberta', null, static fn () => comandas_validar_status_filtro('aberta'));
verificar('status: encerrada', null, static fn () => comandas_validar_status_filtro('encerrada'));
verificar('status: cancelada', null, static fn () => comandas_validar_status_filtro('cancelada'));
verificar(
    'status: outro é recusado',
    'Status inválido: use "aberta", "encerrada" ou "cancelada".',
    static fn () => comandas_validar_status_filtro('paga')
);

// --- RN07: margem de 1 hora antes da reserva ----------------------------------
// Reserva das 17:00 às 19:00: das 16:00 até 19:00 a mesa só recebe as pessoas da reserva.
$inicio = '2026-11-20 17:00:00';
$fim    = '2026-11-20 19:00:00';
verificar('RN07: 15:59 ainda pode ocupar', false, static fn () => comandas_reserva_bloqueia($inicio, $fim, '2026-11-20 15:59:59'));
verificar('RN07: 16:00 bloqueia (1 h antes)', true, static fn () => comandas_reserva_bloqueia($inicio, $fim, '2026-11-20 16:00:00'));
verificar('RN07: 16:30 bloqueia', true, static fn () => comandas_reserva_bloqueia($inicio, $fim, '2026-11-20 16:30:00'));
verificar('RN07: durante a reserva bloqueia', true, static fn () => comandas_reserva_bloqueia($inicio, $fim, '2026-11-20 18:00:00'));
verificar('RN07: no fim da reserva libera', false, static fn () => comandas_reserva_bloqueia($inicio, $fim, '2026-11-20 19:00:00'));
verificar(
    'RN07: reserva às 00:30 bloqueia desde 23:30 do dia anterior',
    true,
    static fn () => comandas_reserva_bloqueia('2026-11-21 00:30:00', '2026-11-21 02:00:00', '2026-11-20 23:30:00')
);
$reservas = [
    ['nome_cliente' => 'Ana', 'inicio_em' => '2026-11-20 17:00:00', 'fim_em' => '2026-11-20 19:00:00'],
    ['nome_cliente' => 'Bia', 'inicio_em' => '2026-11-20 21:00:00', 'fim_em' => '2026-11-20 22:00:00'],
];
verificar('RN07: nenhuma reserva perto', null, static fn () => comandas_reserva_que_bloqueia($reservas, '2026-11-20 14:00:00'));
verificar('RN07: acha a reserva que bloqueia', 'Bia', static fn () => comandas_reserva_que_bloqueia($reservas, '2026-11-20 20:15:00')['nome_cliente']);
verificar(
    'RN07: mensagem com horário e limite',
    'A mesa 5 está reservada para Ana às 17:00. A partir das 16:00 ela só recebe as pessoas da reserva.',
    static fn () => comandas_mensagem_mesa_reservada(5, $reservas[0])
);

// --- Edição e cancelamento ----------------------------------------------------
verificar('aberta: pode editar/cancelar', null, static fn () => comandas_validar_aberta('aberta'));
verificar('encerrada: não muda', 'Esta comanda já foi paga e encerrada.', static fn () => comandas_validar_aberta('encerrada'));
verificar('cancelada: não muda', 'Esta comanda foi cancelada.', static fn () => comandas_validar_aberta('cancelada'));
verificar('motivo: aceito', null, static fn () => comandas_validar_motivo('aberta por engano'));
verificar('motivo: vazio é recusado', 'Informe o motivo do cancelamento.', static fn () => comandas_validar_motivo(''));
verificar(
    'motivo: mais de 255 é recusado',
    'O motivo deve ter no máximo 255 caracteres.',
    static fn () => comandas_validar_motivo(str_repeat('a', 256))
);
verificar('cancelar: sem pedidos válidos', null, static fn () => comandas_validar_cancelamento(0));
verificar(
    'cancelar: com pedido válido é recusado',
    'A comanda tem pedidos que não foram cancelados. Cancele-os antes '
        . '(pedido pronto ou entregue não é cancelado: a comanda precisa ser paga).',
    static fn () => comandas_validar_cancelamento(2)
);

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
