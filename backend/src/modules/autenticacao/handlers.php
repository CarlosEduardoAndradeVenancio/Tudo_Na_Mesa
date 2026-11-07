<?php
// Módulo autenticacao — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU01 (login por CPF e senha, UC01). A senha é definida pelo administrador (módulo funcionarios).

declare(strict_types=1);

function autenticacao_login(array $params): void
{
    $dados = entrada_json();
    $cpf   = autenticacao_normalizar_cpf(campo_texto($dados, 'cpf'));
    $senha = campo_texto($dados, 'senha');

    if ($cpf === '' || $senha === '') {
        erro(400, 'Informe CPF e senha.');
    }

    $problema = autenticacao_validar_cpf($cpf);
    if ($problema !== null) {
        erro(400, $problema);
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
