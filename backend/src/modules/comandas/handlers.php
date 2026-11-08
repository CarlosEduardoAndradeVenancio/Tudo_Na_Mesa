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
        'tipo'         => $comanda['tipo'],
        'id_mesa'      => $comanda['id_mesa'] === null ? null : (int) $comanda['id_mesa'],
        'numero_mesa'  => $comanda['numero_mesa'] === null ? null : (int) $comanda['numero_mesa'],
        'nome_cliente' => $comanda['nome_cliente'],
        'status'       => $comanda['status'],
        'aberta_em'    => $iso($comanda['aberta_em']),
        'encerrada_em' => $iso($comanda['encerrada_em']),
        'aberta_por'   => $comanda['aberta_por'],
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

/** Comanda de mesa: {"id_mesa": 3, "nome_cliente": "Ana"}. Garçom e caixa. */
function comandas_abrir(array $params): void
{
    $dados   = entrada_json();
    $cliente = trim(campo_texto($dados, 'nome_cliente'));
    $idMesa  = comandas_para_id($dados['id_mesa'] ?? null);

    $problema = comandas_validar_cliente($cliente);
    if ($problema !== null) {
        erro(422, $problema);
    }
    if ($idMesa === null) {
        erro(422, 'Escolha a mesa da comanda.');
    }

    $idFuncionario = usuario_logado()['id'];

    $id = transacao(static function () use ($idMesa, $cliente, $idFuncionario): int {
        $problema = comandas_validar_mesa(comandas_travar_mesa($idMesa));
        if ($problema !== null) {
            erro(422, $problema); // seguro dentro da transação: nada foi confirmado
        }
        return comandas_inserir_mesa($idMesa, $cliente, $idFuncionario);
    });

    resposta_json(comandas_formatar(comandas_buscar_por_id($id)), 201);
}

/** Comanda de retirada/balcão (RF08): {"nome_cliente": "Ana"}. Só caixa (o roteador confere). */
function comandas_abrir_retirada(array $params): void
{
    $cliente = trim(campo_texto(entrada_json(), 'nome_cliente'));

    $problema = comandas_validar_cliente($cliente);
    if ($problema !== null) {
        erro(422, $problema);
    }

    $id = comandas_inserir_retirada($cliente, usuario_logado()['id']);

    resposta_json(comandas_formatar(comandas_buscar_por_id($id)), 201);
}
