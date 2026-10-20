<?php
// Módulo autenticacao — SQL. Só acesso a dados, sem regra de negócio.

declare(strict_types=1);

function autenticacao_buscar_por_cpf(string $cpf): ?array
{
    return consultar_um(
        'SELECT id_funcionario, senha_hash
           FROM funcionarios
          WHERE cpf = ? AND ativo = TRUE',
        [$cpf]
    );
}

/**
 * Dados do funcionário ATIVO para a sessão, ou null se não existe ou foi inativado.
 * Usado também pelo núcleo (core/auth.php) a cada requisição autenticada.
 */
function autenticacao_buscar_usuario(int $idFuncionario): ?array
{
    $func = consultar_um(
        'SELECT id_funcionario, nome, sobrenome, deve_trocar_senha
           FROM funcionarios
          WHERE id_funcionario = ? AND ativo = TRUE',
        [$idFuncionario]
    );
    if ($func === null) {
        return null;
    }
    $funcoes = consultar(
        'SELECT funcao FROM funcionario_funcoes WHERE id_funcionario = ? ORDER BY funcao',
        [$idFuncionario]
    );
    return [
        'id'                => (int) $func['id_funcionario'],
        'nome'              => $func['nome'],
        'sobrenome'         => $func['sobrenome'],
        'funcoes'           => array_column($funcoes, 'funcao'),
        'deve_trocar_senha' => (bool) $func['deve_trocar_senha'],
    ];
}

function autenticacao_buscar_hash_senha(int $idFuncionario): ?string
{
    $linha = consultar_um('SELECT senha_hash FROM funcionarios WHERE id_funcionario = ?', [$idFuncionario]);
    return $linha['senha_hash'] ?? null;
}

function autenticacao_gravar_senha(int $idFuncionario, string $hash): void
{
    executar(
        'UPDATE funcionarios SET senha_hash = ?, deve_trocar_senha = FALSE WHERE id_funcionario = ?',
        [$hash, $idFuncionario]
    );
}
