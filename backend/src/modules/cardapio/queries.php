<?php
// Módulo cardapio — SQL. Só acesso a dados, sem regra de negócio.

declare(strict_types=1);

/** Itens ativos de categorias ativas: produtos primeiro, depois adicionais. */
function cardapio_buscar_itens_ativos(): array
{
    return consultar(
        'SELECT i.id_item, i.nome, i.descricao, i.tipo, i.preco, c.id_categoria, c.nome AS categoria
           FROM itens_cardapio i
           JOIN categorias c ON c.id_categoria = i.id_categoria
          WHERE i.ativo = TRUE AND c.ativa = TRUE
          ORDER BY i.tipo, c.nome, i.nome'
    );
}
