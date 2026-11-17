<?php
// Módulo pedidos — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU05: anotar pedido com itens, quantidade, observação por item e adicionais permitidos (RF05/CA05);
// o preço é copiado do cardápio na inclusão (RN03). Só em comanda aberta.
// Pizza/esfirra meio a meio: uma linha com 2 sabores (½) da mesma categoria; o preço da linha é a
// soma de preço ÷ nº de sabores de cada um (pedidos_preco_fracionado).
// HU07: alterar quantidades, cancelar itens ou o pedido inteiro, sempre com motivo (CA05);
// RN06: pedido pronto, entregue ou cancelado não muda mais.
// Prefixo das funções: pedidos_.

declare(strict_types=1);

const PEDIDOS_MAX_LINHAS      = 50;
const PEDIDOS_MAX_QUANTIDADE  = 99;
const PEDIDOS_MAX_OBSERVACAO  = 255; // tamanho de pedido_itens.observacao
const PEDIDOS_MAX_MOTIVO      = 255; // tamanho de pedido_historico.motivo

/** Quantos sabores um item fracionado pode ter: só 2 (½). */
const PEDIDOS_QTDS_SABORES = [2];

/** Status em que o pedido ainda pode ser alterado ou cancelado (RN06). */
const PEDIDOS_STATUS_ALTERAVEIS = ['pendente', 'em_preparo'];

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
 *   [['id_item' => 1, 'quantidade' => 2, 'observacao' => 'sem cebola' | null, 'adicionais' => [7],
 *     'sabores' => []], ...]
 * ou a mensagem de erro (string). Não consulta o cardápio: isso é pedidos_validar_itens().
 * Item fracionado manda "sabores": [1, 2] (½) no lugar de "id_item"; sabor pode
 * repetir, a ordem é mantida e o id_item da linha passa a ser o 1º sabor.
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

        $sabores = [];
        if (array_key_exists('sabores', $linha) && $linha['sabores'] !== null) {
            $sabores = pedidos_normalizar_sabores($linha['sabores']);
            if (is_string($sabores)) {
                return $sabores;
            }
            $idItem = $sabores[0];
        } else {
            $idItem = pedidos_para_inteiro($linha['id_item'] ?? null);
            if ($idItem === null) {
                return 'Item do pedido sem identificação válida.';
            }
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
            'sabores'    => $sabores,
        ];
    }
    return $itens;
}

/** Lista de 2 ids de sabores (pode repetir), ou a mensagem de erro. */
function pedidos_normalizar_sabores(mixed $bruto): array|string
{
    if (!is_array($bruto) || !array_is_list($bruto) || !in_array(count($bruto), PEDIDOS_QTDS_SABORES, true)) {
        return 'Escolha 2 sabores (½).';
    }
    $sabores = [];
    foreach ($bruto as $valor) {
        $id = pedidos_para_inteiro($valor);
        if ($id === null) {
            return 'Sabor sem identificação válida.';
        }
        $sabores[] = $id;
    }
    return $sabores;
}

/**
 * Preço de uma unidade fracionada: soma de (preço ÷ nº de sabores) de cada sabor, arredondada no
 * centavo (metade para cima). Recebe e devolve texto DECIMAL ("48.00"), sem float no cálculo.
 *   ['48.00', '45.00'] -> '46.50'      ['45.00', '45.00', '48.00', '52.00'] -> '47.50'
 */
function pedidos_preco_fracionado(array $precos): string
{
    $centavos = 0;
    foreach ($precos as $preco) {
        [$inteiro, $fracao] = array_pad(explode('.', (string) $preco, 2), 2, '0');
        $centavos += (int) $inteiro * 100 + (int) str_pad(substr($fracao, 0, 2), 2, '0');
    }
    $quantos = count($precos);
    $resultado = intdiv(2 * $centavos + $quantos, 2 * $quantos); // arredonda metade para cima
    return sprintf('%d.%02d', intdiv($resultado, 100), $resultado % 100);
}

/** Todos os ids do cardápio citados no pedido (itens e adicionais). */
function pedidos_ids_citados(array $itens): array
{
    $ids = [];
    foreach ($itens as $item) {
        $ids[$item['id_item']] = $item['id_item'];
        foreach ($item['sabores'] ?? [] as $idSabor) {
            $ids[$idSabor] = $idSabor;
        }
        foreach ($item['adicionais'] as $idAdicional) {
            $ids[$idAdicional] = $idAdicional;
        }
    }
    return array_values($ids);
}

