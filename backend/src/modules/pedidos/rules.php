<?php
// Módulo pedidos — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU05: anotar pedido com itens, quantidade, observação por item e adicionais permitidos (RF05/CA05);
// o preço é copiado do cardápio na inclusão (RN03). Só em comanda aberta.
// A fazer: HU07 (editar/cancelar com motivo em pedido_historico; RN06 trava pronto/entregue/cancelado).
// Prefixo das funções: pedidos_.

declare(strict_types=1);

const PEDIDOS_MAX_LINHAS      = 50;
const PEDIDOS_MAX_QUANTIDADE  = 99;
const PEDIDOS_MAX_OBSERVACAO  = 255; // tamanho de pedido_itens.observacao

/** Inteiro positivo vindo do JSON (3 ou "3"), ou null. */
function pedidos_para_inteiro(mixed $valor): ?int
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
 * Confere o formato do corpo {"itens": [...]} e devolve a lista limpa:
 *   [['id_item' => 1, 'quantidade' => 2, 'observacao' => 'sem cebola' | null, 'adicionais' => [7]], ...]
 * ou a mensagem de erro (string). Não consulta o cardápio: isso é pedidos_validar_itens().
 */
function pedidos_normalizar_itens(mixed $bruto): array|string
{
    if (!is_array($bruto) || !array_is_list($bruto) || $bruto === []) {
        return 'Adicione pelo menos um item ao pedido.';
    }
    if (count($bruto) > PEDIDOS_MAX_LINHAS) {
        return 'Um pedido pode ter no máximo ' . PEDIDOS_MAX_LINHAS . ' itens.';
    }

    $itens = [];
    foreach ($bruto as $linha) {
        if (!is_array($linha)) {
            return 'Item do pedido em formato inválido.';
        }

        $idItem = pedidos_para_inteiro($linha['id_item'] ?? null);
        if ($idItem === null) {
            return 'Item do pedido sem identificação válida.';
        }

        $quantidade = pedidos_para_inteiro($linha['quantidade'] ?? null);
        if ($quantidade === null || $quantidade > PEDIDOS_MAX_QUANTIDADE) {
            return 'A quantidade de cada item deve ser de 1 a ' . PEDIDOS_MAX_QUANTIDADE . '.';
        }

        $observacao = $linha['observacao'] ?? null;
        if ($observacao !== null && !is_string($observacao)) {
            return 'A observação deve ser um texto.';
        }
        $observacao = $observacao === null ? '' : trim($observacao);
        if (mb_strlen($observacao) > PEDIDOS_MAX_OBSERVACAO) {
            return 'A observação deve ter no máximo ' . PEDIDOS_MAX_OBSERVACAO . ' caracteres.';
        }

        $brutoAdicionais = $linha['adicionais'] ?? [];
        if (!is_array($brutoAdicionais) || !array_is_list($brutoAdicionais)) {
            return 'Os adicionais devem ser uma lista.';
        }
        $adicionais = [];
        foreach ($brutoAdicionais as $valor) {
            $idAdicional = pedidos_para_inteiro($valor);
            if ($idAdicional === null) {
                return 'Adicional sem identificação válida.';
            }
            $adicionais[$idAdicional] = $idAdicional; // sem repetição
        }
        $adicionais = array_values($adicionais);
        sort($adicionais);

        $itens[] = [
            'id_item'    => $idItem,
            'quantidade' => $quantidade,
            'observacao' => $observacao === '' ? null : $observacao,
            'adicionais' => $adicionais,
        ];
    }
    return $itens;
}

/** Todos os ids do cardápio citados no pedido (itens e adicionais). */
function pedidos_ids_citados(array $itens): array
{
    $ids = [];
    foreach ($itens as $item) {
        $ids[$item['id_item']] = $item['id_item'];
        foreach ($item['adicionais'] as $idAdicional) {
            $ids[$idAdicional] = $idAdicional;
        }
    }
    return array_values($ids);
}

/**
 * Confere os itens contra o cardápio atual.
 * $cardapio:   [id => ['nome' => ..., 'tipo' => 'produto'|'adicional', 'ativo' => bool, 'categoria_ativa' => bool]]
 * $permitidos: [id_item => [id_adicional, ...]] (item_adicionais_permitidos)
 */
function pedidos_validar_itens(array $itens, array $cardapio, array $permitidos): ?string
{
    foreach ($itens as $item) {
        $produto = $cardapio[$item['id_item']] ?? null;
        if ($produto === null) {
            return 'Item não encontrado no cardápio.';
        }
        if (!$produto['ativo'] || !$produto['categoria_ativa']) {
            return "O item \"{$produto['nome']}\" não está mais disponível no cardápio.";
        }
        if ($produto['tipo'] !== 'produto') {
            return "\"{$produto['nome']}\" é um adicional: escolha-o dentro de um produto.";
        }

        foreach ($item['adicionais'] as $idAdicional) {
            $adicional = $cardapio[$idAdicional] ?? null;
            if ($adicional === null || $adicional['tipo'] !== 'adicional') {
                return 'Adicional não encontrado no cardápio.';
            }
            if (!$adicional['ativo']) {
                return "O adicional \"{$adicional['nome']}\" não está mais disponível.";
            }
            if (!in_array($idAdicional, $permitidos[$item['id_item']] ?? [], true)) {
                return "O adicional \"{$adicional['nome']}\" não pode ser escolhido para \"{$produto['nome']}\".";
            }
        }
    }
    return null;
}

/** Só comanda aberta recebe pedidos. */
function pedidos_validar_comanda_aberta(string $statusComanda): ?string
{
    if ($statusComanda !== 'aberta') {
        return 'Esta comanda já foi encerrada e não recebe novos pedidos.';
    }
    return null;
}
