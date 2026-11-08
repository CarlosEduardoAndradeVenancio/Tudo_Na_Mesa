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
        'SELECT id_funcionario, nome, sobrenome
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
        'id'        => (int) $func['id_funcionario'],
        'nome'      => $func['nome'],
        'sobrenome' => $func['sobrenome'],
        'funcoes'   => array_column($funcoes, 'funcao'),
    ];
}
