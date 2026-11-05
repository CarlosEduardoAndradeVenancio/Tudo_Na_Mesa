<?php
// Módulo autenticacao — regras de negócio (decidem, sem tocar em HTTP nem em SQL).

declare(strict_types=1);

const AUTENTICACAO_TAMANHO_MINIMO_SENHA = 8;

// Hash de uma senha aleatória, usado quando o CPF não existe (ver autenticacao_senha_confere).
const AUTENTICACAO_HASH_FALSO = '$2y$10$k.ihplaMwNck9FJKDdmT2.OOVua776xdxbRsiTGbrqyFaHv/1L7ya';

/** Deixa só os dígitos: "123.456.789-09" -> "12345678909". */
function autenticacao_normalizar_cpf(string $cpf): string
{
    return preg_replace('/\D/', '', $cpf) ?? '';
}

/**
 * Valida o formato do CPF já normalizado (só dígitos).
 * Devolve a mensagem de erro, ou null se estiver com 11 dígitos.
 * O handler normaliza a máscara antes de chamar; aqui só checamos o tamanho.
 */
function autenticacao_validar_cpf(string $cpf): ?string
{
    if (strlen($cpf) !== 11 || !preg_match('/^[0-9]{11}$/', $cpf)) {
        return 'O CPF deve ter 11 dígitos.';
    }
    return null;
}

/**
 * Confere a senha digitada contra o hash gravado.
 * Quando o funcionário não existe ($hash null) confere contra um hash falso mesmo assim:
 * o tempo de resposta fica igual e não denuncia quais CPFs estão cadastrados.
 */
function autenticacao_senha_confere(string $senha, ?string $hash): bool
{
    $confere = password_verify($senha, $hash ?? AUTENTICACAO_HASH_FALSO);
    return $hash !== null && $confere;
}

/** Gera o hash a ser gravado. Também será usado pelo módulo funcionarios (senha temporária). */
function autenticacao_gerar_hash(string $senha): string
{
    return password_hash($senha, PASSWORD_DEFAULT);
}

/** Devolve a mensagem de erro, ou null se a nova senha é aceitável. */
function autenticacao_validar_nova_senha(string $nova, string $atual): ?string
{
    if (mb_strlen($nova) < AUTENTICACAO_TAMANHO_MINIMO_SENHA) {
        return 'A senha deve ter pelo menos ' . AUTENTICACAO_TAMANHO_MINIMO_SENHA . ' caracteres.';
    }
    if ($nova === $atual) {
        return 'A nova senha deve ser diferente da atual.';
    }
    return null;
}
