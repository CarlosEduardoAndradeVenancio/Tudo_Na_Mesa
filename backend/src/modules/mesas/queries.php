<?php
// Módulo mesas — SQL. Só acesso a dados, sem regra de negócio.
// HU13 (cadastrar e inativar mesas), RF10 (situação livre/ocupada/reservada/inativa lida de vw_situacao_mesas).
// Prefixo das funções: mesas_.

declare(strict_types=1);

/** Todas as mesas com a situação calculada pela view, em ordem de número. */
function mesas_buscar_todas(): array
{
    return consultar(
        'SELECT id_mesa, numero, capacidade, situacao
           FROM vw_situacao_mesas
          ORDER BY numero'
    );
}

/** Uma mesa com a situação, ou null se não existir. */
function mesas_buscar_por_id(int $idMesa): ?array
{
    return consultar_um(
        'SELECT id_mesa, numero, capacidade, situacao
           FROM vw_situacao_mesas
          WHERE id_mesa = ?',
        [$idMesa]
    );
}

/** Cadastra a mesa (ativa) e devolve o id gerado. */
function mesas_inserir(int $numero, int $capacidade): int
{
    executar(
        'INSERT INTO mesas (numero, capacidade, ativa) VALUES (?, ?, TRUE)',
        [$numero, $capacidade]
    );
    return ultimo_id();
}

/** Grava número, capacidade e se a mesa está ativa. */
function mesas_salvar(int $idMesa, int $numero, int $capacidade, bool $ativa): void
{
    executar(
        'UPDATE mesas SET numero = ?, capacidade = ?, ativa = ? WHERE id_mesa = ?',
        [$numero, $capacidade, (int) $ativa, $idMesa] // bool vinculado como string viraria ''
    );
}
