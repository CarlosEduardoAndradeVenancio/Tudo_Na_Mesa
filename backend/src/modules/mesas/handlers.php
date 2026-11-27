<?php
// Módulo mesas — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// HU13 (cadastrar e inativar mesas, CA12), RF10 (situação livre/ocupada/reservada/inativa lida de vw_situacao_mesas).
// O roteador já confere a função (listar: garçom e caixa; cadastrar e editar: administrador).
// Prefixo das funções: mesas_ (ex.: mesas_listar).

declare(strict_types=1);

/** Tipos certos para o JSON (o PDO devolve tudo como texto). */
function mesas_formatar(array $mesa): array
{
    return [
        'id_mesa'    => (int) $mesa['id_mesa'],
        'numero'     => (int) $mesa['numero'],
        'capacidade' => (int) $mesa['capacidade'],
        'situacao'   => $mesa['situacao'],
    ];
}

function mesas_listar(array $params): void
{
    resposta_json(['mesas' => array_map('mesas_formatar', mesas_buscar_todas())]);
}

function mesas_cadastrar(array $params): void
{
    $dados = entrada_json();

    $numero     = mesas_para_inteiro($dados['numero'] ?? null);
    $capacidade = mesas_para_inteiro($dados['capacidade'] ?? null);

    $problema = mesas_validar_numero($numero) ?? mesas_validar_capacidade($capacidade);
    if ($problema !== null) {
        erro(422, $problema);
    }

    try {
        $id = mesas_inserir($numero, $capacidade);
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_mesas_numero')) {
            erro(409, "Já existe uma mesa com o número {$numero}.");
        }
        throw $e;
    }

    resposta_json(mesas_formatar(mesas_buscar_por_id($id)), 201);
}

/** Atualização parcial: campos ausentes mantêm o valor atual. */
function mesas_atualizar(array $params): void
{
    $id = (int) ($params['id'] ?? 0);
    if ($id <= 0) {
        erro(400, 'Identificador da mesa inválido.');
    }

    $dados = entrada_json();

    $atual = mesas_buscar_por_id($id);
    if ($atual === null) {
        erro(404, 'Mesa não encontrada.');
    }

    $numero = array_key_exists('numero', $dados)
        ? mesas_para_inteiro($dados['numero'])
        : (int) $atual['numero'];
    $capacidade = array_key_exists('capacidade', $dados)
        ? mesas_para_inteiro($dados['capacidade'])
        : (int) $atual['capacidade'];

    $ativa = $atual['situacao'] !== 'inativa';
    if (array_key_exists('ativa', $dados)) {
        $ativa = filter_var($dados['ativa'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        if ($ativa === null) {
            erro(422, 'O campo "ativa" deve ser verdadeiro ou falso.');
        }
    }

    $problema = mesas_validar_numero($numero) ?? mesas_validar_capacidade($capacidade);
    if ($problema !== null) {
        erro(422, $problema);
    }

    $conflito = mesas_validar_inativacao($atual['situacao'], $ativa);
    if ($conflito !== null) {
        erro(409, $conflito);
    }

    try {
        mesas_salvar($id, $numero, $capacidade, $ativa);
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_mesas_numero')) {
            erro(409, "Já existe uma mesa com o número {$numero}.");
        }
        throw $e;
    }

    resposta_json(mesas_formatar(mesas_buscar_por_id($id)));
}
