<?php
// Módulo comandas — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// HU04 (comanda de mesa: mesa ativa + nome do cliente, CA04; várias por mesa, RN04),
// HU10/RF08 (comanda de retirada/balcão: sem mesa, não ocupa mesa, CA09). Ordem da lista: RN01 (no SQL).
// RF04/CA04: editar a comanda aberta (número, cliente e mesa; trocar a mesa é a transferência).
// RN07: de 1 hora antes do início até o fim de uma reserva, a mesa só recebe as pessoas da reserva.
// Cancelamento: só comanda aberta sem pedido válido (aberta por engano ou sem consumo), com motivo.
// Prefixo das funções: comandas_.

declare(strict_types=1);

const COMANDAS_MARGEM_RESERVA_MINUTOS = 60; // RN07
const COMANDAS_MAX_MOTIVO = 255;            // comandas.motivo_cancelamento

/** Converte o id vindo do JSON/URL em inteiro positivo, ou null. Aceita 3 e "3". */
function comandas_para_id(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor > 0 ? $valor : null;
    }
    if (is_string($valor) && preg_match('/^[1-9][0-9]{0,9}$/', trim($valor))) {
        return (int) trim($valor);
    }
    return null;
}

/** Número visível da comanda (SMALLINT UNSIGNED). */
function comandas_para_numero(mixed $valor): ?int
{
    if (is_int($valor)) {
        return $valor >= 1 && $valor <= 65535 ? $valor : null;
    }
    if (is_string($valor) && preg_match('/^[0-9]{1,5}$/', trim($valor))) {
        $numero = (int) trim($valor);
        return $numero >= 1 && $numero <= 65535 ? $numero : null;
    }
    return null;
}

/** Devolve a mensagem de erro, ou null se o nome do cliente é aceitável (CA04). */
function comandas_validar_cliente(string $nome): ?string
{
    if ($nome === '') {
        return 'Informe o nome do cliente.';
    }
    if (mb_strlen($nome) > 100) {
        return 'O nome do cliente deve ter no máximo 100 caracteres.';
    }
    return null;
}

/**
 * A comanda de mesa exige mesa existente e ativa (RN04/CA04).
 * Mesa ocupada ou reservada pode receber outra comanda (uma por pessoa).
 * $mesa: ['ativa' => bool|int] ou null se não existe.
 */
function comandas_validar_mesa(?array $mesa): ?string
{
    if ($mesa === null) {
        return 'Escolha uma mesa existente.';
    }
    if (!(bool) $mesa['ativa']) {
        return 'Esta mesa está inativa e não pode receber comandas.';
    }
    return null;
}

/**
 * Filtro da listagem: só "aberta". Encerradas e canceladas crescem sem limite e não são listadas
 * (o relatório conta as fechadas pelos pagamentos do período; cada comanda é vista em GET /comandas/{id}).
 */
function comandas_validar_status_filtro(string $status): ?string
{
    if ($status !== 'aberta') {
        return 'Só é possível listar as comandas abertas (status "aberta").';
    }
    return null;
}

/**
 * RN07: a reserva bloqueia a mesa para novas comandas de MARGEM minutos antes do início até o fim?
 * Datas no formato do banco ("AAAA-MM-DD HH:MM:SS"), todas no mesmo fuso.
 */
function comandas_reserva_bloqueia(string $inicio, string $fim, string $agora): bool
{
    $limite = (new DateTimeImmutable($inicio))
        ->modify('-' . COMANDAS_MARGEM_RESERVA_MINUTOS . ' minutes')
        ->format('Y-m-d H:i:s');
    return $agora >= $limite && $agora < $fim;
}

/**
 * Primeira reserva da lista que bloqueia a mesa agora (RN07), ou null.
 * $reservas: [['nome_cliente', 'inicio_em', 'fim_em', ...], ...] em ordem de início.
 */
function comandas_reserva_que_bloqueia(array $reservas, string $agora): ?array
{
    foreach ($reservas as $reserva) {
        if (comandas_reserva_bloqueia($reserva['inicio_em'], $reserva['fim_em'], $agora)) {
            return $reserva;
        }
    }
    return null;
}

/** Mensagem do 409 da RN07: "A mesa 5 está reservada para Ana às 17:00. A partir das 16:00 ...". */
function comandas_mensagem_mesa_reservada(int $numeroMesa, array $reserva): string
{
    $inicio = new DateTimeImmutable($reserva['inicio_em']);
    $limite = $inicio->modify('-' . COMANDAS_MARGEM_RESERVA_MINUTOS . ' minutes');
    return "A mesa {$numeroMesa} está reservada para {$reserva['nome_cliente']} às {$inicio->format('H:i')}. "
        . "A partir das {$limite->format('H:i')} ela só recebe as pessoas da reserva.";
}

/** Só a comanda aberta pode ser editada ou cancelada. */
function comandas_validar_aberta(string $status): ?string
{
    if ($status === 'encerrada') {
        return 'Esta comanda já foi paga e encerrada.';
    }
    if ($status === 'cancelada') {
        return 'Esta comanda foi cancelada.';
    }
    return null;
}

/** Motivo do cancelamento: obrigatório e com no máximo 255 caracteres. */
function comandas_validar_motivo(string $motivo): ?string
{
    if ($motivo === '') {
        return 'Informe o motivo do cancelamento.';
    }
    if (mb_strlen($motivo) > COMANDAS_MAX_MOTIVO) {
        return 'O motivo deve ter no máximo ' . COMANDAS_MAX_MOTIVO . ' caracteres.';
    }
    return null;
}

/**
 * A comanda só é cancelada se nenhum pedido dela vale (todos cancelados ou nenhum pedido).
 * Pedido pronto ou entregue não pode ser cancelado (RN06): a comanda precisa ser paga.
 */
function comandas_validar_cancelamento(int $pedidosValidos): ?string
{
    if ($pedidosValidos > 0) {
        return 'A comanda tem pedidos que não foram cancelados. Cancele-os antes '
            . '(pedido pronto ou entregue não é cancelado: a comanda precisa ser paga).';
    }
    return null;
}
