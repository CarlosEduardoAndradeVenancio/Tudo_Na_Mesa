<?php
// Testes das regras puras de autenticacao (HU01, UC01) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/autenticacao_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha — assim dá para usar em CI.

declare(strict_types=1);

// rules.php não depende de core, mas auth.php vem primeiro por consistência (FUNCOES).
require __DIR__ . '/../src/core/auth.php';
require __DIR__ . '/../src/modules/autenticacao/rules.php';

$total  = 0;
$falhas = 0;

/**
 * Executa uma verificação e compara o resultado com o esperado usando ===.
 *
 * O valor esperado é comparado com o retorno da closure $obter. Se a chamada
 * lançar erro (por exemplo, função ainda não implementada), isso conta como
 * falha e a mensagem da exceção aparece na saída — é o RED do TDD.
 */
function verificar(string $descricao, mixed $esperado, callable $obter): void
{
    global $total, $falhas;
    $total++;

    try {
        $recebido = $obter();
    } catch (Throwable $erro) {
        $falhas++;
        echo "FALHA  {$descricao}\n";
        echo '       esperado: ' . var_export($esperado, true) . "\n";
        echo '       erro:     ' . get_class($erro) . ': ' . $erro->getMessage() . "\n";
        return;
    }

    if ($recebido === $esperado) {
        echo "ok     {$descricao}\n";
        return;
    }

    $falhas++;
    echo "FALHA  {$descricao}\n";
    echo '       esperado: ' . var_export($esperado, true) . "\n";
    echo '       recebido: ' . var_export($recebido, true) . "\n";
}

// --- Normalização de CPF -------------------------------------------------------
verificar(
    'normalizar_cpf: remove pontos e traço',
    '12345678901',
    static fn (): string => autenticacao_normalizar_cpf('123.456.789-01')
);

verificar(
    'normalizar_cpf: deixa só os dígitos, sem máscara',
    '11111111111',
    static fn (): string => autenticacao_normalizar_cpf('11111111111')
);

verificar(
    'normalizar_cpf: mascara parcial é removida',
    '00000000000',
    static fn (): string => autenticacao_normalizar_cpf('000.000.000-00')
);

verificar(
    'normalizar_cpf: string vazia continua vazia',
    '',
    static fn (): string => autenticacao_normalizar_cpf('')
);

// --- Validação de CPF ---------------------------------------------------------
// A função recebe o CPF já normalizado (só dígitos); quem remove a máscara é o handler.
verificar(
    'cpf: 11 dígitos é aceito',
    null,
    static fn (): ?string => autenticacao_validar_cpf('12345678901')
);

verificar(
    'cpf: 10 dígitos é recusado',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => autenticacao_validar_cpf('1234567890')
);

verificar(
    'cpf: letra é recusada',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => autenticacao_validar_cpf('1234567890a')
);

verificar(
    'cpf: com máscara é recusada (deve chegar normalizado)',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => autenticacao_validar_cpf('123.456.789-01')
);

verificar(
    'cpf: vazio é recusado',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => autenticacao_validar_cpf('')
);

verificar(
    'cpf: 12 dígitos é recusado',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => autenticacao_validar_cpf('123456789012')
);

// --- Senha escolhida pelo administrador ------------------------------------------
verificar(
    'senha: 7 caracteres é recusada',
    'A senha deve ter pelo menos 8 caracteres.',
    static fn (): ?string => autenticacao_validar_senha('1234567')
);

verificar(
    'senha: 8 caracteres é aceita',
    null,
    static fn (): ?string => autenticacao_validar_senha('12345678')
);

verificar(
    'senha: vazia é recusada',
    'A senha deve ter pelo menos 8 caracteres.',
    static fn (): ?string => autenticacao_validar_senha('')
);

verificar(
    'senha: acentos contam como um caractere cada',
    'A senha deve ter pelo menos 8 caracteres.',
    static fn (): ?string => autenticacao_validar_senha('ááááááá')
);

// --- Resumo --------------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);