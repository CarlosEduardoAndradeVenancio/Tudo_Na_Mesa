<?php
// Módulo backup — HTTP (RNF04): o administrador baixa uma cópia do banco em SQL (para
// restaurar) e exporta os dados em JSON ou planilha (CSV, uma tabela por arquivo).
// O backup diário automático é o scripts/backup.sh (cron do servidor), não esta rota.
//
// Tudo é lido dentro de uma transação: o InnoDB mostra o banco como estava na primeira
// leitura, então um pagamento feito durante o backup não sai pela metade (comanda
// encerrada sem o pagamento, por exemplo).
// Prefixo das funções: backup_.

declare(strict_types=1);

/** GET /backup/tabelas — tabelas que podem ser exportadas e quantas linhas cada uma tem. */
function backup_listar(array $params): void
{
    $contagem = transacao(static fn () => backup_contar_linhas(backup_nomes_tabelas(backup_listar_tabelas())));
    $lista = [];
    foreach ($contagem as $nome => $linhas) {
        $lista[] = ['nome' => $nome, 'linhas' => $linhas];
    }
    resposta_json($lista);
}

/** GET /backup/sql — cópia completa do banco (estrutura + dados, inclusive senha_hash) para restaurar. */
function backup_baixar_sql(array $params): void
{
    $agora = new DateTimeImmutable();
    $sql = transacao(static function () use ($agora) {
        $tabelas = [];
        $views = [];
        foreach (backup_listar_tabelas() as $objeto) {
            if ($objeto['tipo'] === 'view') {
                $views[] = ['nome' => $objeto['nome'], 'ddl' => backup_ddl_view($objeto['nome'])];
            } else {
                $tabelas[] = [
                    'nome'   => $objeto['nome'],
                    'ddl'    => backup_ddl_tabela($objeto['nome']),
                    'linhas' => backup_linhas($objeto['nome']),
                ];
            }
        }
        return backup_montar_sql($tabelas, $views, backup_nome_banco(), $agora);
    });
    resposta_arquivo($sql, 'application/sql', backup_nome_arquivo('sql', $agora));
}

/** GET /backup/json — todas as tabelas num JSON, sem as colunas sigilosas. */
function backup_baixar_json(array $params): void
{
    $agora = new DateTimeImmutable();
    $json = transacao(static function () use ($agora) {
        $tabelas = [];
        foreach (backup_nomes_tabelas(backup_listar_tabelas()) as $nome) {
            $tabelas[$nome] = backup_linhas($nome);
        }
        return backup_montar_json($tabelas, $agora);
    });
    resposta_arquivo($json, 'application/json', backup_nome_arquivo('json', $agora));
}

/** GET /backup/planilha/{tabela} — uma tabela em CSV (abre no Excel/LibreOffice), sem as colunas sigilosas. */
function backup_baixar_planilha(array $params): void
{
    $tabela = $params['tabela'];
    $agora = new DateTimeImmutable();
    $csv = transacao(static function () use ($tabela) {
        if (!backup_tabela_valida($tabela, backup_nomes_tabelas(backup_listar_tabelas()))) {
            erro(404, 'Tabela não encontrada.');
        }
        return backup_montar_csv(backup_colunas($tabela), backup_linhas($tabela));
    });
    resposta_arquivo($csv, 'text/csv', backup_nome_arquivo('planilha', $agora, $tabela));
}
