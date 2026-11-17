<?php
// Módulo comandas — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU04 (abrir comanda de mesa), HU10/RF08 (comanda de retirada/balcão, só caixa — rota própria),
// RF04/CA04 (editar a comanda aberta; trocar a mesa é a transferência) e cancelamento com motivo.
// A situação "ocupada" da mesa não é gravada: vw_situacao_mesas a deriva das comandas abertas.
// Prefixo das funções: comandas_.

declare(strict_types=1);

/** Tipos certos para o JSON; datas em ISO 8601 (2026-11-07T19:30:00). */
function comandas_formatar(array $comanda): array
{
    $iso = static fn (?string $data) => $data === null ? null : str_replace(' ', 'T', $data);

    return [
        'id_comanda'   => (int) $comanda['id_comanda'],
        'numero'       => (int) $comanda['numero'],
        'aberta_por'   => $comanda['aberta_por'],
        'tipo'         => $comanda['tipo'],
        'id_mesa'      => $comanda['id_mesa'] === null ? null : (int) $comanda['id_mesa'],
        'numero_mesa'  => $comanda['numero_mesa'] === null ? null : (int) $comanda['numero_mesa'],
        'nome_cliente' => $comanda['nome_cliente'],
        'status'       => $comanda['status'],
        'aberta_em'    => $iso($comanda['aberta_em']),
        'encerrada_em' => $iso($comanda['encerrada_em']),
        'motivo_cancelamento' => $comanda['motivo_cancelamento'],
        'cancelada_por'       => $comanda['motivo_cancelamento'] === null ? null : $comanda['cancelada_por'],
    ];
}

/**
 * Dentro da transação: trava a mesa e confere se ela pode receber uma comanda nova (ativa, RN04, e
 * sem reserva começando em até 1 hora ou acontecendo agora, RN07). $daReserva: o funcionário confirmou
 * que as pessoas são as da reserva. Responde 422/409 e não volta se não puder.
 */
function comandas_conferir_mesa(int $idMesa, bool $daReserva): void
{
    $mesa = comandas_travar_mesa($idMesa);
    $problema = comandas_validar_mesa($mesa);
    if ($problema !== null) {
        erro(422, $problema); // seguro dentro da transação: nada foi confirmado
    }
    if ($daReserva) {
        return;
    }
    $agora = date('Y-m-d H:i:s');
    $reserva = comandas_reserva_que_bloqueia(comandas_buscar_reservas_proximas($idMesa, $agora), $agora);
    if ($reserva !== null) {
        // A tela pergunta se são as pessoas da reserva e reenvia com "da_reserva": true.
        erro(409, comandas_mensagem_mesa_reservada((int) $mesa['numero'], $reserva), 'mesa_reservada');
    }
}

/** "da_reserva": true confirma que as pessoas são as da reserva (RN07). */
function comandas_ler_da_reserva(array $dados): bool
{
    return ($dados['da_reserva'] ?? false) === true;
}

function comandas_listar(array $params): void
{
    $status = trim((string) ($_GET['status'] ?? 'aberta'));

    $problema = comandas_validar_status_filtro($status);
    if ($problema !== null) {
        erro(422, $problema);
    }

    resposta_json(['comandas' => array_map('comandas_formatar', comandas_buscar_por_status($status))]);
}

function comandas_buscar(array $params): void
{
    $id = comandas_para_id($params['id'] ?? null);
    if ($id === null) {
        erro(400, 'Número da comanda inválido.');
    }

    $comanda = comandas_buscar_por_id($id);
    if ($comanda === null) {
        erro(404, 'Comanda não encontrada.');
    }

    // Os pedidos vêm de GET /comandas/{id}/pedidos (módulo pedidos).
    resposta_json(comandas_formatar($comanda));
}

/** Comanda de mesa: {"numero": 7, "id_mesa": 3, "nome_cliente": "Ana", "da_reserva"?: true}. Garçom e caixa. */
function comandas_abrir(array $params): void
{
    $dados   = entrada_json();
    $cliente = trim(campo_texto($dados, 'nome_cliente'));
    $numero  = comandas_para_numero($dados['numero'] ?? null);
    $idMesa  = comandas_para_id($dados['id_mesa'] ?? null);

    $problema = comandas_validar_cliente($cliente);
    if ($problema !== null) {
        erro(422, $problema);
    }
    if ($idMesa === null) {
        erro(422, 'Escolha a mesa da comanda.');
    }
    if ($numero === null) {
        erro(422, 'Informe um número de comanda válido entre 1 e 65535.');
    }

    $idFuncionario = usuario_logado()['id'];
    $daReserva = comandas_ler_da_reserva($dados);

    try {
        $id = transacao(static function () use ($numero, $idMesa, $cliente, $idFuncionario, $daReserva): int {
            comandas_conferir_mesa($idMesa, $daReserva);
            return comandas_inserir_mesa($numero, $idMesa, $cliente, $idFuncionario);
        });
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_comandas_numero_aberta')) {
            erro(409, "Já existe uma comanda aberta com o número {$numero}.");
        }
        throw $e;
    }

    resposta_json(comandas_formatar(comandas_buscar_por_id($id)), 201);
}

