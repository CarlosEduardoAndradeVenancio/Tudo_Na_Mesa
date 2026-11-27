<?php
// Testes das regras puras de cardapio (HU02) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/cardapio_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha — assim dá para usar em CI.

declare(strict_types=1);

require __DIR__ . '/../src/modules/cardapio/rules.php';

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


// --- Preço ------------------------------------------------------------------
verificar('preço: inteiro vira 2 casas', '45.00', static fn () => cardapio_normalizar_preco(45));
verificar('preço: float com 1 casa', '45.90', static fn () => cardapio_normalizar_preco(45.9));
verificar('preço: texto com vírgula', '39.90', static fn () => cardapio_normalizar_preco('39,90'));
verificar('preço: texto com ponto e espaços', '8.50', static fn () => cardapio_normalizar_preco(' 8.5 '));
verificar('preço: zero é aceito', '0.00', static fn () => cardapio_normalizar_preco('0'));
verificar('preço: zeros à esquerda', '7.00', static fn () => cardapio_normalizar_preco('007'));
verificar('preço: máximo do DECIMAL(10,2)', '99999999.99', static fn () => cardapio_normalizar_preco('99999999.99'));
verificar('preço: acima do máximo é recusado', null, static fn () => cardapio_normalizar_preco('100000000'));
verificar('preço: 3 casas é recusado', null, static fn () => cardapio_normalizar_preco('10.999'));
verificar('preço: float com 3 casas é recusado', null, static fn () => cardapio_normalizar_preco(10.999));
verificar('preço: negativo é recusado', null, static fn () => cardapio_normalizar_preco(-1));
verificar('preço: texto é recusado', null, static fn () => cardapio_normalizar_preco('dez'));
verificar('preço: vazio é recusado', null, static fn () => cardapio_normalizar_preco(''));
verificar('preço: ausente é recusado', null, static fn () => cardapio_normalizar_preco(null));
verificar('preço: booleano é recusado', null, static fn () => cardapio_normalizar_preco(true));

verificar('preço: validar ausente', 'Preencha nome, descrição, categoria e preço.', static fn () => cardapio_validar_preco(null));
verificar('preço: validar vazio', 'Preencha nome, descrição, categoria e preço.', static fn () => cardapio_validar_preco(' '));
verificar(
    'preço: validar mal escrito',
    'Preço inválido: use um valor de 0 a 99999999,99 com até 2 casas decimais.',
    static fn () => cardapio_validar_preco('10.999')
);
verificar('preço: validar correto', null, static fn () => cardapio_validar_preco('10,90'));

// --- Id ---------------------------------------------------------------------
verificar('id: inteiro', 3, static fn () => cardapio_para_id(3));
verificar('id: texto', 3, static fn () => cardapio_para_id('3'));
verificar('id: zero é recusado', null, static fn () => cardapio_para_id(0));
verificar('id: texto com letra é recusado', null, static fn () => cardapio_para_id('3a'));

// --- Item (CA02) ------------------------------------------------------------
$obrigatorios = 'Preencha nome, descrição, categoria e preço.';
verificar('item: completo é aceito', null, static fn () => cardapio_validar_item('Calabresa', 'Molho e calabresa', '48.00', 'produto'));
verificar('item: adicional é aceito', null, static fn () => cardapio_validar_item('Borda', 'Catupiry', '8.00', 'adicional'));
verificar('item: sem nome', $obrigatorios, static fn () => cardapio_validar_item('', 'x', '1.00', 'produto'));
verificar('item: sem descrição', $obrigatorios, static fn () => cardapio_validar_item('x', '', '1.00', 'produto'));
verificar('item: sem preço', $obrigatorios, static fn () => cardapio_validar_item('x', 'x', null, 'produto'));
verificar(
    'item: nome longo',
    'O nome deve ter no máximo 100 caracteres.',
    static fn () => cardapio_validar_item(str_repeat('a', 101), 'x', '1.00', 'produto')
);
verificar(
    'item: tipo inválido',
    'Tipo inválido: use "produto" ou "adicional".',
    static fn () => cardapio_validar_item('x', 'x', '1.00', 'bebida')
);

// --- Categoria --------------------------------------------------------------
verificar('categoria: nome aceito', null, static fn () => cardapio_validar_categoria('Esfirras'));
verificar('categoria: vazia', 'Informe o nome da categoria.', static fn () => cardapio_validar_categoria(''));
verificar(
    'categoria: nome longo',
    'O nome da categoria deve ter no máximo 50 caracteres.',
    static fn () => cardapio_validar_categoria(str_repeat('a', 51))
);

// --- Adicionais permitidos --------------------------------------------------
verificar('adicionais: produto com adicionais válidos', null,
    static fn () => cardapio_validar_adicionais('produto', [7, 8], [7 => 'adicional', 8 => 'adicional']));
verificar('adicionais: lista vazia sempre pode', null,
    static fn () => cardapio_validar_adicionais('adicional', [], []));
verificar('adicionais: item adicional não aceita adicionais', 'Só produtos aceitam adicionais.',
    static fn () => cardapio_validar_adicionais('adicional', [7], [7 => 'adicional']));
verificar('adicionais: vincular um produto é recusado', 'Só itens do tipo adicional podem ser vinculados.',
    static fn () => cardapio_validar_adicionais('produto', [2], [2 => 'produto']));
verificar('adicionais: id inexistente é recusado', 'Adicional não encontrado no cardápio.',
    static fn () => cardapio_validar_adicionais('produto', [999], []));

// --- Troca de tipo ----------------------------------------------------------
verificar('tipo: mesmo tipo com vínculos pode', null, static fn () => cardapio_validar_troca_tipo('produto', 'produto', 3));
verificar('tipo: trocar sem vínculos pode', null, static fn () => cardapio_validar_troca_tipo('produto', 'adicional', 0));
verificar(
    'tipo: trocar com vínculos não pode',
    'O item tem adicionais vinculados. Remova os vínculos antes de mudar o tipo.',
    static fn () => cardapio_validar_troca_tipo('produto', 'adicional', 2)
);

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
