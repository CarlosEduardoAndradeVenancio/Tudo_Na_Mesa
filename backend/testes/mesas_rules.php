<?php
// Testes das regras puras de mesas (HU13) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/mesas_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha — assim dá para usar em CI.

declare(strict_types=1);

require __DIR__ . '/../src/modules/mesas/rules.php';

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

// --- Conversão para inteiro -------------------------------------------------
verificar('inteiro: número JSON é aceito', 4, static fn () => mesas_para_inteiro(4));
verificar('inteiro: texto com dígitos é aceito', 12, static fn () => mesas_para_inteiro(' 12 '));
verificar('inteiro: decimal é recusado', null, static fn () => mesas_para_inteiro(4.5));
verificar('inteiro: texto com letra é recusado', null, static fn () => mesas_para_inteiro('4a'));
verificar('inteiro: texto vazio é recusado', null, static fn () => mesas_para_inteiro(''));
verificar('inteiro: negativo em texto é recusado', null, static fn () => mesas_para_inteiro('-3'));
verificar('inteiro: booleano é recusado', null, static fn () => mesas_para_inteiro(true));
verificar('inteiro: ausente é recusado', null, static fn () => mesas_para_inteiro(null));

// --- Número da mesa ---------------------------------------------------------
verificar('número: 1 é aceito', null, static fn () => mesas_validar_numero(1));
verificar('número: máximo é aceito', null, static fn () => mesas_validar_numero(MESAS_NUMERO_MAXIMO));
verificar(
    'número: zero é recusado',
    'Informe o número da mesa (de 1 a 9999).',
    static fn () => mesas_validar_numero(0)
);
verificar(
    'número: acima do máximo é recusado',
    'Informe o número da mesa (de 1 a 9999).',
    static fn () => mesas_validar_numero(MESAS_NUMERO_MAXIMO + 1)
);
verificar(
    'número: ausente é recusado',
    'Informe o número da mesa (de 1 a 9999).',
    static fn () => mesas_validar_numero(null)
);

// --- Capacidade -------------------------------------------------------------
verificar('capacidade: 1 lugar é aceito', null, static fn () => mesas_validar_capacidade(1));
verificar('capacidade: máximo é aceito', null, static fn () => mesas_validar_capacidade(MESAS_CAPACIDADE_MAXIMA));
verificar(
    'capacidade: zero é recusada (CA12)',
    'Informe a capacidade da mesa (de 1 a 50 lugares).',
    static fn () => mesas_validar_capacidade(0)
);
verificar(
    'capacidade: acima do máximo é recusada',
    'Informe a capacidade da mesa (de 1 a 50 lugares).',
    static fn () => mesas_validar_capacidade(MESAS_CAPACIDADE_MAXIMA + 1)
);

// --- Inativação -------------------------------------------------------------
verificar('inativar: mesa livre pode', null, static fn () => mesas_validar_inativacao('livre', false));
verificar('inativar: mesa reservada pode', null, static fn () => mesas_validar_inativacao('reservada', false));
verificar(
    'inativar: mesa ocupada não pode',
    'A mesa tem comanda aberta. Encerre ou transfira a comanda antes de inativá-la.',
    static fn () => mesas_validar_inativacao('ocupada', false)
);
verificar('inativar: editar mesa ocupada sem inativar pode', null, static fn () => mesas_validar_inativacao('ocupada', true));
verificar('reativar: mesa inativa pode', null, static fn () => mesas_validar_inativacao('inativa', true));

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