/** Comanda de retirada/balcão (RF08): {"numero": 7, "nome_cliente": "Ana"}. Só caixa. */
function comandas_abrir_retirada(array $params): void
{
    $dados = entrada_json();
    $cliente = trim(campo_texto($dados, 'nome_cliente'));
    $numero = comandas_para_numero($dados['numero'] ?? null);

    $problema = comandas_validar_cliente($cliente);
    if ($problema !== null) {
        erro(422, $problema);
    }
    if ($numero === null) {
        erro(422, 'Informe um número de comanda válido entre 1 e 65535.');
    }

    try {
        $id = comandas_inserir_retirada($numero, $cliente, usuario_logado()['id']);
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_comandas_numero_aberta')) {
            erro(409, "Já existe uma comanda aberta com o número {$numero}.");
        }
        throw $e;
    }

    resposta_json(comandas_formatar(comandas_buscar_por_id($id)), 201);
}

/**
 * RF04/CA04: editar a comanda aberta. {"numero": 7, "nome_cliente": "Ana", "id_mesa": 3, "da_reserva"?: true}.
 * Na de retirada, "id_mesa" é ignorado. Trocar a mesa é a transferência: a mesa nova passa pelas mesmas
 * conferências da abertura (ativa, RN07). Garçom e caixa.
 */
function comandas_editar(array $params): void
{
    $id = comandas_para_id($params['id'] ?? null);
    if ($id === null) {
        erro(400, 'Número da comanda inválido.');
    }

    $dados   = entrada_json();
    $cliente = trim(campo_texto($dados, 'nome_cliente'));
    $numero  = comandas_para_numero($dados['numero'] ?? null);

    $problema = comandas_validar_cliente($cliente);
    if ($problema !== null) {
        erro(422, $problema);
    }
    if ($numero === null) {
        erro(422, 'Informe um número de comanda válido entre 1 e 65535.');
    }
    $daReserva = comandas_ler_da_reserva($dados);

    try {
        transacao(static function () use ($id, $dados, $numero, $cliente, $daReserva): void {
            $comanda = comandas_travar($id);
            if ($comanda === null) {
                erro(404, 'Comanda não encontrada.');
            }
            $problema = comandas_validar_aberta($comanda['status']);
            if ($problema !== null) {
                erro(409, $problema);
            }

            $idMesa = null;
            if ($comanda['tipo'] === 'mesa') {
                $idMesa = comandas_para_id($dados['id_mesa'] ?? null);
                if ($idMesa === null) {
                    erro(422, 'Escolha a mesa da comanda.');
                }
                if ($idMesa !== (int) $comanda['id_mesa']) {
                    comandas_conferir_mesa($idMesa, $daReserva); // transferência
                }
            }
            comandas_atualizar($id, $numero, $idMesa, $cliente);
        });
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_comandas_numero_aberta')) {
            erro(409, "Já existe uma comanda aberta com o número {$numero}.");
        }
        throw $e;
    }

    resposta_json(comandas_formatar(comandas_buscar_por_id($id)));
}

/**
 * Cancela a comanda aberta sem pedido válido (aberta por engano ou sem consumo): {"motivo": "..."}.
 * Nada é apagado; a mesa é liberada e o número volta a ficar disponível. Garçom e caixa.
 */
function comandas_cancelar(array $params): void
{
    $id = comandas_para_id($params['id'] ?? null);
    if ($id === null) {
        erro(400, 'Número da comanda inválido.');
    }

    $motivo = trim(campo_texto(entrada_json(), 'motivo'));
    $problema = comandas_validar_motivo($motivo);
    if ($problema !== null) {
        erro(422, $problema);
    }
    $idFuncionario = usuario_logado()['id'];

    transacao(static function () use ($id, $motivo, $idFuncionario): void {
        $comanda = comandas_travar($id);
        if ($comanda === null) {
            erro(404, 'Comanda não encontrada.');
        }
        $problema = comandas_validar_aberta($comanda['status'])
            ?? comandas_validar_cancelamento(comandas_contar_pedidos_validos($id));
        if ($problema !== null) {
            erro(409, $problema);
        }
        comandas_marcar_cancelada($id, $idFuncionario, $motivo);
    });

    resposta_json(comandas_formatar(comandas_buscar_por_id($id)));
}
