<?php
// Módulo funcionarios — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU09 (cadastro com CPF único e funções em funcionario_funcoes; inativar em vez de apagar), HU12 (administrador redefine senha temporária: deve_trocar_senha = TRUE).
// Prefixo das funções: funcionarios_ (ex.: funcionarios_listar).

declare(strict_types=1);

function funcionarios_listar(array $params): void
{
    $funcionarios = funcionarios_buscar_todos();

    foreach ($funcionarios as &$funcionario) {
        $funcionario['id_funcionario'] = (int) $funcionario['id_funcionario'];
        $funcionario['ativo']          = (bool) $funcionario['ativo'];
        $funcionario['funcoes']        = $funcionario['funcoes'] === null
            ? []
            : explode(',', $funcionario['funcoes']);
    }
    unset($funcionario);

    resposta_json(['funcionarios' => $funcionarios]);
}

function funcionarios_cadastrar(array $params): void
{
    $dados = entrada_json();

    $nome      = trim(campo_texto($dados, 'nome'));
    $sobrenome = trim(campo_texto($dados, 'sobrenome'));
    $cpf       = autenticacao_normalizar_cpf(campo_texto($dados, 'cpf'));
    $funcoes   = funcionarios_normalizar_funcoes(campo_lista($dados, 'funcoes'));

    $problema = funcionarios_validar_nome($nome, $sobrenome)
        ?? funcionarios_validar_cpf($cpf)
        ?? funcionarios_validar_funcoes($funcoes);

    if ($problema !== null) {
        erro(422, $problema);
    }

    $senhaTemporaria = funcionarios_gerar_senha_temporaria();

    try {
        $id = funcionarios_inserir_com_funcoes(
            [
                'nome'       => $nome,
                'sobrenome'  => $sobrenome,
                'cpf'        => $cpf,
                'senha_hash' => autenticacao_gerar_hash($senhaTemporaria),
            ],
            $funcoes
        );
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_funcionarios_cpf')) {
            erro(409, 'CPF já cadastrado no sistema.');
        }
        throw $e;
    }

    resposta_json([
        'id_funcionario'   => $id,
        'senha_temporaria' => $senhaTemporaria,
    ], 201);
}

function funcionarios_atualizar(array $params): void
{
    $id = (int) ($params['id'] ?? 0);
    if ($id <= 0) {
        erro(400, 'Identificador do funcionário inválido.');
    }

    $dados = entrada_json();
    $nome = isset($dados['nome']) ? trim((string) $dados['nome']) : '';
    $sobrenome = isset($dados['sobrenome']) ? trim((string) $dados['sobrenome']) : '';

    $funcoes = [];
    if (isset($dados['funcoes'])) {
        $funcoes = funcionarios_normalizar_funcoes(campo_lista($dados, 'funcoes'));
    }

    $ativo = null;
    if (array_key_exists('ativo', $dados)) {
        $ativo = filter_var($dados['ativo'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        if ($ativo === null) {
            erro(422, 'O campo "ativo" deve ser verdadeiro ou falso.');
        }
    }

    $funcionarioAtual = funcionarios_buscar_por_id($id);
    if ($funcionarioAtual === null) {
        erro(404, 'Funcionário não encontrado.');
    }

    // Só o administrador_master pode desativar um funcionário (HU09).
    if ($ativo === false && !in_array('administrador_master', usuario_logado()['funcoes'] ?? [], true)) {
        erro(403, 'Você não tem permissão para desativar funcionário.');
    }

    $nomeAtual = $nome !== '' ? $nome : $funcionarioAtual['nome'];
    $sobrenomeAtual = $sobrenome !== '' ? $sobrenome : $funcionarioAtual['sobrenome'];
    $funcoesAtual = !empty($funcoes) ? $funcoes : $funcionarioAtual['funcoes'];
    $ativoAtual = $ativo !== null ? $ativo : (bool) $funcionarioAtual['ativo'];

    $problema = funcionarios_validar_nome($nomeAtual, $sobrenomeAtual)
        ?? funcionarios_validar_funcoes($funcoesAtual);
    if ($problema !== null) {
        erro(422, $problema);
    }

    // Um administrador master não pode retirar a função administrador_master de si mesmo.
    $logado = usuario_logado();
    if ($logado !== null && $logado['id'] === $id
        && in_array('administrador_master', $logado['funcoes'], true)
        && !in_array('administrador_master', $funcoesAtual, true)) {
        erro(422, 'Níveis de privilégios mais alto que Administrador para este usuário.');
    }

    funcionarios_salvar_atualizacao($id, [
        'nome' => $nomeAtual,
        'sobrenome' => $sobrenomeAtual,
        'ativo' => $ativoAtual,
        'funcoes' => $funcoesAtual,
    ]);

    resposta_json([
        'id_funcionario' => $id,
        'nome' => $nomeAtual,
        'sobrenome' => $sobrenomeAtual,
        'ativo' => $ativoAtual,
        'funcoes' => $funcoesAtual,
    ]);
}

function funcionarios_redefinir_senha(array $params): void
{
    $id = (int) ($params['id'] ?? 0);
    if ($id <= 0) {
        erro(400, 'Identificador do funcionário inválido.');
    }

    $funcionario = funcionarios_buscar_por_id($id);
    if ($funcionario === null) {
        erro(404, 'Funcionário não encontrado.');
    }

    $senhaTemporaria = funcionarios_gerar_senha_temporaria();
    $hash = autenticacao_gerar_hash($senhaTemporaria);

    funcionarios_marcar_senha_temporaria($id, $hash);

    resposta_json([
        'id_funcionario' => $id,
        'senha_temporaria' => $senhaTemporaria,
        'deve_trocar_senha' => true,
    ], 201);
}
