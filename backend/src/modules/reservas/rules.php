<?php
// Módulo reservas — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU03 (RF03/CA03): reserva de uma ou mais mesas (grupos grandes) com cliente responsável, data, horário
// de início, previsão de saída e quantidade de pessoas, que não pode passar da soma das capacidades.
// RN05: só caixa e administrador reservam (o roteador confere) e nenhuma das mesas pode ter outra reserva
// sobreposta: conflita se inicio_novo < fim_existente E fim_novo > inicio_existente (a checagem com o
// banco é feita em transação, com as mesas travadas).
// A desistência exclui a reserva (não há status).
// Prefixo das funções: reservas_.

declare(strict_types=1);

const RESERVAS_MAX_NOME  = 100; // tamanho de reservas.nome_cliente
const RESERVAS_MAX_MESAS = 20;  // mesas numa mesma reserva (limite de sanidade da requisição)

/** Inteiro positivo vindo do JSON (3 ou "3"), ou null. */
function reservas_para_inteiro(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor > 0 ? $valor : null;
    }
    if (is_string($valor) && preg_match('/^[1-9][0-9]{0,9}$/', trim($valor))) {
        return (int) trim($valor);
    }
    return null;
}

/**
 * Mesas da reserva vindas do JSON: lista de ids ([3, 4] ou ["3", "4"]), sem repetição e na ordem
 * crescente (a ordem em que são travadas). [] se não veio nada; null se algum id for inválido.
 */
function reservas_ids_mesas(mixed $valor): ?array
{
    if ($valor === null) {
        return [];
    }
    if (!is_array($valor) || !array_is_list($valor)) {
        return null;
    }
    $ids = [];
    foreach ($valor as $item) {
        $id = reservas_para_inteiro($item);
        if ($id === null) {
            return null;
        }
        $ids[$id] = $id;
    }
    sort($ids);
    return array_values($ids);
}

/** Data "AAAA-MM-DD" válida, ou a mensagem de erro. */
function reservas_validar_data(string $data): ?string
{
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $data, $p) !== 1 || !checkdate((int) $p[2], (int) $p[3], (int) $p[1])) {
        return 'Data inválida. Use o formato AAAA-MM-DD.';
    }
    return null;
}

/**
 * Data e hora do formulário ("AAAA-MM-DDTHH:MM" ou "AAAA-MM-DD HH:MM[:SS]") no formato do banco
 * ("AAAA-MM-DD HH:MM:00"), ou null se for inválida.
 */
function reservas_normalizar_data_hora(mixed $valor): ?string
{
    if (!is_string($valor)) {
        return null;
    }
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2})?$/', trim($valor), $p) !== 1) {
        return null;
    }
    if (!checkdate((int) $p[2], (int) $p[3], (int) $p[1]) || (int) $p[4] > 23 || (int) $p[5] > 59) {
        return null;
    }
    return "{$p[1]}-{$p[2]}-{$p[3]} {$p[4]}:{$p[5]}:00";
}

/**
 * Confere os campos da reserva (CA03: mesa, cliente, data, horário e pessoas são obrigatórios).
 * $idsMesas vem de reservas_ids_mesas() (null = id inválido); $inicio e $fim já normalizados (ou null
 * se inválidos); $agora no mesmo formato ("AAAA-MM-DD HH:MM:SS").
 */
function reservas_validar(?array $idsMesas, string $cliente, ?string $inicio, ?string $fim, ?int $pessoas, string $agora): ?string
{
    if ($idsMesas === null) {
        return 'Mesa da reserva inválida.';
    }
    if ($idsMesas === []) {
        return 'Escolha ao menos uma mesa para a reserva.';
    }
    if (count($idsMesas) > RESERVAS_MAX_MESAS) {
        return 'Uma reserva pode ter no máximo ' . RESERVAS_MAX_MESAS . ' mesas.';
    }
    if ($cliente === '') {
        return 'Informe o nome do cliente responsável.';
    }
    if (mb_strlen($cliente) > RESERVAS_MAX_NOME) {
        return 'O nome do cliente deve ter no máximo ' . RESERVAS_MAX_NOME . ' caracteres.';
    }
    if ($inicio === null) {
        return 'Informe a data e o horário de entrada.';
    }
    if ($fim === null) {
        return 'Informe a previsão de saída.';
    }
    if ($fim <= $inicio) {
        return 'A previsão de saída deve ser depois do horário de entrada.';
    }
    // Compara até o minuto: reservar "para agora" ainda vale.
    if (substr($inicio, 0, 16) < substr($agora, 0, 16)) {
        return 'Não é possível reservar para um horário que já passou.';
    }
    if ($pessoas === null) {
        return 'Informe a quantidade de pessoas.';
    }
    return null;
}

/**
 * Todas as mesas precisam existir e estar ativas, e juntas comportar as pessoas.
 * $mesas: [['numero', 'capacidade', 'ativa'], ...] das mesas encontradas; $quantidadePedida: quantas foram escolhidas.
 */
function reservas_validar_mesas(array $mesas, int $quantidadePedida, int $pessoas): ?string
{
    if (count($mesas) !== $quantidadePedida || $mesas === []) {
        return $quantidadePedida > 1 ? 'Uma das mesas escolhidas não foi encontrada.' : 'Mesa não encontrada.';
    }
    $capacidade = 0;
    foreach ($mesas as $mesa) {
        if (!$mesa['ativa']) {
            return "A mesa {$mesa['numero']} está inativa e não pode ser reservada.";
        }
        $capacidade += $mesa['capacidade'];
    }
    if ($pessoas > $capacidade) {
        if (count($mesas) === 1) {
            return "A mesa {$mesas[0]['numero']} comporta no máximo {$capacidade} pessoas.";
        }
        $numeros = reservas_listar_numeros(array_column($mesas, 'numero'));
        return "As mesas {$numeros} comportam juntas no máximo {$capacidade} pessoas. Escolha mais mesas.";
    }
    return null;
}

/** [3, 4, 6] -> "3, 4 e 6". */
function reservas_listar_numeros(array $numeros): string
{
    sort($numeros);
    $ultimo = array_pop($numeros);
    return $numeros === [] ? (string) $ultimo : implode(', ', $numeros) . " e {$ultimo}";
}

/** RN05: dois períodos [início, fim) se sobrepõem? Encostar (um termina quando o outro começa) não conflita. */
function reservas_conflitam(string $inicioNovo, string $fimNovo, string $inicioExistente, string $fimExistente): bool
{
    return $inicioNovo < $fimExistente && $fimNovo > $inicioExistente;
}
