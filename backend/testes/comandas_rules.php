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
verificar(
    'status: outro é recusado',
    'Status inválido: use "aberta" ou "encerrada".',
    static fn () => comandas_validar_status_filtro('cancelada')
);

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
