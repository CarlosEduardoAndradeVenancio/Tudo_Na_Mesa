<?php
// Módulo funcionarios — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU09 (cadastro com CPF único e funções em funcionario_funcoes; inativar em vez de apagar), HU12 (administrador redefine senha temporária: deve_trocar_senha = TRUE).
// Prefixo das funções: funcionarios_.

declare(strict_types=1);

const FUNCIONARIOS_SENHA_TEMPORARIA_TAMANHO = 5;
const FUNCIONARIOS_SENHA_TEMPORARIA_ALFABETO =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Gera a senha temporária: 5 caracteres entre A-Z, a-z e 0-9. */
function funcionarios_gerar_senha_temporaria(): string
{
    $senha  = '';
    $ultimo = strlen(FUNCIONARIOS_SENHA_TEMPORARIA_ALFABETO) - 1;

    for ($i = 0; $i < FUNCIONARIOS_SENHA_TEMPORARIA_TAMANHO; $i++) {
        $senha .= FUNCIONARIOS_SENHA_TEMPORARIA_ALFABETO[random_int(0, $ultimo)];
    }

    return $senha;
}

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

/** Administrador Master: o único que altera CPF, gera nova senha temporária e desativa funcionário. */
function funcionarios_eh_master(array $funcoes): bool
{
    return in_array('administrador_master', $funcoes, true);
}

/** O cadastro de um Administrador Master só pode ser editado por outro Administrador Master. */
function funcionarios_pode_editar(array $funcoesLogado, array $funcoesAlvo): bool
{
    return !funcionarios_eh_master($funcoesAlvo) || funcionarios_eh_master($funcoesLogado);
}

/**
 * A função administrador_master não muda pelo cadastro nem pela edição: quem pede não
 * ganha e quem tem não perde. Sem isso, um administrador comum se promoveria a master.
 */
function funcionarios_preservar_master(array $pedidas, array $atuais): array
{
    $funcoes = array_values(array_filter($pedidas, static fn ($f) => $f !== 'administrador_master'));
    if (funcionarios_eh_master($atuais)) {
        $funcoes[] = 'administrador_master';
    }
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