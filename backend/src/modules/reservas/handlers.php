<?php
// Módulo reservas — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU03 (RF03/CA03, RN05): registrar, consultar e excluir (desistência) reservas de mesa.
// Só caixa e administrador registram e excluem; o garçom só consulta (o roteador confere). Não há tela própria: a tela de mesas
// (frontend/features/mesas) é quem chama estas rotas.
// Prefixo das funções: reservas_.

declare(strict_types=1);

/**
 * Agrupa as linhas do SELECT (uma por mesa) em reservas, na ordem em que chegaram, com tipos certos
 * para o JSON; datas como "AAAA-MM-DDTHH:MM:SS" e "mesas" = [{id_mesa, numero}] em ordem de número.
 */
function reservas_formatar(array $linhas): array
{
    $reservas = [];
    foreach ($linhas as $linha) {
        $id = (int) $linha['id_reserva'];
        $reservas[$id] ??= [
            'id_reserva'         => $id,
            'nome_cliente'       => $linha['nome_cliente'],
            'inicio_em'          => str_replace(' ', 'T', $linha['inicio_em']),
            'fim_em'             => str_replace(' ', 'T', $linha['fim_em']),
            'quantidade_pessoas' => (int) $linha['quantidade_pessoas'],
            'mesas'              => [],
        ];
        $reservas[$id]['mesas'][] = ['id_mesa' => (int) $linha['id_mesa'], 'numero' => (int) $linha['numero_mesa']];
    }
    foreach ($reservas as &$reserva) {
        usort($reserva['mesas'], static fn (array $a, array $b): int => $a['numero'] <=> $b['numero']);
    }
    return array_values($reservas);
}

/** GET /reservas?data=AAAA-MM-DD (padrão: hoje) — reservas que tocam o dia, por horário. */
function reservas_listar(array $params): void
{
    $data = trim((string) ($_GET['data'] ?? date('Y-m-d')));
    $problema = reservas_validar_data($data);
    if ($problema !== null) {
        erro(422, $problema);
    }

    resposta_json([
        'data'     => $data,
        'reservas' => reservas_formatar(reservas_buscar_do_dia($data)),
    ]);
}

/**
 * POST /reservas
 *   {"id_mesas": [3, 4], "nome_cliente": "Ana", "inicio_em": "2026-11-10T20:00",
 *    "fim_em": "2026-11-10T22:00", "quantidade_pessoas": 10}
 * Uma reserva pode ter várias mesas (grupos grandes); as pessoas não passam da soma das capacidades.
 * 409 se alguma das mesas já tem reserva no mesmo intervalo (RN05).
 */
function reservas_registrar(array $params): void
{
    $dados    = entrada_json();
    $idsMesas = reservas_ids_mesas($dados['id_mesas'] ?? null);
    $cliente = trim(campo_texto($dados, 'nome_cliente'));
    $inicio  = reservas_normalizar_data_hora($dados['inicio_em'] ?? null);
    $fim     = reservas_normalizar_data_hora($dados['fim_em'] ?? null);
    $pessoas = reservas_para_inteiro($dados['quantidade_pessoas'] ?? null);

    $problema = reservas_validar($idsMesas, $cliente, $inicio, $fim, $pessoas, date('Y-m-d H:i:s'));
    if ($problema !== null) {
        erro(422, $problema);
    }

    $id = transacao(static function () use ($idsMesas, $cliente, $inicio, $fim, $pessoas): int {
        $mesas = reservas_travar_mesas($idsMesas);
        $problema = reservas_validar_mesas($mesas, count($idsMesas), $pessoas);
        if ($problema !== null) {
            erro(count($mesas) !== count($idsMesas) ? 404 : 422, $problema);
        }

        $conflito = reservas_buscar_conflito($idsMesas, $inicio, $fim);
        if ($conflito !== null) {
            $de  = substr($conflito['inicio_em'], 11, 5);
            $ate = substr($conflito['fim_em'], 11, 5);
            $dia = implode('/', array_reverse(explode('-', substr($conflito['inicio_em'], 0, 10))));
            erro(409, "A mesa {$conflito['numero_mesa']} já está reservada em {$dia} das {$de} às {$ate} ({$conflito['nome_cliente']}).");
        }

        return reservas_inserir($idsMesas, $cliente, $inicio, $fim, $pessoas);
    });

    resposta_json(reservas_formatar(reservas_buscar_por_id($id))[0], 201);
}

/** DELETE /reservas/{id} — desistência do cliente: a reserva é excluída (com todas as mesas dela). */
function reservas_excluir_reserva(array $params): void
{
    $id = reservas_para_inteiro($params['id'] ?? null);
    if ($id === null) {
        erro(400, 'Número da reserva inválido.');
    }
    if (reservas_excluir($id) === 0) {
        erro(404, 'Reserva não encontrada.');
    }
    resposta_json(['id_reserva' => $id, 'excluida' => true]);
}
