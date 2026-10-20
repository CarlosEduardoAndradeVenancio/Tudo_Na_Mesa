<?php
// Módulo autenticacao — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU01 (login por CPF e senha, UC01) e troca de senha temporária (base para HU12).

declare(strict_types=1);

function autenticacao_login(array $params): void
{
    $dados = entrada_json();
    $cpf   = autenticacao_normalizar_cpf(campo_texto($dados, 'cpf'));
    $senha = campo_texto($dados, 'senha');

    if ($cpf === '' || $senha === '') {
        erro(400, 'Informe CPF e senha.');
    }

    $func = autenticacao_buscar_por_cpf($cpf);
    if (!autenticacao_senha_confere($senha, $func['senha_hash'] ?? null)) {
        erro(401, 'CPF ou senha inválidos.'); // mesma mensagem nos dois casos, de propósito (UC01 FA01)
    }

    sessao_entrar((int) $func['id_funcionario']);
    resposta_json(autenticacao_buscar_usuario((int) $func['id_funcionario']));
}

function autenticacao_logout(array $params): void
{
    sessao_encerrar();
    resposta_json(['ok' => true]);
}

function autenticacao_me(array $params): void
{
    resposta_json(usuario_logado());
}

function autenticacao_trocar_senha(array $params): void
{
    $dados = entrada_json();
    $atual = campo_texto($dados, 'senha_atual');
    $nova  = campo_texto($dados, 'senha_nova');
    $id    = usuario_logado()['id'];

    // 422, e não 401: o funcionário continua logado, só errou a senha atual.
    if (!autenticacao_senha_confere($atual, autenticacao_buscar_hash_senha($id))) {
        erro(422, 'Senha atual incorreta.');
    }
    $problema = autenticacao_validar_nova_senha($nova, $atual);
    if ($problema !== null) {
        erro(422, $problema);
    }

    autenticacao_gravar_senha($id, autenticacao_gerar_hash($nova));
    session_regenerate_id(true);
    resposta_json(['ok' => true]);
}
