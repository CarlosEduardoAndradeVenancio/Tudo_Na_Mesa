<?php
// Testes das regras puras de backup e exportação (RNF04) — sem framework, sem banco e sem HTTP.
//
// Como rodar, na raiz do projeto:
//   php backend/testes/backup_rules.php
//
// Saída: uma linha por verificação e um resumo no fim. Código de saída 0 quando
// tudo passa e 1 quando alguma verificação falha.

declare(strict_types=1);

date_default_timezone_set('America/Sao_Paulo');

require __DIR__ . '/../src/modules/backup/rules.php';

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

// --- Nome do arquivo ---------------------------------------------------------
$agora = new DateTimeImmutable('2026-11-17 15:30:12');
verificar('nome: sql', 'tudonamesa-2026-11-17_1530.sql', static fn () => backup_nome_arquivo('sql', $agora));
verificar('nome: json', 'tudonamesa-2026-11-17_1530.json', static fn () => backup_nome_arquivo('json', $agora));
verificar('nome: planilha leva a tabela e a extensão csv', 'tudonamesa-pagamentos-2026-11-17_1530.csv',
    static fn () => backup_nome_arquivo('planilha', $agora, 'pagamentos'));

// --- Tabelas -------------------------------------------------------------------
$objetos = [['nome' => 'mesas', 'tipo' => 'tabela'], ['nome' => 'vw_situacao_mesas', 'tipo' => 'view'], ['nome' => 'pagamentos', 'tipo' => 'tabela']];
verificar('tabelas: views ficam de fora', ['mesas', 'pagamentos'], static fn () => backup_nomes_tabelas($objetos));
verificar('tabela existente é válida', true, static fn () => backup_tabela_valida('mesas', ['mesas']));
verificar('tabela inventada é recusada', false, static fn () => backup_tabela_valida('mesas`; DROP TABLE x', ['mesas']));
verificar('identificador: crase é duplicada', '`a``b`', static fn () => backup_identificador('a`b'));

// --- Valores SQL ----------------------------------------------------------------
verificar('sql: null', 'NULL', static fn () => backup_valor_sql(null));
verificar('sql: inteiro sem aspas', '42', static fn () => backup_valor_sql(42));
verificar('sql: decimal do banco (texto) entre aspas', "'159.90'", static fn () => backup_valor_sql('159.90'));
verificar('sql: aspas e barra são escapadas', "'d\\'água \\\\ \\\"x\\\"'", static fn () => backup_valor_sql('d\'água \\ "x"'));
verificar('sql: quebra de linha e nulo', "'a\\nb\\r\\0'", static fn () => backup_valor_sql("a\nb\r\0"));
verificar('sql: injeção fica dentro da string', "'x\\'); DROP TABLE mesas; --'", static fn () => backup_valor_sql("x'); DROP TABLE mesas; --"));

// --- INSERT e arquivo SQL ---------------------------------------------------------
verificar('insert: tabela vazia não gera nada', '', static fn () => backup_inserts_sql('mesas', []));
verificar(
    'insert: várias linhas num INSERT',
    "INSERT INTO `mesas` (`id_mesa`, `numero`) VALUES\n(1, '1'),\n(2, NULL);\n",
    static fn () => backup_inserts_sql('mesas', [['id_mesa' => 1, 'numero' => '1'], ['id_mesa' => 2, 'numero' => null]])
);
verificar(
    'insert: quebra em blocos de BACKUP_LINHAS_POR_INSERT',
    2,
    static fn () => substr_count(backup_inserts_sql('t', array_fill(0, BACKUP_LINHAS_POR_INSERT + 1, ['a' => 1])), 'INSERT INTO')
);
verificar(
    'view: DEFINER é removido',
    'CREATE ALGORITHM=UNDEFINED SQL SECURITY DEFINER VIEW `v` AS select 1',
    static fn () => backup_sem_definer('CREATE ALGORITHM=UNDEFINED DEFINER=`tudo`@`%` SQL SECURITY DEFINER VIEW `v` AS select 1')
);
$sqlCompleto = backup_montar_sql(
    [['nome' => 'mesas', 'ddl' => 'CREATE TABLE `mesas` (`id_mesa` int)', 'linhas' => [['id_mesa' => 1]]]],
    [['nome' => 'vw', 'ddl' => 'CREATE DEFINER=`u`@`%` VIEW `vw` AS select 1']],
    'tudonamesa',
    $agora
);
verificar('sql: desliga e religa as chaves estrangeiras', true,
    static fn () => str_contains($sqlCompleto, "SET FOREIGN_KEY_CHECKS = 0;") && str_ends_with($sqlCompleto, "SET UNIQUE_CHECKS = 1;\n"));
verificar('sql: apaga a view antes das tabelas e a recria depois', true, static fn () =>
    strpos($sqlCompleto, 'DROP VIEW IF EXISTS `vw`') < strpos($sqlCompleto, 'DROP TABLE IF EXISTS `mesas`')
    && strpos($sqlCompleto, 'INSERT INTO `mesas`') < strpos($sqlCompleto, 'CREATE VIEW `vw`'));

// --- JSON e planilha (sem senha_hash) ------------------------------------------------
$funcionarios = [['id_funcionario' => 1, 'nome' => 'Ana', 'senha_hash' => '$2y$segredo']];
verificar('json: senha_hash não sai', false, static fn () => str_contains(backup_montar_json(['funcionarios' => $funcionarios], $agora), 'senha_hash'));
verificar('json: dados e data', ['gerado_em' => '2026-11-17T15:30:12-03:00', 'tabelas' => ['funcionarios' => [['id_funcionario' => 1, 'nome' => 'Ana']]]],
    static fn () => json_decode(backup_montar_json(['funcionarios' => $funcionarios], $agora), true));
verificar(
    'csv: BOM, separador ";", CRLF e sem senha_hash',
    "\u{FEFF}id_funcionario;nome\r\n1;Ana\r\n",
    static fn () => backup_montar_csv(['id_funcionario', 'nome', 'senha_hash'], $funcionarios)
);
verificar('csv: tabela vazia tem cabeçalho', "\u{FEFF}id_mesa\r\n", static fn () => backup_montar_csv(['id_mesa'], []));
verificar('csv: null vira célula vazia', '', static fn () => backup_celula_csv(null));
verificar('csv: ponto e vírgula e aspas', '"a;b ""c"""', static fn () => backup_celula_csv('a;b "c"'));
verificar('csv: quebra de linha fica entre aspas', "\"a\nb\"", static fn () => backup_celula_csv("a\nb"));
verificar('csv: fórmula vira texto', "'=SOMA(A1:A9)", static fn () => backup_celula_csv('=SOMA(A1:A9)'));
verificar('csv: @ e + viram texto', ["'@SOMA", "'+1+1"], static fn () => [backup_celula_csv('@SOMA'), backup_celula_csv('+1+1')]);
verificar('csv: número negativo fica como está', '-5.00', static fn () => backup_celula_csv('-5.00'));
verificar('csv: texto começando com hífen vira texto', "'-sem cebola", static fn () => backup_celula_csv('-sem cebola'));

// --- Resumo -----------------------------------------------------------------
echo "\n";
echo $falhas === 0
    ? "Tudo certo: {$total} verificações passaram.\n"
    : "{$falhas} de {$total} verificações falharam.\n";

exit($falhas === 0 ? 0 : 1);