/** Ids dos produtos de uma linha: os sabores (item fracionado) ou só o id_item. */
function pedidos_produtos_da_linha(array $item): array
{
    return ($item['sabores'] ?? []) !== [] ? $item['sabores'] : [$item['id_item']];
}

/** Todos os ids de produto citados (para buscar os adicionais permitidos de cada um). */
function pedidos_produtos_citados(array $itens): array
{
    $ids = [];
    foreach ($itens as $item) {
        foreach (pedidos_produtos_da_linha($item) as $id) {
            $ids[$id] = $id;
        }
    }
    return array_values($ids);
}

/**
 * Confere os itens contra o cardápio atual.
 * $cardapio:   [id => ['nome' => ..., 'tipo' => 'produto'|'adicional', 'ativo' => bool, 'categoria_ativa' => bool,
 *                      'id_categoria' => int, 'aceita_fracao' => bool]]
 * $permitidos: [id_item => [id_adicional, ...]] (item_adicionais_permitidos)
 * Item fracionado: todos os sabores da mesma categoria, que precisa aceitar fração, e cada adicional
 * precisa ser permitido para todos os sabores.
 */
function pedidos_validar_itens(array $itens, array $cardapio, array $permitidos): ?string
{
    foreach ($itens as $item) {
        $idsProdutos = pedidos_produtos_da_linha($item);
        $fracionado = count($idsProdutos) > 1;

        foreach ($idsProdutos as $idProduto) {
            $produto = $cardapio[$idProduto] ?? null;
            if ($produto === null) {
                return 'Item não encontrado no cardápio.';
            }
            if (!$produto['ativo'] || !$produto['categoria_ativa']) {
                return "O item \"{$produto['nome']}\" não está mais disponível no cardápio.";
            }
            if ($produto['tipo'] !== 'produto') {
                return "\"{$produto['nome']}\" é um adicional: escolha-o dentro de um produto.";
            }
            if ($fracionado) {
                if (!($produto['aceita_fracao'] ?? false)) {
                    return "\"{$produto['nome']}\" não pode ser pedido em ½.";
                }
                if ($produto['id_categoria'] !== $cardapio[$idsProdutos[0]]['id_categoria']) {
                    return 'Os sabores de um item em ½ devem ser da mesma categoria.';
                }
            }
        }

        $produto = $cardapio[$idsProdutos[0]];

        foreach ($item['adicionais'] as $idAdicional) {
            $adicional = $cardapio[$idAdicional] ?? null;
            if ($adicional === null || $adicional['tipo'] !== 'adicional') {
                return 'Adicional não encontrado no cardápio.';
            }
            if (!$adicional['ativo']) {
                return "O adicional \"{$adicional['nome']}\" não está mais disponível.";
            }
            foreach ($idsProdutos as $idProduto) {
                if (!in_array($idAdicional, $permitidos[$idProduto] ?? [], true)) {
                    $para = $fracionado
                        ? "todos os sabores ({$cardapio[$idProduto]['nome']} não aceita)"
                        : "\"{$produto['nome']}\"";
                    return "O adicional \"{$adicional['nome']}\" não pode ser escolhido para {$para}.";
                }
            }
        }
    }
    return null;
}

/** Só comanda aberta recebe pedidos. */
function pedidos_validar_comanda_aberta(string $statusComanda): ?string
{
    if ($statusComanda === 'cancelada') {
        return 'Esta comanda foi cancelada e não recebe novos pedidos.';
    }
    if ($statusComanda !== 'aberta') {
        return 'Esta comanda já foi encerrada e não recebe novos pedidos.';
    }
    return null;
}

// --- HU07: edição e cancelamento -------------------------------------------

/** Motivo obrigatório (CA05): texto de 1 a 255 caracteres depois do trim. */
function pedidos_validar_motivo(string $motivo): ?string
{
    if ($motivo === '') {
        return 'Informe o motivo da alteração.';
    }
    if (mb_strlen($motivo) > PEDIDOS_MAX_MOTIVO) {
        return 'O motivo deve ter no máximo ' . PEDIDOS_MAX_MOTIVO . ' caracteres.';
    }
    return null;
}

