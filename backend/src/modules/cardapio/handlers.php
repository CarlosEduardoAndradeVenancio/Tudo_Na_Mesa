<?php
// Módulo cardapio — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU02: cadastrar, editar e inativar itens e categorias; vincular adicionais permitidos.
// O roteador já confere a função (listar: logado; gestão: administrador).
// Prefixo das funções: cardapio_.

declare(strict_types=1);

/** Tipos certos para o JSON. O preço vira float só para exibir; totais são somados no SQL. */
function cardapio_formatar_item(array $item): array
{
    $formatado = [
        'id_item'      => (int) $item['id_item'],
        'nome'         => $item['nome'],
        'descricao'    => $item['descricao'],
        'tipo'         => $item['tipo'],
        'preco'        => (float) $item['preco'],
        'id_categoria' => (int) $item['id_categoria'],
    ];
    if (array_key_exists('categoria', $item)) {
        $formatado['categoria'] = $item['categoria'];
    }
    foreach (['ativo', 'categoria_ativa', 'aceita_fracao'] as $campo) {
        if (array_key_exists($campo, $item)) {
            $formatado[$campo] = (bool) $item[$campo];
        }
    }
    if (array_key_exists('adicionais', $item)) {
        $formatado['adicionais'] = $item['adicionais'] === null
            ? []
            : array_map('intval', explode(',', (string) $item['adicionais']));
    }
    return $formatado;
}

function cardapio_formatar_categoria(array $categoria): array
{
    return [
        'id_categoria' => (int) $categoria['id_categoria'],
        'nome'         => $categoria['nome'],
        'ativa'        => (bool) $categoria['ativa'],
    ];
}

