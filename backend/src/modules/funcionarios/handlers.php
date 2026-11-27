<?php
// Módulo funcionarios — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU09 (cadastro com CPF único e funções em funcionario_funcoes; inativar em vez de apagar), HU12 (o administrador define a senha no cadastro e pode trocá-la na edição).
// Qualquer administrador cadastra, edita (inclusive CPF e senha) e inativa; o roteador já confere a função.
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
    $senha     = campo_texto($dados, 'senha');
    $funcoes   = funcionarios_normalizar_funcoes(campo_lista($dados, 'funcoes'));

    $problema = funcionarios_validar_nome($nome, $sobrenome)
        ?? funcionarios_validar_cpf($cpf)
        ?? autenticacao_validar_senha($senha)
        ?? funcionarios_validar_funcoes($funcoes);

    if ($problema !== null) {
        erro(422, $problema);
    }

    try {
        $id = funcionarios_inserir_com_funcoes(
            [
                'nome'       => $nome,
                'sobrenome'  => $sobrenome,
                'cpf'        => $cpf,
                'senha_hash' => autenticacao_gerar_hash($senha),
            ],
            $funcoes
        );
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_funcionarios_cpf')) {
            erro(409, 'CPF já cadastrado no sistema.');
        }
        throw $e;
    }

    resposta_json(['id_funcionario' => $id], 201);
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

    // Quem se inativasse perderia o acesso na hora e poderia deixar o sistema sem administrador.
    if ($ativo === false && $id === usuario_logado()['id']) {
        erro(422, 'Você não pode inativar o próprio cadastro.');
    }

    $cpf = array_key_exists('cpf', $dados)
        ? autenticacao_normalizar_cpf(campo_texto($dados, 'cpf'))
        : $funcionarioAtual['cpf'];

    // Senha vazia ou ausente mantém a atual.
    $senha = campo_texto($dados, 'senha');

    $nomeAtual = $nome !== '' ? $nome : $funcionarioAtual['nome'];
    $sobrenomeAtual = $sobrenome !== '' ? $sobrenome : $funcionarioAtual['sobrenome'];
    $funcoesAtual = !empty($funcoes) ? $funcoes : $funcionarioAtual['funcoes'];
    $ativoAtual = $ativo !== null ? $ativo : (bool) $funcionarioAtual['ativo'];

    $problema = funcionarios_validar_nome($nomeAtual, $sobrenomeAtual)
        ?? funcionarios_validar_cpf($cpf)
        ?? ($senha !== '' ? autenticacao_validar_senha($senha) : null)
        ?? funcionarios_validar_funcoes($funcoesAtual);
    if ($problema !== null) {
        erro(422, $problema);
    }

    try {
        funcionarios_salvar_atualizacao($id, [
            'nome' => $nomeAtual,
            'sobrenome' => $sobrenomeAtual,
            'cpf' => $cpf,
            'ativo' => $ativoAtual,
            'funcoes' => $funcoesAtual,
            'senha_hash' => $senha !== '' ? autenticacao_gerar_hash($senha) : null,
        ]);
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_funcionarios_cpf')) {
            erro(409, 'CPF já cadastrado no sistema.');
        }
        throw $e;
    }

    resposta_json([
        'id_funcionario' => $id,
        'nome' => $nomeAtual,
        'sobrenome' => $sobrenomeAtual,
        'cpf' => $cpf,
        'ativo' => $ativoAtual,
        'funcoes' => $funcoesAtual,
    ]);
}
