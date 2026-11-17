<?php
// Testes das regras puras de pedidos (HU05) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/pedidos_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha — assim dá para usar em CI.

declare(strict_types=1);

require __DIR__ . '/../src/modules/pedidos/rules.php';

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


// --- Formato do pedido ------------------------------------------------------
$vazio = 'Adicione pelo menos um item ao pedido.';
verificar('formato: ausente', $vazio, static fn () => pedidos_normalizar_itens(null));
verificar('formato: lista vazia', $vazio, static fn () => pedidos_normalizar_itens([]));
verificar('formato: objeto em vez de lista', $vazio, static fn () => pedidos_normalizar_itens(['id_item' => 1]));
verificar(
    'formato: item completo é limpo',
    [['id_item' => 1, 'quantidade' => 2, 'observacao' => 'sem cebola', 'adicionais' => [7, 8], 'sabores' => []]],
    static fn () => pedidos_normalizar_itens([
        ['id_item' => '1', 'quantidade' => 2, 'observacao' => '  sem cebola ', 'adicionais' => [8, 7, '7']],
    ])
);
verificar(
    'formato: observação vazia vira null e adicionais opcionais',
    [['id_item' => 4, 'quantidade' => 1, 'observacao' => null, 'adicionais' => [], 'sabores' => []]],
    static fn () => pedidos_normalizar_itens([['id_item' => 4, 'quantidade' => '1', 'observacao' => '   ']])
);
verificar('formato: quantidade zero', 'A quantidade de cada item deve ser de 1 a 99.',
    static fn () => pedidos_normalizar_itens([['id_item' => 1, 'quantidade' => 0]]));
verificar('formato: quantidade 100', 'A quantidade de cada item deve ser de 1 a 99.',
    static fn () => pedidos_normalizar_itens([['id_item' => 1, 'quantidade' => 100]]));
verificar('formato: quantidade decimal', 'A quantidade de cada item deve ser de 1 a 99.',
    static fn () => pedidos_normalizar_itens([['id_item' => 1, 'quantidade' => 1.5]]));
verificar('formato: sem id_item', 'Item do pedido sem identificação válida.',
    static fn () => pedidos_normalizar_itens([['quantidade' => 1]]));
verificar('formato: observação longa', 'A observação deve ter no máximo 255 caracteres.',
    static fn () => pedidos_normalizar_itens([['id_item' => 1, 'quantidade' => 1, 'observacao' => str_repeat('a', 256)]]));
verificar('formato: observação não texto', 'A observação deve ser um texto.',
    static fn () => pedidos_normalizar_itens([['id_item' => 1, 'quantidade' => 1, 'observacao' => ['x']]]));
verificar('formato: adicionais não lista', 'Os adicionais devem ser uma lista.',
    static fn () => pedidos_normalizar_itens([['id_item' => 1, 'quantidade' => 1, 'adicionais' => 7]]));
verificar('formato: adicional inválido', 'Adicional sem identificação válida.',
    static fn () => pedidos_normalizar_itens([['id_item' => 1, 'quantidade' => 1, 'adicionais' => ['x']]]));
verificar('formato: 51 linhas', 'Um pedido pode ter no máximo 50 itens.',
    static fn () => pedidos_normalizar_itens(array_fill(0, 51, ['id_item' => 1, 'quantidade' => 1])));
verificar('ids citados: itens e adicionais sem repetir', [1, 7, 4],
    static fn () => pedidos_ids_citados([
        ['id_item' => 1, 'quantidade' => 1, 'observacao' => null, 'adicionais' => [7]],
        ['id_item' => 4, 'quantidade' => 1, 'observacao' => null, 'adicionais' => []],
        ['id_item' => 1, 'quantidade' => 1, 'observacao' => null, 'adicionais' => [7]],
    ]));

// --- Item fracionado (½) -----------------------------------------------
verificar(
    'fração: sabores definem o id_item e mantêm a ordem (com repetição)',
    [['id_item' => 2, 'quantidade' => 1, 'observacao' => null, 'adicionais' => [], 'sabores' => [2, 2]]],
    static fn () => pedidos_normalizar_itens([['sabores' => ['2', 2], 'quantidade' => 1]])
);
$saboresInvalidos = 'Escolha 2 sabores (½).';
verificar('fração: 1 sabor', $saboresInvalidos,
    static fn () => pedidos_normalizar_itens([['sabores' => [1], 'quantidade' => 1]]));
verificar('fração: 3 sabores', $saboresInvalidos,
    static fn () => pedidos_normalizar_itens([['sabores' => [1, 2, 3], 'quantidade' => 1]]));
