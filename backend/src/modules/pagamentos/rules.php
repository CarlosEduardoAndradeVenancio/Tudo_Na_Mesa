<?php
// Módulo pagamentos — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU08 (RF07/CA07): um pagamento integral por comanda aberta; o valor é o total calculado no SQL
// e precisa bater com o que o caixa viu na tela. Pagar encerra a comanda e libera a mesa (view).
// HU11 (RF09/CA10): histórico por período, com total por forma de pagamento; cada comanda
// encerrada tem exatamente um pagamento, então a lista de pagamentos é a das comandas encerradas.
// Prefixo das funções: pagamentos_.

declare(strict_types=1);

/** Formas aceitas (ENUM de pagamentos.forma_pagamento) e seus nomes na tela. */
const PAGAMENTOS_FORMAS = [
    'dinheiro'       => 'Dinheiro',
    'pix'            => 'PIX',
    'cartao_credito' => 'Cartão de crédito',
    'cartao_debito'  => 'Cartão de débito',
];

function pagamentos_para_id(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor > 0 ? $valor : null;
    }
    if (is_string($valor) && preg_match('/^[1-9][0-9]{0,9}$/', trim($valor)) === 1) {
        return (int) trim($valor);
    }
    return null;
}

function pagamentos_validar_forma(mixed $forma): ?string
{
    if (!is_string($forma) || !array_key_exists($forma, PAGAMENTOS_FORMAS)) {
        return 'Escolha a forma de pagamento: dinheiro, PIX, cartão de crédito ou cartão de débito.';
    }
    return null;
}

/**
 * Valor em reais (159, 159.9, "159.90", "159,90") convertido para centavos; o texto não passa por float. Devolve null se não for um valor com até 2 casas.
 */
function pagamentos_para_centavos(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor >= 0 ? $valor * 100 : null;
    }
    if (is_float($valor)) {
        // JSON manda 159.9 como float: aceita só se tiver no máximo 2 casas.
        $centavos = round($valor * 100);
        if ($valor < 0 || $valor > 99999999.99 || abs($valor * 100 - $centavos) > 1e-6) {
            return null;
        }
        return (int) $centavos;
    }
    if (!is_string($valor)) {
        return null;
    }
    $texto = str_replace(',', '.', trim($valor));
    if (preg_match('/^(\d{1,8})(?:\.(\d{1,2}))?$/', $texto, $partes) !== 1) {
        return null;
    }
    return (int) $partes[1] * 100 + (int) str_pad($partes[2] ?? '', 2, '0');
}

/** Só comanda aberta é paga (409 no handler). */
function pagamentos_validar_comanda_aberta(string $statusComanda): ?string
{
    if ($statusComanda === 'cancelada') {
        return 'Esta comanda foi cancelada e não pode ser paga.';
    }
    if ($statusComanda !== 'aberta') {
        return 'Esta comanda já foi encerrada.';
    }
    return null;
}

/** Comanda sem consumo não gera pagamento (CHECK valor_total > 0). */
function pagamentos_validar_total(int $totalCentavos): ?string
{
    if ($totalCentavos <= 0) {
        return 'A comanda não tem consumo para pagar.';
    }
    return null;
}

/**
 * Só paga comanda com todos os pedidos entregues (cancelados não contam): o cliente não paga
 * pelo que ainda está na cozinha ou esperando entrega. Recebe quantos pedidos ainda não foram entregues.
 */
function pagamentos_validar_pedidos_entregues(int $naoEntregues): ?string
{
    if ($naoEntregues > 0) {
        return $naoEntregues === 1
            ? 'Ainda há 1 pedido não entregue nesta comanda. O pagamento só é feito com todos os pedidos entregues.'
            : "Ainda há {$naoEntregues} pedidos não entregues nesta comanda. O pagamento só é feito com todos os pedidos entregues.";
    }
    return null;
}

/**
 * O total que o caixa confirmou precisa ser o total atual: se alguém anotou, editou ou cancelou
 * pedido depois que a tela carregou, o pagamento é recusado (409) e a tela se atualiza.
 */
function pagamentos_validar_conferencia(int $totalCentavos, int $conferidoCentavos): ?string
{
    if ($totalCentavos !== $conferidoCentavos) {
        return 'O total da comanda mudou desde que a conta foi aberta. Confira o novo valor e confirme de novo.';
    }
    return null;
}

/** Data do filtro (AAAA-MM-DD, data real) ou null. */
function pagamentos_validar_data(string $data): ?string
{
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $data, $p) !== 1 || !checkdate((int) $p[2], (int) $p[3], (int) $p[1])) {
        return 'Data inválida. Use o formato AAAA-MM-DD.';
    }
    return null;
}

/** Período máximo da consulta, em dias (um mês cheio para o fechamento mensal). */
const PAGAMENTOS_MAX_DIAS_PERIODO = 31;

/** Período de/até (AAAA-MM-DD, inclusive). Devolve a mensagem de erro (422) ou null. */
function pagamentos_validar_periodo(string $de, string $ate): ?string
{
    $problema = pagamentos_validar_data($de) ?? pagamentos_validar_data($ate);
    if ($problema !== null) {
        return $problema;
    }
    if ($de > $ate) {
        return 'A data inicial deve ser anterior ou igual à data final.';
    }
    $dias = (new DateTimeImmutable($de))->diff(new DateTimeImmutable($ate))->days + 1;
    if ($dias > PAGAMENTOS_MAX_DIAS_PERIODO) {
        return 'Consulte no máximo ' . PAGAMENTOS_MAX_DIAS_PERIODO . ' dias por vez.';
    }
    return null;
}

/** Filtro opcional de forma: '' = todas. */
function pagamentos_validar_filtro_forma(string $forma): ?string
{
    if ($forma === '') {
        return null;
    }
    return pagamentos_validar_forma($forma);
}
