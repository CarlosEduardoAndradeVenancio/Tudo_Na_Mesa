<?php
// Módulo cardapio — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU02: campos obrigatórios (CA02: nome, descrição, categoria e preço); inativar em vez de apagar (UC07 FA01);
// o preço novo só vale para pedidos futuros (RN03, pedido_itens copia o preço);
// em item_adicionais_permitidos, id_item deve ser 'produto' e id_adicional, 'adicional'.
// Prefixo das funções: cardapio_.

declare(strict_types=1);

const CARDAPIO_TIPOS        = ['produto', 'adicional'];
const CARDAPIO_PRECO_MAXIMO = '99999999.99'; // limite do DECIMAL(10,2)

/** Converte o id vindo do JSON em inteiro positivo, ou null. Aceita 3 e "3". */
function cardapio_para_id(mixed $valor): ?int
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
 * Normaliza o preço para o formato do DECIMAL ("45.90"), ou null se for inválido.
 * Aceita 45, 45.9, "45.9" e "45,90". Recusa negativo, mais de 2 casas e texto.
 * Devolve string de propósito: dinheiro não passa por float até o banco.
 */
function cardapio_normalizar_preco(mixed $valor): ?string
{
    if (is_int($valor)) {
        $texto = (string) $valor;
    } elseif (is_float($valor)) {
        // 45.9 vira "45.9"; 45.999 tem 3 casas e é recusado pela regex abaixo.
        $texto = rtrim(rtrim(sprintf('%.10F', $valor), '0'), '.');
    } elseif (is_string($valor)) {
        $texto = str_replace(',', '.', trim($valor));
    } else {
        return null;
    }

    if (!preg_match('/^([0-9]{1,8})(?:\.([0-9]{1,2}))?$/', $texto, $m)) {
        return null;
    }

    $inteiro = ltrim($m[1], '0');
    return ($inteiro === '' ? '0' : $inteiro) . '.' . str_pad($m[2] ?? '', 2, '0');
}

/** Diferencia preço ausente (CA02) de preço mal escrito. Recebe o valor como veio do JSON. */
function cardapio_validar_preco(mixed $bruto): ?string
{
    if ($bruto === null || (is_string($bruto) && trim($bruto) === '')) {
        return 'Preencha nome, descrição, categoria e preço.';
    }
    if (cardapio_normalizar_preco($bruto) === null) {
        return 'Preço inválido: use um valor de 0 a 99999999,99 com até 2 casas decimais.';
    }
    return null;
}

/** Devolve a mensagem de erro, ou null se os campos do item são aceitáveis (CA02). */
function cardapio_validar_item(string $nome, string $descricao, ?string $preco, string $tipo): ?string
{
    if ($nome === '' || $descricao === '' || $preco === null) {
        return 'Preencha nome, descrição, categoria e preço.';
    }
    if (mb_strlen($nome) > 100) {
        return 'O nome deve ter no máximo 100 caracteres.';
    }
    if (mb_strlen($descricao) > 1000) {
        return 'A descrição deve ter no máximo 1000 caracteres.';
    }
    if (!in_array($tipo, CARDAPIO_TIPOS, true)) {
        return 'Tipo inválido: use "produto" ou "adicional".';
    }
    return null;
}

/** Devolve a mensagem de erro, ou null se o nome da categoria é aceitável. */
function cardapio_validar_categoria(string $nome): ?string
{
    if ($nome === '') {
        return 'Informe o nome da categoria.';
    }
    if (mb_strlen($nome) > 50) {
        return 'O nome da categoria deve ter no máximo 50 caracteres.';
    }
    return null;
}

/**
 * Confere os adicionais que um item vai aceitar.
 * $tiposEncontrados: [id_item => tipo] dos ids que existem no cardápio.
 */
function cardapio_validar_adicionais(string $tipoItem, array $idsAdicionais, array $tiposEncontrados): ?string
{
    if ($idsAdicionais === []) {
        return null; // tirar todos os adicionais é permitido
    }
    if ($tipoItem !== 'produto') {
        return 'Só produtos aceitam adicionais.';
    }
    foreach ($idsAdicionais as $id) {
        if (!isset($tiposEncontrados[$id])) {
            return 'Adicional não encontrado no cardápio.';
        }
        if ($tiposEncontrados[$id] !== 'adicional') {
            return 'Só itens do tipo adicional podem ser vinculados.';
        }
    }
    return null;
}

/** Mudar o tipo com vínculos deixaria item_adicionais_permitidos inconsistente. */
function cardapio_validar_troca_tipo(string $tipoAtual, string $tipoNovo, int $vinculos): ?string
{
    if ($tipoAtual !== $tipoNovo && $vinculos > 0) {
        return 'O item tem adicionais vinculados. Remova os vínculos antes de mudar o tipo.';
    }
    return null;
}
