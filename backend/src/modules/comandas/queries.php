<?php
// Módulo comandas — SQL. Só acesso a dados, sem regra de negócio.
// HU04 (comanda de mesa), HU10/RF08 (retirada/balcão).
// Prefixo das funções: comandas_.

declare(strict_types=1);

/** Colunas comuns da listagem e do detalhe. */
const COMANDAS_SELECT = '
    SELECT c.id_comanda, c.numero, c.tipo, c.id_mesa, m.numero AS numero_mesa, c.nome_cliente, c.status,
           c.aberta_em, c.encerrada_em, CONCAT_WS(CHAR(32), f.nome, f.sobrenome) AS aberta_por,
           c.motivo_cancelamento, CONCAT_WS(CHAR(32), fc.nome, fc.sobrenome) AS cancelada_por
      FROM comandas c
      LEFT JOIN mesas m ON m.id_mesa = c.id_mesa
      JOIN funcionarios f ON f.id_funcionario = c.id_func_abertura
      LEFT JOIN funcionarios fc ON fc.id_funcionario = c.id_func_cancelamento';

/** Comandas com o status pedido, na ordem RN01/CA04: número da comanda, do menor para o maior. */
function comandas_buscar_por_status(string $status): array
{
    return consultar(
        COMANDAS_SELECT . '
         WHERE c.status = ?
         ORDER BY c.numero, c.id_comanda',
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
    return consultar_um('SELECT id_mesa, numero, ativa FROM mesas WHERE id_mesa = ? FOR UPDATE', [$idMesa]);
}

/**
 * Reservas da mesa que ainda não terminaram e começam nas próximas 24 h, em ordem de início (RN07:
 * a regra decide qual bloqueia). Chamar depois de comandas_travar_mesa, dentro da transação.
 */
function comandas_buscar_reservas_proximas(int $idMesa, string $agora): array
{
    return consultar(
        'SELECT r.id_reserva, r.nome_cliente, r.inicio_em, r.fim_em
           FROM reservas r
           JOIN reserva_mesas rm ON rm.id_reserva = r.id_reserva
          WHERE rm.id_mesa = ? AND r.fim_em > ? AND r.inicio_em < ? + INTERVAL 1 DAY
          ORDER BY r.inicio_em',
        [$idMesa, $agora, $agora]
    );
}

/** Trava a comanda até o fim da transação (edição e cancelamento). Null se não existe. */
function comandas_travar(int $idComanda): ?array
{
    return consultar_um(
        'SELECT id_comanda, numero, tipo, id_mesa, nome_cliente, status FROM comandas WHERE id_comanda = ? FOR UPDATE',
        [$idComanda]
    );
}

/** Pedidos da comanda que ainda valem (não cancelados). */
function comandas_contar_pedidos_validos(int $idComanda): int
{
    $linha = consultar_um(
        "SELECT COUNT(*) AS total FROM pedidos WHERE id_comanda = ? AND status <> 'cancelado'",
        [$idComanda]
    );
    return (int) $linha['total'];
}

/** RF04: número, cliente e mesa (NULL na retirada) da comanda aberta. */
function comandas_atualizar(int $idComanda, int $numero, ?int $idMesa, string $cliente): void
{
    executar(
        'UPDATE comandas SET numero = ?, id_mesa = ?, nome_cliente = ? WHERE id_comanda = ?',
        [$numero, $idMesa, $cliente, $idComanda]
    );
}

function comandas_marcar_cancelada(int $idComanda, int $idFuncionario, string $motivo): void
{
    executar(
        "UPDATE comandas
            SET status = 'cancelada', encerrada_em = NOW(), id_func_cancelamento = ?, motivo_cancelamento = ?
          WHERE id_comanda = ?",
        [$idFuncionario, $motivo, $idComanda]
    );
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
