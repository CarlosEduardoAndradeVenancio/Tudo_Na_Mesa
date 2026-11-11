<?php
// Módulo reservas — SQL. Só acesso a dados, sem regra de negócio.
// HU03: reservas e o vínculo com as mesas (reserva_mesas). RN05: a mesa é travada (FOR UPDATE)
// dentro da transação antes de procurar conflito e inserir, para dois caixas não reservarem juntos.
// Prefixo das funções: reservas_.

declare(strict_types=1);

/** Campos de uma reserva com a mesa e quem registrou (uma linha por mesa da reserva). */
const RESERVAS_SELECT = 'SELECT r.id_reserva, r.nome_cliente, r.inicio_em, r.fim_em, r.quantidade_pessoas,
                                r.criado_em, f.nome AS registrada_por, m.id_mesa, m.numero AS numero_mesa
                           FROM reservas r
                           JOIN reserva_mesas rm ON rm.id_reserva = r.id_reserva
                           JOIN mesas m ON m.id_mesa = rm.id_mesa
                           JOIN funcionarios f ON f.id_funcionario = r.id_funcionario';

/** Trava a mesa até o fim da transação (RN05). */
function reservas_travar_mesa(int $idMesa): ?array
{
    $mesa = consultar_um('SELECT id_mesa, numero, capacidade, ativa FROM mesas WHERE id_mesa = ? FOR UPDATE', [$idMesa]);
    if ($mesa === null) {
        return null;
    }
    return [
        'id_mesa'    => (int) $mesa['id_mesa'],
        'numero'     => (int) $mesa['numero'],
        'capacidade' => (int) $mesa['capacidade'],
        'ativa'      => (bool) $mesa['ativa'],
    ];
}

/** Primeira reserva da mesa que se sobrepõe ao período (RN05), ou null. */
function reservas_buscar_conflito(int $idMesa, string $inicio, string $fim): ?array
{
    return consultar_um(
        RESERVAS_SELECT . ' WHERE rm.id_mesa = ? AND ? < r.fim_em AND ? > r.inicio_em
                            ORDER BY r.inicio_em LIMIT 1',
        [$idMesa, $inicio, $fim]
    );
}

/** Grava a reserva e o vínculo com a mesa. Usar dentro de transacao(). Devolve o id. */
function reservas_inserir(int $idMesa, string $cliente, string $inicio, string $fim, int $pessoas, int $idFuncionario): int
{
    executar(
        'INSERT INTO reservas (nome_cliente, inicio_em, fim_em, quantidade_pessoas, id_funcionario) VALUES (?, ?, ?, ?, ?)',
        [$cliente, $inicio, $fim, $pessoas, $idFuncionario]
    );
    $idReserva = ultimo_id();
    executar('INSERT INTO reserva_mesas (id_reserva, id_mesa) VALUES (?, ?)', [$idReserva, $idMesa]);
    return $idReserva;
}

/** Reservas que tocam o dia (AAAA-MM-DD): começam antes do fim do dia e terminam depois do começo. */
function reservas_buscar_do_dia(string $data): array
{
    return consultar(
        RESERVAS_SELECT . ' WHERE r.inicio_em < ? + INTERVAL 1 DAY AND r.fim_em > ?
                            ORDER BY r.inicio_em, m.numero',
        [$data, $data]
    );
}

function reservas_buscar_por_id(int $idReserva): ?array
{
    return consultar_um(RESERVAS_SELECT . ' WHERE r.id_reserva = ?', [$idReserva]);
}

/** Desistência: a reserva é excluída (o ON DELETE CASCADE remove reserva_mesas). */
function reservas_excluir(int $idReserva): int
{
    return executar('DELETE FROM reservas WHERE id_reserva = ?', [$idReserva]);
}
