<?php
// Módulo reservas — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU03 (RF03/CA03, RN05): registrar, consultar e excluir (desistência) reservas de mesa.
// Só caixa e administrador (o roteador confere). Não há tela própria: a tela de mesas
// (frontend/features/mesas) é quem chama estas rotas.
// Prefixo das funções: reservas_.

declare(strict_types=1);

/** Tipos certos para o JSON; datas como "AAAA-MM-DDTHH:MM:SS". */
function reservas_formatar(array $reserva): array
{
    return [
        'id_reserva'         => (int) $reserva['id_reserva'],
        'id_mesa'            => (int) $reserva['id_mesa'],
        'numero_mesa'        => (int) $reserva['numero_mesa'],
        'nome_cliente'       => $reserva['nome_cliente'],
        'inicio_em'          => str_replace(' ', 'T', $reserva['inicio_em']),
        'fim_em'             => str_replace(' ', 'T', $reserva['fim_em']),
        'quantidade_pessoas' => (int) $reserva['quantidade_pessoas'],
        'registrada_por'     => $reserva['registrada_por'],
    ];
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
        'reservas' => array_map('reservas_formatar', reservas_buscar_do_dia($data)),
    ]);
}

/**
 * POST /reservas
 *   {"id_mesa": 3, "nome_cliente": "Ana", "inicio_em": "2026-11-10T20:00",
 *    "fim_em": "2026-11-10T22:00", "quantidade_pessoas": 4}
 * 409 se a mesa já tem reserva no mesmo intervalo (RN05).
 */
function reservas_registrar(array $params): void
{
    $dados   = entrada_json();
    $idMesa  = reservas_para_inteiro($dados['id_mesa'] ?? null);
    $cliente = trim(campo_texto($dados, 'nome_cliente'));
    $inicio  = reservas_normalizar_data_hora($dados['inicio_em'] ?? null);
    $fim     = reservas_normalizar_data_hora($dados['fim_em'] ?? null);
    $pessoas = reservas_para_inteiro($dados['quantidade_pessoas'] ?? null);

    $problema = reservas_validar($idMesa, $cliente, $inicio, $fim, $pessoas, date('Y-m-d H:i:s'));
    if ($problema !== null) {
        erro(422, $problema);
    }

    $idFuncionario = usuario_logado()['id'];

    $id = transacao(static function () use ($idMesa, $cliente, $inicio, $fim, $pessoas, $idFuncionario): int {
        $mesa = reservas_travar_mesa($idMesa);
        $problema = reservas_validar_mesa($mesa, $pessoas);
        if ($problema !== null) {
            erro($mesa === null ? 404 : 422, $problema);
        }

        $conflito = reservas_buscar_conflito($idMesa, $inicio, $fim);
        if ($conflito !== null) {
            $de  = substr($conflito['inicio_em'], 11, 5);
            $ate = substr($conflito['fim_em'], 11, 5);
            $dia = implode('/', array_reverse(explode('-', substr($conflito['inicio_em'], 0, 10))));
            erro(409, "A mesa {$mesa['numero']} já está reservada em {$dia} das {$de} às {$ate} ({$conflito['nome_cliente']}).");
        }

        return reservas_inserir($idMesa, $cliente, $inicio, $fim, $pessoas, $idFuncionario);
    });

    resposta_json(reservas_formatar(reservas_buscar_por_id($id)), 201);
}

/** DELETE /reservas/{id} — desistência do cliente: a reserva é excluída. */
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
