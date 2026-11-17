<?php
// Módulo backup — regras puras (RNF04): montar o arquivo SQL, o JSON e a planilha (CSV)
// a partir das linhas já lidas do banco. Sem HTTP e sem SQL de banco aqui.
// Prefixo das funções: backup_.

declare(strict_types=1);

/** Linhas por INSERT no arquivo SQL: arquivos menores que um INSERT por linha e sem estourar max_allowed_packet. */
const BACKUP_LINHAS_POR_INSERT = 200;

/** Colunas que nunca saem na exportação (JSON e planilha). O backup SQL leva tudo, para poder restaurar. */
const BACKUP_COLUNAS_SIGILOSAS = ['senha_hash'];

/** Formatos aceitos e a extensão do arquivo de cada um. */
const BACKUP_EXTENSOES = ['sql' => 'sql', 'json' => 'json', 'planilha' => 'csv'];

/**
 * Nome do arquivo baixado. Ex.: "tudonamesa-2026-11-17_1530.sql" ou
 * "tudonamesa-pagamentos-2026-11-17_1530.csv" (planilha de uma tabela).
 */
function backup_nome_arquivo(string $formato, DateTimeInterface $agora, ?string $tabela = null): string
{
    $partes = ['tudonamesa'];
    if ($tabela !== null) {
        $partes[] = $tabela;
    }
    $partes[] = $agora->format('Y-m-d_Hi');
    return implode('-', $partes) . '.' . BACKUP_EXTENSOES[$formato];
}

/** Só as tabelas (sem as views, que são calculadas e voltam pelo CREATE VIEW do SQL). */
function backup_nomes_tabelas(array $objetos): array
{
    return array_column(array_values(array_filter($objetos, static fn (array $o) => $o['tipo'] === 'tabela')), 'nome');
}

/** Diz se o nome pedido é uma das tabelas existentes (o nome vai no SQL como identificador). */
function backup_tabela_valida(string $tabela, array $tabelas): bool
{
    return in_array($tabela, $tabelas, true);
}

/** Identificador entre crases, com a crase interna duplicada (como o MariaDB exige). */
function backup_identificador(string $nome): string
{
    return '`' . str_replace('`', '``', $nome) . '`';
}

/**
 * Valor como literal SQL. null vira NULL, números ficam sem aspas e textos são escapados
 * do mesmo jeito que o mariadb-dump (com NO_BACKSLASH_ESCAPES desligado, o padrão).
 */
function backup_valor_sql(mixed $valor): string
{
    if ($valor === null) {
        return 'NULL';
    }
    if (is_int($valor) || is_float($valor)) {
        return (string) $valor;
    }
    $escapado = strtr((string) $valor, [
        '\\'   => '\\\\',
        "\0"   => '\\0',
        "\n"   => '\\n',
        "\r"   => '\\r',
        "'"    => "\\'",
        '"'    => '\\"',
        "\x1a" => '\\Z',
    ]);
    return "'" . $escapado . "'";
}

/** INSERTs de uma tabela, com BACKUP_LINHAS_POR_INSERT linhas em cada. '' se a tabela estiver vazia. */
function backup_inserts_sql(string $tabela, array $linhas): string
{
    if ($linhas === []) {
        return '';
    }
    $colunas = implode(', ', array_map('backup_identificador', array_keys($linhas[0])));
    $sql = '';
    foreach (array_chunk($linhas, BACKUP_LINHAS_POR_INSERT) as $bloco) {
        $valores = array_map(
            static fn (array $linha) => '(' . implode(', ', array_map('backup_valor_sql', $linha)) . ')',
            $bloco
        );
        $sql .= 'INSERT INTO ' . backup_identificador($tabela) . " ({$colunas}) VALUES\n"
            . implode(",\n", $valores) . ";\n";
    }
    return $sql;
}

/**
 * Tira o DEFINER do CREATE VIEW: a view restaurada passa a pertencer a quem restaurou,
 * e o backup funciona num banco com outro usuário.
 */
function backup_sem_definer(string $ddl): string
{
    return preg_replace('/\s+DEFINER=`(?:[^`]|``)*`@`(?:[^`]|``)*`/', '', $ddl);
}

