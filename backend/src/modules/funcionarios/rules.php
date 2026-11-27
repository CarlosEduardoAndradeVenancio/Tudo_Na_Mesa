<?php
// Módulo funcionarios — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU09 (cadastro com CPF único e funções em funcionario_funcoes; inativar em vez de apagar), HU12 (o administrador define a senha no cadastro e pode trocá-la na edição).
// Prefixo das funções: funcionarios_.

declare(strict_types=1);

/** Devolve a mensagem de erro, ou null se nome/sobrenome estão aceitáveis. */
function funcionarios_validar_nome(string $nome, string $sobrenome): ?string
{
    if ($nome === '' || $sobrenome === '') {
        return 'Informe nome e sobrenome.';
    }
    if (mb_strlen($nome) > 60) {
        return 'O nome deve ter no máximo 60 caracteres.';
    }
    if (mb_strlen($sobrenome) > 100) {
        return 'O sobrenome deve ter no máximo 100 caracteres.';
    }
    return null;
}

/** Devolve a mensagem de erro, ou null se o CPF já estiver normalizado e válido. */
function funcionarios_validar_cpf(string $cpf): ?string
{
    if (!preg_match('/^[0-9]{11}$/', $cpf)) {
        return 'O CPF deve ter 11 dígitos.';
    }
    return null;
}

/** Remove vazios, duplicados e ordena as funções. */
function funcionarios_normalizar_funcoes(array $funcoes): array
{
    $funcoes = array_map('trim', $funcoes);
    $funcoes = array_filter($funcoes, static fn ($f) => $f !== '');
    $funcoes = array_values(array_unique($funcoes));
    sort($funcoes);
    return $funcoes;
}

/** Devolve a mensagem de erro, ou null se as funções são válidas. */
function funcionarios_validar_funcoes(array $funcoes): ?string
{
    if ($funcoes === []) {
        return 'Selecione pelo menos uma função.';
    }
    foreach ($funcoes as $funcao) {
        if (!in_array($funcao, FUNCOES, true)) {
            return 'Função inválida.';
        }
    }
    return null;
}