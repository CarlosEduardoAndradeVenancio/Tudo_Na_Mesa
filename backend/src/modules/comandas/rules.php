<?php
// Módulo comandas — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU04 (comanda de mesa: mesa ativa + nome do cliente, CA04; várias por mesa, RN04),
// HU10/RF08 (comanda de retirada/balcão: sem mesa, não ocupa mesa, CA09). Ordem da lista: RN01 (no SQL).
// Prefixo das funções: comandas_.

declare(strict_types=1);

const COMANDAS_STATUS = ['aberta', 'encerrada'];

/** Converte o id vindo do JSON/URL em inteiro positivo, ou null. Aceita 3 e "3". */
function comandas_para_id(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor > 0 ? $valor : null;
    }
    if (is_string($valor) && preg_match('/^[1-9][0-9]{0,9}$/', trim($valor))) {
        return (int) trim($valor);
    }
    return null;
}

/** Número visível da comanda (SMALLINT UNSIGNED). */
function comandas_para_numero(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor >= 1 && $valor <= 65535 ? $valor : null;
    }
    if (is_string($valor) && preg_match('/^[0-9]{1,5}$/', trim($valor))) {
        $numero = (int) trim($valor);
        return $numero >= 1 && $numero <= 65535 ? $numero : null;
    }
    return null;
}

/** Devolve a mensagem de erro, ou null se o nome do cliente é aceitável (CA04). */
function comandas_validar_cliente(string $nome): ?string
{
    if ($nome === '') {
        return 'Informe o nome do cliente.';
    }
    if (mb_strlen($nome) > 100) {
        return 'O nome do cliente deve ter no máximo 100 caracteres.';
    }
    return null;
}

/**
 * A comanda de mesa exige mesa existente e ativa (RN04/CA04).
 * Mesa ocupada ou reservada pode receber outra comanda (uma por pessoa).
 * $mesa: ['ativa' => bool|int] ou null se não existe.
 */
function comandas_validar_mesa(?array $mesa): ?string
{
    if ($mesa === null) {
        return 'Escolha uma mesa existente.';
    }
    if (!(bool) $mesa['ativa']) {
        return 'Esta mesa está inativa e não pode receber comandas.';
    }
    return null;
}

/** Filtro da listagem: só "aberta" ou "encerrada". */
function comandas_validar_status_filtro(string $status): ?string
{
    if (!in_array($status, COMANDAS_STATUS, true)) {
        return 'Status inválido: use "aberta" ou "encerrada".';
    }
    return null;
}