verificar('fração: 4 sabores (¼ não existe mais)', $saboresInvalidos,
    static fn () => pedidos_normalizar_itens([['sabores' => [1, 2, 3, 3], 'quantidade' => 1]]));
verificar('fração: sabores não lista', $saboresInvalidos,
    static fn () => pedidos_normalizar_itens([['sabores' => 1, 'quantidade' => 1]]));
verificar('fração: sabor inválido', 'Sabor sem identificação válida.',
    static fn () => pedidos_normalizar_itens([['sabores' => [1, 'x'], 'quantidade' => 1]]));
verificar('fração: ids citados incluem os sabores', [1, 2, 7],
    static fn () => pedidos_ids_citados([['id_item' => 1, 'quantidade' => 1, 'observacao' => null, 'adicionais' => [7], 'sabores' => [1, 2]]]));
verificar('fração: produtos citados são os sabores', [1, 2, 4],
    static fn () => pedidos_produtos_citados([
        ['id_item' => 1, 'quantidade' => 1, 'observacao' => null, 'adicionais' => [], 'sabores' => [1, 2]],
        ['id_item' => 4, 'quantidade' => 1, 'observacao' => null, 'adicionais' => [], 'sabores' => []],
    ]));

// --- Preço fracionado: soma de preço ÷ nº de sabores -------------------------
verificar('preço ½: (48 + 45) / 2', '46.50', static fn () => pedidos_preco_fracionado(['48.00', '45.00']));
verificar('preço ½: centavo ímpar arredonda para cima', '6.25', static fn () => pedidos_preco_fracionado(['6.50', '6.00']));
verificar('preço ½: 6,50 + 6,51 = 6,51 (6,505 arredonda para cima)', '6.51',
    static fn () => pedidos_preco_fracionado(['6.50', '6.51']));
verificar('preço: aceita "45" sem centavos', '45.50', static fn () => pedidos_preco_fracionado(['45', '46']));

// --- Contra o cardápio ------------------------------------------------------
$cardapio = [
    1 => ['nome' => 'Mussarela', 'tipo' => 'produto', 'ativo' => true, 'categoria_ativa' => true],
    4 => ['nome' => 'Refrigerante', 'tipo' => 'produto', 'ativo' => true, 'categoria_ativa' => true],
    6 => ['nome' => 'Batata', 'tipo' => 'produto', 'ativo' => false, 'categoria_ativa' => true],
    5 => ['nome' => 'Suco', 'tipo' => 'produto', 'ativo' => true, 'categoria_ativa' => false],
    7 => ['nome' => 'Borda', 'tipo' => 'adicional', 'ativo' => true, 'categoria_ativa' => true],
    9 => ['nome' => 'Bacon', 'tipo' => 'adicional', 'ativo' => false, 'categoria_ativa' => true],
];
$permitidos = [1 => [7, 9]];
$linha = static fn (int $id, array $adicionais = []) => ['id_item' => $id, 'quantidade' => 1, 'observacao' => null, 'adicionais' => $adicionais];

verificar('cardápio: produto com adicional permitido', null,
    static fn () => pedidos_validar_itens([$linha(1, [7]), $linha(4)], $cardapio, $permitidos));
verificar('cardápio: item inexistente', 'Item não encontrado no cardápio.',
    static fn () => pedidos_validar_itens([$linha(99)], $cardapio, $permitidos));
verificar('cardápio: item inativo', 'O item "Batata" não está mais disponível no cardápio.',
    static fn () => pedidos_validar_itens([$linha(6)], $cardapio, $permitidos));
verificar('cardápio: categoria inativa', 'O item "Suco" não está mais disponível no cardápio.',
    static fn () => pedidos_validar_itens([$linha(5)], $cardapio, $permitidos));
verificar('cardápio: adicional pedido sozinho', '"Borda" é um adicional: escolha-o dentro de um produto.',
    static fn () => pedidos_validar_itens([$linha(7)], $cardapio, $permitidos));
verificar('cardápio: adicional não permitido para o item', 'O adicional "Borda" não pode ser escolhido para "Refrigerante".',
    static fn () => pedidos_validar_itens([$linha(4, [7])], $cardapio, $permitidos));
verificar('cardápio: adicional inativo', 'O adicional "Bacon" não está mais disponível.',
    static fn () => pedidos_validar_itens([$linha(1, [9])], $cardapio, $permitidos));
verificar('cardápio: produto usado como adicional', 'Adicional não encontrado no cardápio.',
    static fn () => pedidos_validar_itens([$linha(1, [4])], $cardapio, $permitidos));

