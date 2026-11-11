<?php
// Módulo reservas — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU03 (RF03/CA03): reserva de uma mesa com cliente responsável, data, horário de início, previsão de
// saída e quantidade de pessoas. RN05: só caixa e administrador reservam (o roteador confere) e a mesma
// mesa não pode ter duas reservas sobrepostas: conflita se inicio_novo < fim_existente E
// fim_novo > inicio_existente (a checagem com o banco é feita em transação, com a mesa travada).
// A desistência exclui a reserva (não há status).
// Prefixo das funções: reservas_.

declare(strict_types=1);

const RESERVAS_MAX_NOME = 100; // tamanho de reservas.nome_cliente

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
 * $inicio e $fim já normalizados (ou null se inválidos); $agora no mesmo formato ("AAAA-MM-DD HH:MM:SS").
 */
function reservas_validar(?int $idMesa, string $cliente, ?string $inicio, ?string $fim, ?int $pessoas, string $agora): ?string
{
    if ($idMesa === null) {
        return 'Escolha a mesa da reserva.';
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

/** A mesa precisa estar ativa e comportar as pessoas. $mesa: ['numero', 'capacidade', 'ativa'] ou null. */
function reservas_validar_mesa(?array $mesa, int $pessoas): ?string
{
    if ($mesa === null) {
        return 'Mesa não encontrada.';
    }
    if (!$mesa['ativa']) {
        return "A mesa {$mesa['numero']} está inativa e não pode ser reservada.";
    }
    if ($pessoas > $mesa['capacidade']) {
        return "A mesa {$mesa['numero']} comporta no máximo {$mesa['capacidade']} pessoas.";
    }
    return null;
}

/** RN05: dois períodos [início, fim) se sobrepõem? Encostar (um termina quando o outro começa) não conflita. */
function reservas_conflitam(string $inicioNovo, string $fimNovo, string $inicioExistente, string $fimExistente): bool
{
    return $inicioNovo < $fimExistente && $fimNovo > $inicioExistente;
}
