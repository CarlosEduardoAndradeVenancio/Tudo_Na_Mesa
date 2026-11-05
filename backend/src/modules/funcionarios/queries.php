<?php
// Módulo funcionarios — SQL. Só acesso a dados, sem regra de negócio.
// HU09 (cadastro com CPF único e funções em funcionario_funcoes; inativar em vez de apagar), HU12 (administrador redefine senha temporária: deve_trocar_senha = TRUE).
// Prefixo das funções: funcionarios_.

declare(strict_types=1);

/** Lista todos os funcionários com as funções agregadas. */
function funcionarios_buscar_todos(): array
{
    return consultar(
        'SELECT f.id_funcionario, f.nome, f.sobrenome, f.cpf, f.ativo, f.criado_em,
                GROUP_CONCAT(ff.funcao ORDER BY ff.funcao) AS funcoes
           FROM funcionarios f
           LEFT JOIN funcionario_funcoes ff ON ff.id_funcionario = f.id_funcionario
          GROUP BY f.id_funcionario
          ORDER BY f.nome, f.sobrenome'
    );
}

/** Cria o funcionário e suas funções na mesma transação. Devolve o id gerado. */
function funcionarios_inserir_com_funcoes(array $funcionario, array $funcoes): int
{
    return transacao(function () use ($funcionario, $funcoes) {
        executar(
            'INSERT INTO funcionarios
                (nome, sobrenome, cpf, senha_hash, deve_trocar_senha, ativo)
             VALUES (?, ?, ?, ?, TRUE, TRUE)',
            [
                $funcionario['nome'],
                $funcionario['sobrenome'],
                $funcionario['cpf'],
                $funcionario['senha_hash'],
            ]
        );

        $id = ultimo_id();

        foreach ($funcoes as $funcao) {
            executar(
                'INSERT INTO funcionario_funcoes (id_funcionario, funcao) VALUES (?, ?)',
                [$id, $funcao]
            );
        }

        return $id;
    });
}

/** Um funcionário pelo id, já com as funções em lista (para responder 201). */
function funcionarios_buscar_por_id(int $idFuncionario): ?array
{
    $funcionario = consultar_um(
        'SELECT id_funcionario, nome, sobrenome, cpf, ativo, criado_em
           FROM funcionarios
          WHERE id_funcionario = ?',
        [$idFuncionario]
    );
    if ($funcionario === null) {
        return null;
    }

    $funcoes = consultar(
        'SELECT funcao FROM funcionario_funcoes WHERE id_funcionario = ? ORDER BY funcao',
        [$idFuncionario]
    );

    $funcionario['funcoes'] = array_column($funcoes, 'funcao');
    return $funcionario;
}

/** Atualiza dados do funcionário e substitui suas funções na mesma transação. */
function funcionarios_salvar_atualizacao(int $idFuncionario, array $dados): void
{
    transacao(function () use ($idFuncionario, $dados) {
        executar(
            'UPDATE funcionarios
                SET nome = ?, sobrenome = ?, cpf = ?, ativo = ?
              WHERE id_funcionario = ?',
            [
                $dados['nome'],
                $dados['sobrenome'],
                $dados['cpf'],
                (int) $dados['ativo'], // bool vinculado como string viraria '' e o banco rejeita (BOOL)
                $idFuncionario,
            ]
        );

        executar(
            'DELETE FROM funcionario_funcoes WHERE id_funcionario = ?',
            [$idFuncionario]
        );

        foreach ($dados['funcoes'] as $funcao) {
            executar(
                'INSERT INTO funcionario_funcoes (id_funcionario, funcao) VALUES (?, ?)',
                [$idFuncionario, $funcao]
            );
        }
    });
}

/** Grava uma nova senha e marca deve_trocar_senha = TRUE (redefinição feita pelo administrador). */
function funcionarios_marcar_senha_temporaria(int $idFuncionario, string $hash): void
{
    executar(
        'UPDATE funcionarios SET senha_hash = ?, deve_trocar_senha = TRUE WHERE id_funcionario = ?',
        [$hash, $idFuncionario]
    );
}

/** Grava a senha definitiva (deve_trocar_senha = FALSE), usada na troca de senha do próprio usuário. */
function funcionarios_salvar_senha_definitiva(int $idFuncionario, string $hash): void
{
    executar(
        'UPDATE funcionarios SET senha_hash = ?, deve_trocar_senha = FALSE WHERE id_funcionario = ?',
        [$hash, $idFuncionario]
    );
}