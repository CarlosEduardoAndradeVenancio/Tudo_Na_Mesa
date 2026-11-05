<?php
// Testes das regras puras de funcionarios (HU09) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/funcionarios_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha — assim dá para usar em CI.

declare(strict_types=1);

// auth.php vem primeiro porque define a constante FUNCOES usada por rules.php.
require __DIR__ . '/../src/core/auth.php';
require __DIR__ . '/../src/modules/funcionarios/rules.php';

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

// --- Senha temporária -------------------------------------------------------
// 20 senhas: todas com 5 caracteres, apenas A-Z/a-z/0-9 e sem repetir sempre a mesma.
$senhas = [];
for ($i = 0; $i < 20; $i++) {
    $senhas[] = funcionarios_gerar_senha_temporaria();
}

verificar(
    'senha temporária: 20 senhas com exatamente 5 caracteres',
    true,
    static fn (): bool => $senhas === array_filter($senhas, static fn ($s) => strlen($s) === 5)
);

verificar(
    'senha temporária: 20 senhas apenas com A-Z, a-z e 0-9',
    true,
    static fn (): bool => $senhas === array_filter($senhas, static fn ($s) => preg_match('/^[A-Za-z0-9]{5}$/', $s) === 1)
);

verificar(
    'senha temporária: não gera sempre o mesmo valor',
    true,
    static fn (): bool => count(array_unique($senhas)) > 1
);

// --- Nome e sobrenome -------------------------------------------------------
verificar(
    'nome: nome vazio é recusado',
    'Informe nome e sobrenome.',
    static fn (): ?string => funcionarios_validar_nome('', 'Silva')
);

verificar(
    'nome: sobrenome vazio é recusado',
    'Informe nome e sobrenome.',
    static fn (): ?string => funcionarios_validar_nome('Ana', '')
);

verificar(
    'nome: 60 caracteres no nome e 100 no sobrenome são aceitos',
    null,
    static fn (): ?string => funcionarios_validar_nome(str_repeat('a', 60), str_repeat('b', 100))
);

verificar(
    'nome: 61 caracteres no nome é recusado',
    'O nome deve ter no máximo 60 caracteres.',
    static fn (): ?string => funcionarios_validar_nome(str_repeat('a', 61), 'Silva')
);

verificar(
    'nome: 101 caracteres no sobrenome é recusado',
    'O sobrenome deve ter no máximo 100 caracteres.',
    static fn (): ?string => funcionarios_validar_nome('Ana', str_repeat('b', 101))
);

verificar(
    'nome: acentos contam como um caractere cada',
    null,
    static fn (): ?string => funcionarios_validar_nome(str_repeat('á', 60), 'Souza')
);

// --- CPF --------------------------------------------------------------------
// A função recebe o CPF já normalizado (só dígitos); quem remove a máscara é o handler.
verificar(
    'cpf: 11 dígitos é aceito',
    null,
    static fn (): ?string => funcionarios_validar_cpf('12345678901')
);

verificar(
    'cpf: 10 dígitos é recusado',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => funcionarios_validar_cpf('1234567890')
);

verificar(
    'cpf: letra é recusada',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => funcionarios_validar_cpf('1234567890a')
);

verificar(
    'cpf: com máscara é recusado (deve chegar normalizado)',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => funcionarios_validar_cpf('123.456.789-01')
);

verificar(
    'cpf: vazio é recusado',
    'O CPF deve ter 11 dígitos.',
    static fn (): ?string => funcionarios_validar_cpf('')
);

// --- Funções ----------------------------------------------------------------
verificar(
    'funções: remove espaços, vazios, duplicados e ordena',
    ['caixa', 'garcom'],
    static fn (): array => funcionarios_normalizar_funcoes([' caixa ', '', 'garcom', 'caixa'])
);

verificar(
    'funções: lista vazia continua vazia',
    [],
    static fn (): array => funcionarios_normalizar_funcoes([])
);

verificar(
    'funções: lista vazia é recusada',
    'Selecione pelo menos uma função.',
    static fn (): ?string => funcionarios_validar_funcoes([])
);

verificar(
    'funções: função fora da lista é recusada',
    'Função inválida.',
    static fn (): ?string => funcionarios_validar_funcoes(['gerente'])
);

verificar(
    'funções: uma função válida é aceita',
    null,
    static fn (): ?string => funcionarios_validar_funcoes(['garcom'])
);

verificar(
    'funções: várias funções válidas são aceitas',
    null,
    static fn (): ?string => funcionarios_validar_funcoes(['garcom', 'caixa'])
);

verificar(
    'funções: mistura de válida e inválida é recusada',
    'Função inválida.',
    static fn (): ?string => funcionarios_validar_funcoes(['garcom', 'gerente'])
);

// --- Administrador Master ---------------------------------------------------
verificar(
    'master: quem tem a função é reconhecido',
    true,
    static fn (): bool => funcionarios_eh_master(['caixa', 'administrador_master'])
);

verificar(
    'master: administrador comum não é master',
    false,
    static fn (): bool => funcionarios_eh_master(['administrador'])
);

verificar(
    'master: pedir a função não a concede',
    ['administrador'],
    static fn (): array => funcionarios_preservar_master(['administrador', 'administrador_master'], ['administrador'])
);

verificar(
    'master: quem já tem a função não a perde',
    ['administrador_master', 'garcom'],
    static fn (): array => funcionarios_preservar_master(['garcom'], ['administrador_master'])
);

verificar(
    'master: cadastro só com a função master fica sem funções',
    [],
    static fn (): array => funcionarios_preservar_master(['administrador_master'], [])
);

verificar(
    'editar: administrador comum não edita o master',
    false,
    static fn (): bool => funcionarios_pode_editar(['administrador'], ['administrador_master'])
);

verificar(
    'editar: administrador comum edita os demais',
    true,
    static fn (): bool => funcionarios_pode_editar(['administrador'], ['garcom'])
);

verificar(
    'editar: master edita outro master',
    true,
    static fn (): bool => funcionarios_pode_editar(['administrador_master'], ['administrador_master'])
);

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