/** RN06: só pedido pendente ou em preparo pode ser alterado ou cancelado. */
function pedidos_validar_alteravel(string $statusPedido): ?string
{
    if (in_array($statusPedido, PEDIDOS_STATUS_ALTERAVEIS, true)) {
        return null;
    }
    if ($statusPedido === 'cancelado') {
        return 'Este pedido já foi cancelado.';
    }
    $rotulo = $statusPedido === 'pronto' ? 'pronto' : 'entregue';
    return "O pedido já está {$rotulo} e não pode mais ser alterado (RN06).";
}

/** Pedido de comanda encerrada ou cancelada não muda. */
function pedidos_validar_comanda_alteravel(string $statusComanda): ?string
{
    if ($statusComanda === 'cancelada') {
        return 'Esta comanda foi cancelada; os pedidos dela não podem mais ser alterados.';
    }
    if ($statusComanda !== 'aberta') {
        return 'Esta comanda já foi encerrada; os pedidos dela não podem mais ser alterados.';
    }
    return null;
}

/**
 * Confere o formato de {"itens": [{"id_pedido_item": 5, "quantidade": 1}, {"id_pedido_item": 6, "cancelado": true}]}
 * e devolve [['id_pedido_item' => 5, 'quantidade' => 1|null, 'cancelar' => bool], ...] ou a mensagem de erro.
 */
function pedidos_normalizar_alteracoes(mixed $bruto): array|string
{
    if (!is_array($bruto) || !array_is_list($bruto) || $bruto === []) {
        return 'Informe o que deve ser alterado no pedido.';
    }
    if (count($bruto) > PEDIDOS_MAX_LINHAS) {
        return 'Alterações demais em um só pedido.';
    }

    $alteracoes = [];
    foreach ($bruto as $linha) {
        if (!is_array($linha)) {
            return 'Alteração em formato inválido.';
        }

        $id = pedidos_para_inteiro($linha['id_pedido_item'] ?? null);
        if ($id === null) {
            return 'Item do pedido sem identificação válida.';
        }
        if (isset($alteracoes[$id])) {
            return 'O mesmo item aparece duas vezes nas alterações.';
        }

        $cancelar = ($linha['cancelado'] ?? false) === true;
        $quantidade = null;
        if (!$cancelar) {
            $quantidade = pedidos_para_inteiro($linha['quantidade'] ?? null);
            if ($quantidade === null || $quantidade > PEDIDOS_MAX_QUANTIDADE) {
                return 'A quantidade de cada item deve ser de 1 a ' . PEDIDOS_MAX_QUANTIDADE . '.';
            }
        }

        $alteracoes[$id] = ['id_pedido_item' => $id, 'quantidade' => $quantidade, 'cancelar' => $cancelar];
    }
    return array_values($alteracoes);
}

/**
 * Confere as alterações contra as linhas atuais do pedido e monta o texto do histórico.
 * $linhas: [id_pedido_item => ['nome' => ..., 'quantidade' => int, 'cancelado' => bool]]
 * Devolve ['mudancas' => [...só o que muda de fato...], 'detalhes' => 'Mussarela: quantidade 2 → 1; ...']
 * ou a mensagem de erro.
 */
function pedidos_conferir_alteracoes(array $alteracoes, array $linhas): array|string
{
    $mudancas = [];
    $detalhes = [];
    $ativasDepois = 0;

    foreach ($linhas as $linha) {
        if (!$linha['cancelado']) {
            $ativasDepois++;
        }
    }

    foreach ($alteracoes as $alteracao) {
        $linha = $linhas[$alteracao['id_pedido_item']] ?? null;
        if ($linha === null) {
            return 'Item não pertence a este pedido.';
        }
        if ($linha['cancelado']) {
            return "O item \"{$linha['nome']}\" já foi cancelado.";
        }

        if ($alteracao['cancelar']) {
            $mudancas[] = $alteracao;
            $detalhes[] = "{$linha['nome']}: item cancelado";
            $ativasDepois--;
        } elseif ($alteracao['quantidade'] !== $linha['quantidade']) {
            $mudancas[] = $alteracao;
            $detalhes[] = "{$linha['nome']}: quantidade {$linha['quantidade']} → {$alteracao['quantidade']}";
        }
    }

    if ($mudancas === []) {
        return 'Nada foi alterado no pedido.';
    }
    if ($ativasDepois === 0) {
        return 'Todos os itens seriam cancelados. Para isso, cancele o pedido inteiro.';
    }

    return ['mudancas' => $mudancas, 'detalhes' => implode('; ', $detalhes)];
}

