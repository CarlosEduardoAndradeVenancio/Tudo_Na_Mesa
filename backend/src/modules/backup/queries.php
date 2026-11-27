<?php
// Módulo backup — SQL (RNF04). Só leitura: lista as tabelas e lê estrutura e linhas.
// Os nomes de tabela não podem ir como parâmetro (?), então só chegam aqui depois de
// conferidos contra backup_listar_tabelas() e vão entre crases (backup_identificador).
// Prefixo das funções: backup_.

declare(strict_types=1);

/** Tabelas e views do banco: [['nome', 'tipo' => 'tabela'|'view']], em ordem alfabética. */
function backup_listar_tabelas(): array
{
    return consultar(
        "SELECT TABLE_NAME AS nome,
                IF(TABLE_TYPE = 'VIEW', 'view', 'tabela') AS tipo
           FROM information_schema.TABLES
          WHERE TABLE_SCHEMA = DATABASE()
          ORDER BY TABLE_NAME"
    );
}

/** Nome do banco em uso (vai no cabeçalho do arquivo SQL). */
function backup_nome_banco(): string
{
    return (string) consultar_um('SELECT DATABASE() AS banco')['banco'];
}

/** CREATE TABLE da tabela, como o próprio MariaDB o escreve. */
function backup_ddl_tabela(string $tabela): string
{
    return consultar_um('SHOW CREATE TABLE ' . backup_identificador($tabela))['Create Table'];
}

/** CREATE VIEW da view, como o próprio MariaDB o escreve. */
function backup_ddl_view(string $view): string
{
    return consultar_um('SHOW CREATE VIEW ' . backup_identificador($view))['Create View'];
}

/** Colunas da tabela, na ordem do CREATE TABLE. */
function backup_colunas(string $tabela): array
{
    return array_column(
        consultar(
            'SELECT COLUMN_NAME AS nome
               FROM information_schema.COLUMNS
              WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
              ORDER BY ORDINAL_POSITION',
            [$tabela]
        ),
        'nome'
    );
}

/** Todas as linhas da tabela, em ordem da chave primária (arquivo igual a cada backup sem mudanças). */
function backup_linhas(string $tabela): array
{
    $chave = consultar(
        "SELECT COLUMN_NAME AS nome
           FROM information_schema.KEY_COLUMN_USAGE
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = 'PRIMARY'
          ORDER BY ORDINAL_POSITION",
        [$tabela]
    );
    $ordem = $chave === []
        ? ''
        : ' ORDER BY ' . implode(', ', array_map('backup_identificador', array_column($chave, 'nome')));
    return consultar('SELECT * FROM ' . backup_identificador($tabela) . $ordem);
}

/** Quantidade de linhas de cada tabela (tela de backup): ['nome' => quantidade]. */
function backup_contar_linhas(array $tabelas): array
{
    $contagem = [];
    foreach ($tabelas as $tabela) {
        $contagem[$tabela] = (int) consultar_um('SELECT COUNT(*) AS total FROM ' . backup_identificador($tabela))['total'];
    }
    return $contagem;
}
