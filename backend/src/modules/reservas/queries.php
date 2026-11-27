<?php
// Módulo reservas — SQL. Só acesso a dados, sem regra de negócio.
// HU03: reservas e o vínculo com as mesas (reserva_mesas). RN05: a mesa é travada (FOR UPDATE)
// dentro da transação antes de procurar conflito e inserir, para dois caixas não reservarem juntos.
// Prefixo das funções: reservas_.

declare(strict_types=1);

/** Campos de uma reserva com a mesa (uma linha por mesa da reserva). */
const RESERVAS_SELECT = 'SELECT r.id_reserva, r.nome_cliente, r.inicio_em, r.fim_em, r.quantidade_pessoas,
                                r.criado_em, m.id_mesa, m.numero AS numero_mesa
                           FROM reservas r
                           JOIN reserva_mesas rm ON rm.id_reserva = r.id_reserva
                           JOIN mesas m ON m.id_mesa = rm.id_mesa';

/** Trava as mesas até o fim da transação (RN05), na ordem do id (evita deadlock entre dois caixas). */
function reservas_travar_mesas(array $idsMesas): array
{
    $marcadores = implode(', ', array_fill(0, count($idsMesas), '?'));
    $linhas = consultar(
        "SELECT id_mesa, numero, capacidade, ativa FROM mesas WHERE id_mesa IN ({$marcadores}) ORDER BY id_mesa FOR UPDATE",
        $idsMesas
    );
    return array_map(static fn (array $mesa): array => [
        'id_mesa'    => (int) $mesa['id_mesa'],
        'numero'     => (int) $mesa['numero'],
        'capacidade' => (int) $mesa['capacidade'],
        'ativa'      => (bool) $mesa['ativa'],
    ], $linhas);
}

/** Primeira reserva de alguma das mesas que se sobrepõe ao período (RN05), com a mesa em conflito, ou null. */
function reservas_buscar_conflito(array $idsMesas, string $inicio, string $fim): ?array
{
    $marcadores = implode(', ', array_fill(0, count($idsMesas), '?'));
    return consultar_um(
        RESERVAS_SELECT . " WHERE rm.id_mesa IN ({$marcadores}) AND ? < r.fim_em AND ? > r.inicio_em
                            ORDER BY r.inicio_em, m.numero LIMIT 1",
        [...$idsMesas, $inicio, $fim]
    );
}

/** Grava a reserva e o vínculo com cada mesa. Usar dentro de transacao(). Devolve o id. */
function reservas_inserir(array $idsMesas, string $cliente, string $inicio, string $fim, int $pessoas): int
{
    executar(
        'INSERT INTO reservas (nome_cliente, inicio_em, fim_em, quantidade_pessoas) VALUES (?, ?, ?, ?)',
        [$cliente, $inicio, $fim, $pessoas]
    );
    $idReserva = ultimo_id();
    foreach ($idsMesas as $idMesa) {
        executar('INSERT INTO reserva_mesas (id_reserva, id_mesa) VALUES (?, ?)', [$idReserva, $idMesa]);
    }
    return $idReserva;
}

/** Reservas que tocam o dia (AAAA-MM-DD): começam antes do fim do dia e terminam depois do começo. */
function reservas_buscar_do_dia(string $data): array
{
    return consultar(
        RESERVAS_SELECT . ' WHERE r.inicio_em < ? + INTERVAL 1 DAY AND r.fim_em > ?
                            ORDER BY r.inicio_em, r.id_reserva, m.numero',
        [$data, $data]
    );
}

/** Linhas da reserva (uma por mesa, em ordem de número); [] se não existe. */
function reservas_buscar_por_id(int $idReserva): array
{
    return consultar(RESERVAS_SELECT . ' WHERE r.id_reserva = ? ORDER BY m.numero', [$idReserva]);
}

/** Desistência: a reserva é excluída (o ON DELETE CASCADE remove reserva_mesas). */
function reservas_excluir(int $idReserva): int
{
    return executar('DELETE FROM reservas WHERE id_reserva = ?', [$idReserva]);
}
