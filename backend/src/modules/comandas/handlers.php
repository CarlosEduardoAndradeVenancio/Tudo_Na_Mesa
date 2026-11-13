<?php
// Módulo comandas — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU04 (abrir comanda de mesa), HU10/RF08 (comanda de retirada/balcão, só caixa — rota própria).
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
    ];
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

/** Comanda de mesa: {"numero": 7, "id_mesa": 3, "nome_cliente": "Ana"}. Garçom e caixa. */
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

    try {
        $id = transacao(static function () use ($numero, $idMesa, $cliente, $idFuncionario): int {
            $problema = comandas_validar_mesa(comandas_travar_mesa($idMesa));
            if ($problema !== null) {
                erro(422, $problema); // seguro dentro da transação: nada foi confirmado
            }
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
