<?php
// Módulo cozinha — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU06: o status do pedido só anda um passo para frente (RF06, especificação §3.1):
//   pendente -> em_preparo -> pronto -> entregue
// Cancelar (com motivo) é da HU07. Mudar o status não grava pedido_historico: o schema só
// registra edição e cancelamento (ver D4 em docs/arquitetura/decisoes-para-revisar.md).
// Prefixo das funções: cozinha_.

declare(strict_types=1);

/** Próximo passo de cada status; null = fim do fluxo. */
const COZINHA_PROXIMO_STATUS = [
    'pendente'   => 'em_preparo',
    'em_preparo' => 'pronto',
    'pronto'     => 'entregue',
    'entregue'   => null,
    'cancelado'  => null,
];

const COZINHA_ROTULOS = [
    'pendente'   => 'pendente',
    'em_preparo' => 'em preparo',
    'pronto'     => 'pronto',
    'entregue'   => 'entregue',
    'cancelado'  => 'cancelado',
];

/** Inteiro positivo vindo da URL ou do JSON; qualquer outra coisa vira null. */
function cozinha_para_id(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor > 0 ? $valor : null;
    }
    if (is_string($valor) && preg_match('/^\d{1,10}$/', trim($valor)) === 1) {
        $numero = (int) trim($valor);
        return $numero > 0 ? $numero : null;
    }
    return null;
}

function cozinha_proximo_status(string $atual): ?string
{
    return COZINHA_PROXIMO_STATUS[$atual] ?? null;
}

/** Confere se o valor pedido é um status conhecido. Devolve a mensagem de erro (422) ou null. */
function cozinha_validar_status_pedido(mixed $novo): ?string
{
    if (!is_string($novo) || !array_key_exists($novo, COZINHA_PROXIMO_STATUS)) {
        return 'Status inválido. Use em_preparo, pronto ou entregue.';
    }
    if ($novo === 'cancelado') {
        return 'Para cancelar um pedido use o cancelamento com motivo.';
    }
    if ($novo === 'pendente') {
        return 'O status do pedido não volta para pendente.';
    }
    return null;
}

/**
 * Confere a mudança contra o status atual (409 quando não pode).
 * Exigir o PRÓXIMO status (e não "avançar") evita que dois cliques, ou duas telas abertas,
 * pulem uma etapa: o segundo recebe 409 e a tela se atualiza.
 */
function cozinha_validar_mudanca(string $atual, string $novo): ?string
{
    $proximo = cozinha_proximo_status($atual);

    if ($proximo === null) {
        return 'O pedido já está ' . COZINHA_ROTULOS[$atual] . ' e não muda mais de status.';
    }
    if ($novo !== $proximo) {
        return 'O pedido está ' . COZINHA_ROTULOS[$atual] . '; o próximo passo é ' . COZINHA_ROTULOS[$proximo] . '.';
    }
    return null;
}