/** Lê "ativo"/"ativa" do corpo; 422 se não for booleano. */
function cardapio_campo_booleano(array $dados, string $campo, bool $padrao): bool
{
    if (!array_key_exists($campo, $dados)) {
        return $padrao;
    }
    $valor = filter_var($dados[$campo], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    if ($valor === null) {
        erro(422, "O campo \"{$campo}\" deve ser verdadeiro ou falso.");
    }
    return $valor;
}

/** Categoria precisa existir; 422 caso contrário (é um campo do formulário, não a URL). */
function cardapio_exigir_categoria(?int $idCategoria): void
{
    if ($idCategoria === null || cardapio_buscar_categoria($idCategoria) === null) {
        erro(422, 'Escolha uma categoria existente.');
    }
}

function cardapio_responder_conflito_item(PDOException $e): never
{
    if (violou_restricao_unica($e, 'uq_itens_cardapio_nome')) {
        erro(409, 'Já existe um item com esse nome nesta categoria.');
    }
    throw $e;
}

// --- Leitura -------------------------------------------------------

function cardapio_listar(array $params): void
{
    resposta_json(['itens' => array_map('cardapio_formatar_item', cardapio_buscar_itens_ativos())]);
}

/** Tudo, inclusive inativos, para a tela de gestão do administrador. */
function cardapio_listar_gestao(array $params): void
{
    resposta_json([
        'itens'      => array_map('cardapio_formatar_item', cardapio_buscar_todos_itens()),
        'categorias' => array_map('cardapio_formatar_categoria', cardapio_buscar_categorias()),
    ]);
}

// --- Itens ---------------------------------------------------------

function cardapio_cadastrar_item(array $params): void
{
    $dados = entrada_json();

    $nome        = trim(campo_texto($dados, 'nome'));
    $descricao   = trim(campo_texto($dados, 'descricao'));
    $tipo        = trim(campo_texto($dados, 'tipo')) ?: 'produto';
    $preco       = cardapio_normalizar_preco($dados['preco'] ?? null);
    $idCategoria = cardapio_para_id($dados['id_categoria'] ?? null);

    $problema = cardapio_validar_preco($dados['preco'] ?? null)
        ?? cardapio_validar_item($nome, $descricao, $preco, $tipo);
    if ($problema !== null) {
        erro(422, $problema);
    }
    cardapio_exigir_categoria($idCategoria);

    try {
        $id = cardapio_inserir_item([
            'id_categoria' => $idCategoria,
            'nome'         => $nome,
            'descricao'    => $descricao,
            'tipo'         => $tipo,
            'preco'        => $preco,
        ]);
    } catch (PDOException $e) {
        cardapio_responder_conflito_item($e);
    }

    resposta_json(cardapio_formatar_item(cardapio_buscar_item($id)), 201);
}

/** Atualização parcial: campos ausentes mantêm o valor atual. Preço novo só vale para pedidos futuros (RN03). */
function cardapio_atualizar_item(array $params): void
{
    $id = cardapio_para_id($params['id'] ?? null);
    if ($id === null) {
        erro(400, 'Identificador do item inválido.');
    }

    $dados = entrada_json();

    $atual = cardapio_buscar_item($id);
    if ($atual === null) {
        erro(404, 'Item não encontrado.');
    }

    $nome = array_key_exists('nome', $dados) ? trim(campo_texto($dados, 'nome')) : $atual['nome'];
    $descricao = array_key_exists('descricao', $dados)
        ? trim(campo_texto($dados, 'descricao'))
        : $atual['descricao'];
    $tipo  = array_key_exists('tipo', $dados) ? trim(campo_texto($dados, 'tipo')) : $atual['tipo'];
    $precoBruto = array_key_exists('preco', $dados) ? $dados['preco'] : $atual['preco'];
    $preco = cardapio_normalizar_preco($precoBruto);
    $idCategoria = array_key_exists('id_categoria', $dados)
        ? cardapio_para_id($dados['id_categoria'])
        : (int) $atual['id_categoria'];
    $ativo = cardapio_campo_booleano($dados, 'ativo', (bool) $atual['ativo']);

    $problema = cardapio_validar_preco($precoBruto)
        ?? cardapio_validar_item($nome, $descricao, $preco, $tipo);
    if ($problema !== null) {
        erro(422, $problema);
    }
    cardapio_exigir_categoria($idCategoria);

    $conflito = cardapio_validar_troca_tipo($atual['tipo'], $tipo, cardapio_contar_vinculos($id));
    if ($conflito !== null) {
        erro(409, $conflito);
    }

    try {
        cardapio_salvar_item($id, [
            'id_categoria' => $idCategoria,
            'nome'         => $nome,
            'descricao'    => $descricao,
            'tipo'         => $tipo,
            'preco'        => $preco,
            'ativo'        => $ativo,
        ]);
    } catch (PDOException $e) {
        cardapio_responder_conflito_item($e);
    }

    resposta_json(cardapio_formatar_item(cardapio_buscar_item($id)));
}

/** Substitui a lista de adicionais permitidos: {"adicionais": [7, 8]}. Lista vazia remove todos. */
function cardapio_definir_adicionais(array $params): void
{
    $id = cardapio_para_id($params['id'] ?? null);
    if ($id === null) {
        erro(400, 'Identificador do item inválido.');
    }

    $item = cardapio_buscar_item($id);
    if ($item === null) {
        erro(404, 'Item não encontrado.');
    }

    $ids = [];
    foreach (campo_lista(entrada_json(), 'adicionais') as $valor) {
        $idAdicional = cardapio_para_id($valor);
        if ($idAdicional === null) {
            erro(422, 'Lista de adicionais inválida.');
        }
        $ids[$idAdicional] = $idAdicional; // sem duplicados
    }
    $ids = array_values($ids);

    $problema = cardapio_validar_adicionais($item['tipo'], $ids, cardapio_buscar_tipos($ids));
    if ($problema !== null) {
        erro(422, $problema);
    }

    cardapio_substituir_adicionais($id, $ids);

    resposta_json(['id_item' => $id, 'adicionais' => cardapio_buscar_adicionais_do_item($id)]);
}

// --- Categorias ----------------------------------------------------

function cardapio_cadastrar_categoria(array $params): void
{
    $nome = trim(campo_texto(entrada_json(), 'nome'));

    $problema = cardapio_validar_categoria($nome);
    if ($problema !== null) {
        erro(422, $problema);
    }

    try {
        $id = cardapio_inserir_categoria($nome);
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_categorias_nome')) {
            erro(409, 'Já existe uma categoria com esse nome.');
        }
        throw $e;
    }

    resposta_json(cardapio_formatar_categoria(cardapio_buscar_categoria($id)), 201);
}

/** Renomear e/ou inativar. Inativar a categoria esconde os itens dela no cardápio sem inativá-los. */
function cardapio_atualizar_categoria(array $params): void
{
    $id = cardapio_para_id($params['id'] ?? null);
    if ($id === null) {
        erro(400, 'Identificador da categoria inválido.');
    }

    $dados = entrada_json();

    $atual = cardapio_buscar_categoria($id);
    if ($atual === null) {
        erro(404, 'Categoria não encontrada.');
    }

    $nome  = array_key_exists('nome', $dados) ? trim(campo_texto($dados, 'nome')) : $atual['nome'];
    $ativa = cardapio_campo_booleano($dados, 'ativa', (bool) $atual['ativa']);

    $problema = cardapio_validar_categoria($nome);
    if ($problema !== null) {
        erro(422, $problema);
    }

    try {
        cardapio_salvar_categoria($id, $nome, $ativa);
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_categorias_nome')) {
            erro(409, 'Já existe uma categoria com esse nome.');
        }
        throw $e;
    }

    resposta_json(cardapio_formatar_categoria(cardapio_buscar_categoria($id)));
}
