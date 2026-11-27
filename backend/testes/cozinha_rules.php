<?php
// Testes das regras puras da cozinha (HU06) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/cozinha_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha — assim dá para usar em CI.

declare(strict_types=1);

require __DIR__ . '/../src/modules/cozinha/rules.php';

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

// --- Id do pedido -----------------------------------------------------------
verificar('id: número é aceito', 7, static fn () => cozinha_para_id(7));
verificar('id: texto com dígitos é aceito', 12, static fn () => cozinha_para_id('12'));
verificar('id: zero é recusado', null, static fn () => cozinha_para_id(0));
verificar('id: texto com letra é recusado', null, static fn () => cozinha_para_id('3a'));

// --- Próximo status (RF06) --------------------------------------------------
verificar('próximo: pendente -> em_preparo', 'em_preparo', static fn () => cozinha_proximo_status('pendente'));
verificar('próximo: em_preparo -> pronto', 'pronto', static fn () => cozinha_proximo_status('em_preparo'));
verificar('próximo: pronto -> entregue', 'entregue', static fn () => cozinha_proximo_status('pronto'));
verificar('próximo: entregue é o fim', null, static fn () => cozinha_proximo_status('entregue'));
verificar('próximo: cancelado é o fim', null, static fn () => cozinha_proximo_status('cancelado'));

// --- Valor do status --------------------------------------------------------
verificar('valor: em_preparo é aceito', null, static fn () => cozinha_validar_status_pedido('em_preparo'));
verificar('valor: entregue é aceito', null, static fn () => cozinha_validar_status_pedido('entregue'));
verificar(
    'valor: desconhecido é recusado',
    'Status inválido. Use em_preparo, pronto ou entregue.',
    static fn () => cozinha_validar_status_pedido('finalizado')
);
verificar(
    'valor: ausente é recusado',
    'Status inválido. Use em_preparo, pronto ou entregue.',
    static fn () => cozinha_validar_status_pedido(null)
);
verificar(
    'valor: cancelado vai para o cancelamento com motivo',
    'Para cancelar um pedido use o cancelamento com motivo.',
    static fn () => cozinha_validar_status_pedido('cancelado')
);
verificar(
    'valor: voltar para pendente é recusado',
    'O status do pedido não volta para pendente.',
    static fn () => cozinha_validar_status_pedido('pendente')
);

// --- Mudança contra o status atual ------------------------------------------
verificar('mudança: pendente -> em_preparo pode', null, static fn () => cozinha_validar_mudanca('pendente', 'em_preparo'));
verificar('mudança: pronto -> entregue pode', null, static fn () => cozinha_validar_mudanca('pronto', 'entregue'));
verificar(
    'mudança: pular etapa é recusado',
    'O pedido está pendente; o próximo passo é em preparo.',
    static fn () => cozinha_validar_mudanca('pendente', 'pronto')
);
verificar(
    'mudança: segundo clique no mesmo passo é recusado',
    'O pedido está em preparo; o próximo passo é pronto.',
    static fn () => cozinha_validar_mudanca('em_preparo', 'em_preparo')
);
verificar(
    'mudança: voltar etapa é recusado',
    'O pedido está pronto; o próximo passo é entregue.',
    static fn () => cozinha_validar_mudanca('pronto', 'em_preparo')
);
verificar(
    'mudança: entregue não muda mais',
    'O pedido já está entregue e não muda mais de status.',
    static fn () => cozinha_validar_mudanca('entregue', 'entregue')
);
verificar(
    'mudança: cancelado não muda mais',
    'O pedido já está cancelado e não muda mais de status.',
    static fn () => cozinha_validar_mudanca('cancelado', 'em_preparo')
);

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
