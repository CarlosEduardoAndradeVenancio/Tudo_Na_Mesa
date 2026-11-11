<?php
// Módulo cardapio — SQL. Só acesso a dados, sem regra de negócio.
// HU02: itens, categorias e adicionais permitidos.
// Prefixo das funções: cardapio_.

declare(strict_types=1);

/**
 * Itens ativos de categorias ativas: produtos primeiro, depois adicionais.
 * "adicionais": ids (texto "7,8") dos adicionais permitidos que estão ativos, para o garçom oferecer (HU05).
 * "aceita_fracao": a categoria permite pedir em ½ ou ¼ (pizzas e esfirras).
 */
function cardapio_buscar_itens_ativos(): array
{
    return consultar(
        'SELECT i.id_item, i.nome, i.descricao, i.tipo, i.preco, c.id_categoria, c.nome AS categoria,
                c.aceita_fracao,
                GROUP_CONCAT(a.id_item ORDER BY a.nome) AS adicionais
           FROM itens_cardapio i
           JOIN categorias c ON c.id_categoria = i.id_categoria
           LEFT JOIN item_adicionais_permitidos p ON p.id_item = i.id_item
           LEFT JOIN itens_cardapio a ON a.id_item = p.id_adicional AND a.ativo = TRUE
          WHERE i.ativo = TRUE AND c.ativa = TRUE
          GROUP BY i.id_item
          ORDER BY i.tipo, c.nome, i.nome'
    );
}

/** Todos os itens (inclusive inativos), com os ids dos adicionais permitidos em texto "7,8". */
function cardapio_buscar_todos_itens(): array
{
    return consultar(
        'SELECT i.id_item, i.nome, i.descricao, i.tipo, i.preco, i.ativo,
                c.id_categoria, c.nome AS categoria, c.ativa AS categoria_ativa,
                GROUP_CONCAT(p.id_adicional ORDER BY p.id_adicional) AS adicionais
           FROM itens_cardapio i
           JOIN categorias c ON c.id_categoria = i.id_categoria
           LEFT JOIN item_adicionais_permitidos p ON p.id_item = i.id_item
          GROUP BY i.id_item
          ORDER BY i.tipo, c.nome, i.nome'
    );
}

/** Todas as categorias, inclusive inativas. */
function cardapio_buscar_categorias(): array
{
    return consultar('SELECT id_categoria, nome, ativa FROM categorias ORDER BY nome');
}

function cardapio_buscar_item(int $idItem): ?array
{
    return consultar_um(
        'SELECT id_item, id_categoria, nome, descricao, tipo, preco, ativo
           FROM itens_cardapio WHERE id_item = ?',
        [$idItem]
    );
}

function cardapio_buscar_categoria(int $idCategoria): ?array
{
    return consultar_um(
        'SELECT id_categoria, nome, ativa FROM categorias WHERE id_categoria = ?',
        [$idCategoria]
    );
}

/** [id_item => tipo] dos ids informados que existem. */
function cardapio_buscar_tipos(array $ids): array
{
    if ($ids === []) {
        return [];
    }
    $marcadores = implode(',', array_fill(0, count($ids), '?'));
    $linhas = consultar(
        "SELECT id_item, tipo FROM itens_cardapio WHERE id_item IN ({$marcadores})",
        array_values($ids)
    );
    return array_column($linhas, 'tipo', 'id_item');
}

/** Quantos vínculos de adicional o item tem, como produto ou como adicional. */
function cardapio_contar_vinculos(int $idItem): int
{
    $linha = consultar_um(
        'SELECT COUNT(*) AS total FROM item_adicionais_permitidos
          WHERE id_item = ? OR id_adicional = ?',
        [$idItem, $idItem]
    );
    return (int) $linha['total'];
}

/** Ids dos adicionais permitidos para o item. */
function cardapio_buscar_adicionais_do_item(int $idItem): array
{
    $linhas = consultar(
        'SELECT id_adicional FROM item_adicionais_permitidos WHERE id_item = ? ORDER BY id_adicional',
        [$idItem]
    );
    return array_map('intval', array_column($linhas, 'id_adicional'));
}

/** $item: id_categoria, nome, descricao, tipo, preco (string "45.90"). */
function cardapio_inserir_item(array $item): int
{
    executar(
        'INSERT INTO itens_cardapio (id_categoria, nome, descricao, tipo, preco, ativo)
         VALUES (?, ?, ?, ?, ?, TRUE)',
        [$item['id_categoria'], $item['nome'], $item['descricao'], $item['tipo'], $item['preco']]
    );
    return ultimo_id();
}

/** $item: id_categoria, nome, descricao, tipo, preco, ativo. */
function cardapio_salvar_item(int $idItem, array $item): void
{
    executar(
        'UPDATE itens_cardapio
            SET id_categoria = ?, nome = ?, descricao = ?, tipo = ?, preco = ?, ativo = ?
          WHERE id_item = ?',
        [
            $item['id_categoria'], $item['nome'], $item['descricao'], $item['tipo'],
            $item['preco'], (int) $item['ativo'], // bool vinculado como string viraria ''
            $idItem,
        ]
    );
}

/** Troca a lista de adicionais permitidos do item numa transação só. */
function cardapio_substituir_adicionais(int $idItem, array $idsAdicionais): void
{
    transacao(function () use ($idItem, $idsAdicionais) {
        executar('DELETE FROM item_adicionais_permitidos WHERE id_item = ?', [$idItem]);
        foreach ($idsAdicionais as $idAdicional) {
            executar(
                'INSERT INTO item_adicionais_permitidos (id_item, id_adicional) VALUES (?, ?)',
                [$idItem, $idAdicional]
            );
        }
    });
}

function cardapio_inserir_categoria(string $nome): int
{
    executar('INSERT INTO categorias (nome, ativa) VALUES (?, TRUE)', [$nome]);
    return ultimo_id();
}

function cardapio_salvar_categoria(int $idCategoria, string $nome, bool $ativa): void
{
    executar(
        'UPDATE categorias SET nome = ?, ativa = ? WHERE id_categoria = ?',
        [$nome, (int) $ativa, $idCategoria]
    );
}
