<?php
// Testes das regras puras de pagamentos (HU08) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/pagamentos_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha — assim dá para usar em CI.

declare(strict_types=1);

require __DIR__ . '/../src/modules/pagamentos/rules.php';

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

// --- Forma de pagamento (RF07) ----------------------------------------------
verificar('forma: pix é aceita', null, static fn () => pagamentos_validar_forma('pix'));
verificar('forma: cartão de débito é aceita', null, static fn () => pagamentos_validar_forma('cartao_debito'));
$mensagemForma = 'Escolha a forma de pagamento: dinheiro, PIX, cartão de crédito ou cartão de débito.';
verificar('forma: "cartao" genérico é recusado', $mensagemForma, static fn () => pagamentos_validar_forma('cartao'));
verificar('forma: ausente é recusada (CA07)', $mensagemForma, static fn () => pagamentos_validar_forma(null));

// --- Centavos ---------------------------------------------------------------
verificar('centavos: inteiro', 15900, static fn () => pagamentos_para_centavos(159));
verificar('centavos: float com 1 casa', 15990, static fn () => pagamentos_para_centavos(159.9));
verificar('centavos: float com 2 casas (0.1 + 0.2)', 30, static fn () => pagamentos_para_centavos(0.1 + 0.2));
verificar('centavos: texto DECIMAL do banco', 15900, static fn () => pagamentos_para_centavos('159.00'));
verificar('centavos: texto com vírgula', 4590, static fn () => pagamentos_para_centavos('45,9'));
verificar('centavos: 3 casas é recusado', null, static fn () => pagamentos_para_centavos('1.999'));
verificar('centavos: float com 3 casas é recusado', null, static fn () => pagamentos_para_centavos(1.999));
verificar('centavos: negativo é recusado', null, static fn () => pagamentos_para_centavos(-5));
verificar('centavos: texto com letra é recusado', null, static fn () => pagamentos_para_centavos('10a'));
verificar('centavos: ausente é recusado', null, static fn () => pagamentos_para_centavos(null));

// --- Fechamento -------------------------------------------------------------
verificar('comanda aberta pode pagar', null, static fn () => pagamentos_validar_comanda_aberta('aberta'));
verificar('comanda encerrada não paga de novo', 'Esta comanda já foi encerrada.', static fn () => pagamentos_validar_comanda_aberta('encerrada'));
verificar('comanda cancelada não paga', 'Esta comanda foi cancelada e não pode ser paga.', static fn () => pagamentos_validar_comanda_aberta('cancelada'));
verificar('total positivo', null, static fn () => pagamentos_validar_total(1));
verificar('comanda sem consumo', 'A comanda não tem consumo para pagar.', static fn () => pagamentos_validar_total(0));
verificar('conferência igual', null, static fn () => pagamentos_validar_conferencia(15900, 15900));
verificar(
    'conferência diferente (alguém anotou pedido no meio)',
    'O total da comanda mudou desde que a conta foi aberta. Confira o novo valor e confirme de novo.',
    static fn () => pagamentos_validar_conferencia(21100, 15900)
);

// --- Data do filtro ---------------------------------------------------------
verificar('data: válida', null, static fn () => pagamentos_validar_data('2026-11-07'));
verificar('data: 29/02 de ano bissexto', null, static fn () => pagamentos_validar_data('2028-02-29'));
verificar('data: 30/02 é recusada', 'Data inválida. Use o formato AAAA-MM-DD.', static fn () => pagamentos_validar_data('2026-02-30'));
verificar('data: formato brasileiro é recusado', 'Data inválida. Use o formato AAAA-MM-DD.', static fn () => pagamentos_validar_data('07/11/2026'));

// --- HU11: período e forma -------------------------------------------------
verificar('período: um dia', null, static fn () => pagamentos_validar_periodo('2026-11-07', '2026-11-07'));
verificar('período: mês de 31 dias', null, static fn () => pagamentos_validar_periodo('2026-10-01', '2026-10-31'));
verificar(
    'período: 32 dias é recusado',
    'Consulte no máximo 31 dias por vez.',
    static fn () => pagamentos_validar_periodo('2026-10-01', '2026-11-01')
);
verificar(
    'período: invertido é recusado',
    'A data inicial deve ser anterior ou igual à data final.',
    static fn () => pagamentos_validar_periodo('2026-11-07', '2026-11-06')
);
verificar(
    'período: data final inválida',
    'Data inválida. Use o formato AAAA-MM-DD.',
    static fn () => pagamentos_validar_periodo('2026-11-01', '2026-11-31')
);
verificar('filtro de forma: vazio = todas', null, static fn () => pagamentos_validar_filtro_forma(''));
verificar('filtro de forma: pix', null, static fn () => pagamentos_validar_filtro_forma('pix'));
verificar(
    'filtro de forma: desconhecida',
    'Escolha a forma de pagamento: dinheiro, PIX, cartão de crédito ou cartão de débito.',
    static fn () => pagamentos_validar_filtro_forma('vale')
);

// --- Pedidos entregues ------------------------------------------------------
verificar('todos entregues: pode pagar', null, static fn () => pagamentos_validar_pedidos_entregues(0));
verificar(
    '1 pedido não entregue',
    'Ainda há 1 pedido não entregue nesta comanda. O pagamento só é feito com todos os pedidos entregues.',
    static fn () => pagamentos_validar_pedidos_entregues(1)
);
verificar(
    '3 pedidos não entregues',
    'Ainda há 3 pedidos não entregues nesta comanda. O pagamento só é feito com todos os pedidos entregues.',
    static fn () => pagamentos_validar_pedidos_entregues(3)
);

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
