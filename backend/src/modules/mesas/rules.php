<?php
// Módulo mesas — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU13 (cadastrar e inativar mesas: número único e capacidade, CA12), RF10 (situação lida de vw_situacao_mesas).
// Prefixo das funções: mesas_.

declare(strict_types=1);

const MESAS_NUMERO_MAXIMO     = 9999;
const MESAS_CAPACIDADE_MAXIMA = 50;

/**
 * Converte o valor vindo do JSON em inteiro positivo, ou null se não for um.
 * Aceita 4 e "4"; recusa 4.5, "4a", "", true e null.
 */
function mesas_para_inteiro(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor;
    }
    if (is_string($valor) && preg_match('/^[0-9]{1,9}$/', trim($valor))) {
        return (int) trim($valor);
    }
    return null;
}

/** Devolve a mensagem de erro, ou null se o número da mesa é aceitável (CA12). */
function mesas_validar_numero(?int $numero): ?string
{
    if ($numero === null || $numero < 1 || $numero > MESAS_NUMERO_MAXIMO) {
        return 'Informe o número da mesa (de 1 a ' . MESAS_NUMERO_MAXIMO . ').';
    }
    return null;
}

/** Devolve a mensagem de erro, ou null se a capacidade é aceitável (CA12). */
function mesas_validar_capacidade(?int $capacidade): ?string
{
    if ($capacidade === null || $capacidade < 1 || $capacidade > MESAS_CAPACIDADE_MAXIMA) {
        return 'Informe a capacidade da mesa (de 1 a ' . MESAS_CAPACIDADE_MAXIMA . ' lugares).';
    }
    return null;
}

/**
 * Mesa com comanda aberta não pode ser inativada: a comanda ficaria presa a uma mesa fora de uso.
 * Devolve a mensagem de erro, ou null se a mudança é permitida.
 */
function mesas_validar_inativacao(string $situacaoAtual, bool $ativaNova): ?string
{
    if (!$ativaNova && $situacaoAtual === 'ocupada') {
        return 'A mesa tem comanda aberta. Encerre ou transfira a comanda antes de inativá-la.';
    }
    return null;
}