// Pizzas (categoria 1) aceitam fração; bebidas (2) não.
$cardapioFracao = [
    1 => ['nome' => 'Mussarela', 'tipo' => 'produto', 'ativo' => true, 'categoria_ativa' => true, 'id_categoria' => 1, 'aceita_fracao' => true],
    2 => ['nome' => 'Calabresa', 'tipo' => 'produto', 'ativo' => true, 'categoria_ativa' => true, 'id_categoria' => 1, 'aceita_fracao' => true],
    3 => ['nome' => 'Portuguesa', 'tipo' => 'produto', 'ativo' => false, 'categoria_ativa' => true, 'id_categoria' => 1, 'aceita_fracao' => true],
    4 => ['nome' => 'Refrigerante', 'tipo' => 'produto', 'ativo' => true, 'categoria_ativa' => true, 'id_categoria' => 2, 'aceita_fracao' => false],
    7 => ['nome' => 'Borda', 'tipo' => 'adicional', 'ativo' => true, 'categoria_ativa' => true, 'id_categoria' => 3, 'aceita_fracao' => false],
    8 => ['nome' => 'Cheddar', 'tipo' => 'adicional', 'ativo' => true, 'categoria_ativa' => true, 'id_categoria' => 3, 'aceita_fracao' => false],
];
$permitidosFracao = [1 => [7, 8], 2 => [7]];
$fracao = static fn (array $sabores, array $adicionais = []) =>
    ['id_item' => $sabores[0], 'quantidade' => 1, 'observacao' => null, 'adicionais' => $adicionais, 'sabores' => $sabores];

verificar('fração: ½ de duas pizzas com adicional permitido nas duas', null,
    static fn () => pedidos_validar_itens([$fracao([1, 2], [7])], $cardapioFracao, $permitidosFracao));
verificar('fração: ½ com sabor repetido', null,
    static fn () => pedidos_validar_itens([$fracao([1, 1])], $cardapioFracao, $permitidosFracao));
verificar('fração: categoria que não aceita', '"Refrigerante" não pode ser pedido em ½.',
    static fn () => pedidos_validar_itens([$fracao([4, 4])], $cardapioFracao, $permitidosFracao));
verificar('fração: sabores de categorias diferentes', '"Refrigerante" não pode ser pedido em ½.',
    static fn () => pedidos_validar_itens([$fracao([1, 4])], $cardapioFracao, $permitidosFracao));
verificar('fração: sabor inativo', 'O item "Portuguesa" não está mais disponível no cardápio.',
    static fn () => pedidos_validar_itens([$fracao([1, 3])], $cardapioFracao, $permitidosFracao));
verificar('fração: adicional que um dos sabores não aceita',
    'O adicional "Cheddar" não pode ser escolhido para todos os sabores (Calabresa não aceita).',
    static fn () => pedidos_validar_itens([$fracao([1, 2], [8])], $cardapioFracao, $permitidosFracao));

// --- Comanda ----------------------------------------------------------------
verificar('comanda: aberta recebe pedido', null, static fn () => pedidos_validar_comanda_aberta('aberta'));
verificar('comanda: cancelada não recebe', 'Esta comanda foi cancelada e não recebe novos pedidos.', static fn () => pedidos_validar_comanda_aberta('cancelada'));
verificar('comanda: encerrada não recebe', 'Esta comanda já foi encerrada e não recebe novos pedidos.',
    static fn () => pedidos_validar_comanda_aberta('encerrada'));

// --- HU07: motivo ----------------------------------------------------------
verificar('motivo: texto é aceito', null, static fn () => pedidos_validar_motivo('cliente desistiu'));
verificar('motivo: vazio é recusado (CA05)', 'Informe o motivo da alteração.', static fn () => pedidos_validar_motivo(''));
verificar(
    'motivo: acima de 255 é recusado',
    'O motivo deve ter no máximo 255 caracteres.',
    static fn () => pedidos_validar_motivo(str_repeat('a', 256))
);

// --- HU07: RN06 -------------------------------------------------------------
verificar('RN06: pendente pode alterar', null, static fn () => pedidos_validar_alteravel('pendente'));
verificar('RN06: em preparo pode alterar', null, static fn () => pedidos_validar_alteravel('em_preparo'));
verificar(
    'RN06: pronto não pode',
    'O pedido já está pronto e não pode mais ser alterado (RN06).',
    static fn () => pedidos_validar_alteravel('pronto')
);
verificar(
    'RN06: entregue não pode',
    'O pedido já está entregue e não pode mais ser alterado (RN06).',
    static fn () => pedidos_validar_alteravel('entregue')
);
verificar('RN06: cancelado não pode', 'Este pedido já foi cancelado.', static fn () => pedidos_validar_alteravel('cancelado'));
verificar('comanda aberta: pode alterar', null, static fn () => pedidos_validar_comanda_alteravel('aberta'));
verificar('comanda cancelada: não altera', 'Esta comanda foi cancelada; os pedidos dela não podem mais ser alterados.', static fn () => pedidos_validar_comanda_alteravel('cancelada'));
verificar(
    'comanda encerrada: não pode alterar',
    'Esta comanda já foi encerrada; os pedidos dela não podem mais ser alterados.',
    static fn () => pedidos_validar_comanda_alteravel('encerrada')
);