/**
 * Arquivo SQL completo. $tabelas: [['nome', 'ddl', 'linhas']]; $views: [['nome', 'ddl']].
 * As views vêm depois das tabelas porque dependem delas; as chaves estrangeiras ficam
 * desligadas durante a restauração, então a ordem das tabelas não importa.
 */
function backup_montar_sql(array $tabelas, array $views, string $banco, DateTimeInterface $agora): string
{
    $sql = "-- Backup do TudoNaMesa (RNF04)\n"
        . "-- Banco: {$banco}\n"
        . '-- Gerado em: ' . $agora->format('d/m/Y H:i:s') . "\n"
        . "-- Restaurar (APAGA os dados atuais): mariadb -u USUARIO -p {$banco} < ARQUIVO.sql\n\n"
        . "SET NAMES utf8mb4;\n"
        . "SET FOREIGN_KEY_CHECKS = 0;\n"
        . "SET UNIQUE_CHECKS = 0;\n"
        . "SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';\n\n";

    foreach ($views as $view) {
        // A view sai antes das tabelas e volta no fim: DROP TABLE não apaga view com o mesmo nome.
        $sql .= 'DROP VIEW IF EXISTS ' . backup_identificador($view['nome']) . ";\n";
    }
    foreach ($tabelas as $tabela) {
        $nome = backup_identificador($tabela['nome']);
        $sql .= "\n-- Tabela {$tabela['nome']}\n"
            . "DROP TABLE IF EXISTS {$nome};\n"
            . $tabela['ddl'] . ";\n"
            . backup_inserts_sql($tabela['nome'], $tabela['linhas']);
    }
    foreach ($views as $view) {
        $sql .= "\n-- View {$view['nome']}\n" . backup_sem_definer($view['ddl']) . ";\n";
    }

    return $sql . "\nSET FOREIGN_KEY_CHECKS = 1;\nSET UNIQUE_CHECKS = 1;\n";
}

/** Linhas sem as colunas sigilosas (BACKUP_COLUNAS_SIGILOSAS). */
function backup_sem_sigilosas(array $linhas): array
{
    $sigilosas = array_flip(BACKUP_COLUNAS_SIGILOSAS);
    return array_map(static fn (array $linha) => array_diff_key($linha, $sigilosas), $linhas);
}

/** Exportação em JSON: {"gerado_em": "...", "tabelas": {"nome": [linhas]}}. $tabelas: ['nome' => linhas]. */
function backup_montar_json(array $tabelas, DateTimeInterface $agora): string
{
    $saida = ['gerado_em' => $agora->format(DATE_ATOM), 'tabelas' => []];
    foreach ($tabelas as $nome => $linhas) {
        $saida['tabelas'][$nome] = backup_sem_sigilosas($linhas);
    }
    return json_encode(
        $saida,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR
    );
}

/**
 * Uma célula do CSV. Texto que começa com = + - @ (ou tab/enter) ganha um apóstrofo
 * na frente, para a planilha não executá-lo como fórmula (injeção de CSV).
 * Números (inclusive negativos, como "-5.00") ficam como estão.
 */
function backup_celula_csv(mixed $valor): string
{
    if ($valor === null) {
        return '';
    }
    $texto = (string) $valor;
    if ($texto !== '' && !is_numeric($texto) && strpbrk($texto[0], "=+-@\t\r") !== false) {
        $texto = "'" . $texto;
    }
    if (strpbrk($texto, ";\"\n\r") !== false) {
        $texto = '"' . str_replace('"', '""', $texto) . '"';
    }
    return $texto;
}

/**
 * Planilha (CSV) de uma tabela, no formato que o Excel e o LibreOffice em português abrem
 * com dois cliques: separador ";", BOM do UTF-8 e quebra de linha CRLF.
 * $colunas vem à parte para a planilha de uma tabela vazia ainda ter o cabeçalho.
 */
function backup_montar_csv(array $colunas, array $linhas): string
{
    $colunas = array_values(array_diff($colunas, BACKUP_COLUNAS_SIGILOSAS));
    $csv = "\u{FEFF}" . implode(';', array_map('backup_celula_csv', $colunas)) . "\r\n";
    foreach ($linhas as $linha) {
        $csv .= implode(';', array_map(static fn ($coluna) => backup_celula_csv($linha[$coluna] ?? null), $colunas)) . "\r\n";
    }
    return $csv;
}
