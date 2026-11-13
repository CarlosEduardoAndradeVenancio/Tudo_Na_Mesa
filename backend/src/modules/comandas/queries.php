<?php
// Módulo comandas — SQL. Só acesso a dados, sem regra de negócio.
// HU04 (comanda de mesa), HU10/RF08 (retirada/balcão).
// Prefixo das funções: comandas_.

declare(strict_types=1);

/** Colunas comuns da listagem e do detalhe. */
const COMANDAS_SELECT = '
    SELECT c.id_comanda, c.numero, c.tipo, c.id_mesa, m.numero AS numero_mesa, c.nome_cliente, c.status,
           c.aberta_em, c.encerrada_em, CONCAT_WS(CHAR(32), f.nome, f.sobrenome) AS aberta_por
      FROM comandas c
      LEFT JOIN mesas m ON m.id_mesa = c.id_mesa
      JOIN funcionarios f ON f.id_funcionario = c.id_func_abertura';

/** Comandas com o status pedido, na ordem RN01/CA04: mesa, cliente; balcão no fim. */
function comandas_buscar_por_status(string $status): array
{
    return consultar(
        COMANDAS_SELECT . '
         WHERE c.status = ?
         ORDER BY c.id_mesa IS NULL, m.numero, c.nome_cliente, c.numero',
        [$status]
    );
}

function comandas_buscar_por_id(int $idComanda): ?array
{
    return consultar_um(COMANDAS_SELECT . ' WHERE c.id_comanda = ?', [$idComanda]);
}

/**
 * Trava a linha da mesa até o fim da transação (FOR UPDATE), para que ninguém a inative
 * entre a conferência e o INSERT. Usar só dentro de transacao(). Null se não existe.
 */
function comandas_travar_mesa(int $idMesa): ?array
{
    return consultar_um('SELECT id_mesa, ativa FROM mesas WHERE id_mesa = ? FOR UPDATE', [$idMesa]);
}

function comandas_inserir_mesa(int $numero, int $idMesa, string $cliente, int $idFuncionario): int
{
    executar(
        "INSERT INTO comandas (numero, tipo, id_mesa, nome_cliente, id_func_abertura) VALUES (?, 'mesa', ?, ?, ?)",
        [$numero, $idMesa, $cliente, $idFuncionario]
    );
    return ultimo_id();
}

function comandas_inserir_retirada(int $numero, string $cliente, int $idFuncionario): int
{
    executar(
        "INSERT INTO comandas (numero, tipo, id_mesa, nome_cliente, id_func_abertura) VALUES (?, 'retirada', NULL, ?, ?)",
        [$numero, $cliente, $idFuncionario]
    );
    return ultimo_id();
}