// --- HU07: formato das alterações ---------------------------------------------
verificar(
    'alterações: quantidade e cancelamento',
    [
        ['id_pedido_item' => 5, 'quantidade' => 1, 'cancelar' => false],
        ['id_pedido_item' => 6, 'quantidade' => null, 'cancelar' => true],
    ],
    static fn () => pedidos_normalizar_alteracoes([['id_pedido_item' => 5, 'quantidade' => 1], ['id_pedido_item' => '6', 'cancelado' => true]])
);
verificar('alterações: lista vazia', 'Informe o que deve ser alterado no pedido.', static fn () => pedidos_normalizar_alteracoes([]));
verificar('alterações: ausente', 'Informe o que deve ser alterado no pedido.', static fn () => pedidos_normalizar_alteracoes(null));
verificar(
    'alterações: quantidade zero',
    'A quantidade de cada item deve ser de 1 a 99.',
    static fn () => pedidos_normalizar_alteracoes([['id_pedido_item' => 5, 'quantidade' => 0]])
);
verificar(
    'alterações: cancelado "true" em texto não cancela e exige quantidade',
    'A quantidade de cada item deve ser de 1 a 99.',
    static fn () => pedidos_normalizar_alteracoes([['id_pedido_item' => 5, 'cancelado' => 'true']])
);
verificar(
    'alterações: item repetido',
    'O mesmo item aparece duas vezes nas alterações.',
    static fn () => pedidos_normalizar_alteracoes([['id_pedido_item' => 5, 'quantidade' => 1], ['id_pedido_item' => 5, 'cancelado' => true]])
);
verificar(
    'alterações: sem id',
    'Item do pedido sem identificação válida.',
    static fn () => pedidos_normalizar_alteracoes([['quantidade' => 1]])
);

// --- HU07: conferência contra as linhas do pedido ----------------------------
$linhas = [
    5 => ['nome' => 'Mussarela', 'quantidade' => 2, 'cancelado' => false],
    6 => ['nome' => 'Refrigerante 2 L', 'quantidade' => 1, 'cancelado' => false],
    7 => ['nome' => 'Batata frita', 'quantidade' => 1, 'cancelado' => true],
];
verificar(
    'conferir: monta o texto do histórico',
    'Mussarela: quantidade 2 → 1; Refrigerante 2 L: item cancelado',
    static fn () => pedidos_conferir_alteracoes([
        ['id_pedido_item' => 5, 'quantidade' => 1, 'cancelar' => false],
        ['id_pedido_item' => 6, 'quantidade' => null, 'cancelar' => true],
    ], $linhas)['detalhes']
);
verificar(
    'conferir: quantidade igual não conta como mudança',
    1,
    static fn () => count(pedidos_conferir_alteracoes([
        ['id_pedido_item' => 5, 'quantidade' => 2, 'cancelar' => false],
        ['id_pedido_item' => 6, 'quantidade' => 3, 'cancelar' => false],
    ], $linhas)['mudancas'])
);
verificar(
    'conferir: nada mudou',
    'Nada foi alterado no pedido.',
    static fn () => pedidos_conferir_alteracoes([['id_pedido_item' => 5, 'quantidade' => 2, 'cancelar' => false]], $linhas)
);
verificar(
    'conferir: item de outro pedido',
    'Item não pertence a este pedido.',
    static fn () => pedidos_conferir_alteracoes([['id_pedido_item' => 99, 'quantidade' => 1, 'cancelar' => false]], $linhas)
);
verificar(
    'conferir: item já cancelado',
    'O item "Batata frita" já foi cancelado.',
    static fn () => pedidos_conferir_alteracoes([['id_pedido_item' => 7, 'quantidade' => 2, 'cancelar' => false]], $linhas)
);
verificar(
    'conferir: cancelar todos os itens pede cancelar o pedido',
    'Todos os itens seriam cancelados. Para isso, cancele o pedido inteiro.',
    static fn () => pedidos_conferir_alteracoes([
        ['id_pedido_item' => 5, 'quantidade' => null, 'cancelar' => true],
        ['id_pedido_item' => 6, 'quantidade' => null, 'cancelar' => true],
    ], $linhas)
);

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
