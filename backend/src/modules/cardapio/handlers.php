<?php
// Módulo cardapio — handlers HTTP.
// A fazer (HU02): cadastrar, editar e inativar itens e categorias; vincular adicionais permitidos (só administrador).

declare(strict_types=1);

function cardapio_listar(array $params): void
{
    $itens = cardapio_buscar_itens_ativos();
    // O PDO já devolve colunas INT como int; DECIMAL vem como texto ("45.00").
    foreach ($itens as &$item) {
        $item['preco'] = (float) $item['preco']; // só para exibir; totais são somados no SQL
    }
    unset($item);
    resposta_json(['itens' => $itens]);
}
