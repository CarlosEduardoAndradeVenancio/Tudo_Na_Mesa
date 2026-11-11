<?php
// Testes das regras puras de reservas (HU03, RN05) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/reservas_rules.php
//
// Código de saída 0 quando tudo passa e 1 quando alguma verificação falha.

declare(strict_types=1);

require __DIR__ . '/../src/modules/reservas/rules.php';

$total  = 0;
$falhas = 0;

function verificar(string $descricao, mixed $esperado, callable $obter): void
{
    global $total, $falhas;
    $total++;

    try {
        $recebido = $obter();
    } catch (Throwable $erro) {
        $falhas++;
        echo "FALHA  {$descricao}\n       erro: " . $erro->getMessage() . "\n";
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

// --- Data e hora ------------------------------------------------------------
verificar('data e hora do formulário', '2026-11-10 20:00:00', static fn () => reservas_normalizar_data_hora('2026-11-10T20:00'));
verificar('data e hora com segundos', '2026-11-10 20:00:00', static fn () => reservas_normalizar_data_hora('2026-11-10 20:00:45'));
verificar('hora inválida', null, static fn () => reservas_normalizar_data_hora('2026-11-10T24:00'));
verificar('dia inválido', null, static fn () => reservas_normalizar_data_hora('2026-02-30T20:00'));
verificar('não texto', null, static fn () => reservas_normalizar_data_hora(20));
verificar('data: válida', null, static fn () => reservas_validar_data('2026-11-10'));
verificar('data: formato brasileiro', 'Data inválida. Use o formato AAAA-MM-DD.', static fn () => reservas_validar_data('10/11/2026'));

// --- Campos (CA03) ----------------------------------------------------------
$agora = '2026-11-10 18:30:20';
$valida = static fn (array $mudar = []) => reservas_validar(
    $mudar['mesa'] ?? 3,
    $mudar['cliente'] ?? 'Ana',
    array_key_exists('inicio', $mudar) ? $mudar['inicio'] : '2026-11-10 20:00:00',
    array_key_exists('fim', $mudar) ? $mudar['fim'] : '2026-11-10 22:00:00',
    array_key_exists('pessoas', $mudar) ? $mudar['pessoas'] : 4,
    $agora
);
verificar('reserva completa', null, static fn () => $valida());
verificar('sem mesa', 'Escolha a mesa da reserva.', static fn () => reservas_validar(null, 'Ana', '2026-11-10 20:00:00', '2026-11-10 22:00:00', 4, $agora));
verificar('sem cliente', 'Informe o nome do cliente responsável.', static fn () => $valida(['cliente' => '']));
verificar('cliente longo', 'O nome do cliente deve ter no máximo 100 caracteres.', static fn () => $valida(['cliente' => str_repeat('a', 101)]));
verificar('sem entrada', 'Informe a data e o horário de entrada.', static fn () => $valida(['inicio' => null]));
verificar('sem saída', 'Informe a previsão de saída.', static fn () => $valida(['fim' => null]));
verificar('saída igual à entrada', 'A previsão de saída deve ser depois do horário de entrada.',
    static fn () => $valida(['fim' => '2026-11-10 20:00:00']));
verificar('saída antes da entrada', 'A previsão de saída deve ser depois do horário de entrada.',
    static fn () => $valida(['fim' => '2026-11-10 19:00:00']));
verificar('entrada no passado', 'Não é possível reservar para um horário que já passou.',
    static fn () => $valida(['inicio' => '2026-11-10 18:29:00']));
verificar('entrada no minuto atual vale', null, static fn () => $valida(['inicio' => '2026-11-10 18:30:00']));
verificar('reserva que passa da meia-noite', null, static fn () => $valida(['inicio' => '2026-11-10 23:00:00', 'fim' => '2026-11-11 01:00:00']));
verificar('sem pessoas', 'Informe a quantidade de pessoas.', static fn () => $valida(['pessoas' => null]));

// --- Mesa -------------------------------------------------------------------
$mesa = ['numero' => 3, 'capacidade' => 4, 'ativa' => true];
verificar('mesa comporta', null, static fn () => reservas_validar_mesa($mesa, 4));
verificar('mesa pequena', 'A mesa 3 comporta no máximo 4 pessoas.', static fn () => reservas_validar_mesa($mesa, 5));
verificar('mesa inativa', 'A mesa 3 está inativa e não pode ser reservada.',
    static fn () => reservas_validar_mesa(['ativa' => false] + $mesa, 2));
verificar('mesa inexistente', 'Mesa não encontrada.', static fn () => reservas_validar_mesa(null, 2));

// --- RN05: sobreposição -----------------------------------------------------
$conflita = static fn (string $i, string $f) => reservas_conflitam($i, $f, '2026-11-10 20:00:00', '2026-11-10 22:00:00');
verificar('RN05: dentro', true, static fn () => $conflita('2026-11-10 20:30:00', '2026-11-10 21:00:00'));
verificar('RN05: cobre tudo', true, static fn () => $conflita('2026-11-10 19:00:00', '2026-11-10 23:00:00'));
verificar('RN05: começa no meio', true, static fn () => $conflita('2026-11-10 21:00:00', '2026-11-10 23:00:00'));
verificar('RN05: termina no meio', true, static fn () => $conflita('2026-11-10 19:00:00', '2026-11-10 20:30:00'));
verificar('RN05: termina quando a outra começa', false, static fn () => $conflita('2026-11-10 18:00:00', '2026-11-10 20:00:00'));
verificar('RN05: começa quando a outra termina', false, static fn () => $conflita('2026-11-10 22:00:00', '2026-11-10 23:00:00'));
verificar('RN05: outro dia', false, static fn () => $conflita('2026-11-11 20:00:00', '2026-11-11 22:00:00'));

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
