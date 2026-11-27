<?php
// Funções de entrada e saída HTTP (JSON).

declare(strict_types=1);

/** Caminho da requisição sem o prefixo /api. Ex.: "/api/autenticacao/login" -> "/autenticacao/login". */
function caminho_requisicao(): string
{
    $caminho = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    if (str_starts_with($caminho, '/api')) {
        $caminho = substr($caminho, 4);
    }
    return '/' . trim($caminho, '/');
}

/** Corpo da requisição já decodificado de JSON (array vazio se não houver corpo). */
function entrada_json(): array
{
    $bruto = file_get_contents('php://input');
    if ($bruto === false || $bruto === '') {
        return [];
    }
    $dados = json_decode($bruto, true);
    if (!is_array($dados)) {
        erro(400, 'Corpo da requisição não é um JSON válido.');
    }
    return $dados;
}

/**
 * Lê um campo de texto do corpo JSON ('' se não veio). Responde 400 se vier lista/objeto.
 *   $cpf = campo_texto($dados, 'cpf');
 */
function campo_texto(array $dados, string $campo): string
{
    $valor = $dados[$campo] ?? '';
    if (!is_scalar($valor)) {
        erro(400, "O campo \"{$campo}\" deve ser um texto.");
    }
    return (string) $valor;
}

/**
 * Lê uma lista de valores escalares do corpo JSON ([] se não veio).
 * Responde 400 se o campo não for uma lista ou tiver objeto/lista dentro.
 */
function campo_lista(array $dados, string $campo): array
{
    $valor = $dados[$campo] ?? [];
    if (!is_array($valor) || !array_is_list($valor)) {
        erro(400, "O campo \"{$campo}\" deve ser uma lista.");
    }
    foreach ($valor as $item) {
        if (!is_scalar($item)) {
            erro(400, "O campo \"{$campo}\" deve conter apenas textos.");
        }
    }
    return array_map(static fn ($item) => (string) $item, $valor);
}

/** Responde em JSON e encerra a execução. */
function resposta_json(mixed $dados, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store'); // os dados mudam a todo momento: nada de cache
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Responde com um arquivo para baixar (backup, exportação) e encerra a execução.
 *   resposta_arquivo($sql, 'application/sql', 'tudonamesa-2026-11-17_1530.sql');
 * O nome é escrito pelo backend (sem aspas nem quebra de linha), nunca vem do usuário.
 */
function resposta_arquivo(string $conteudo, string $tipo, string $nome): never
{
    http_response_code(200);
    header("Content-Type: {$tipo}; charset=utf-8");
    header('Content-Disposition: attachment; filename="' . $nome . '"');
    header('Content-Length: ' . strlen($conteudo));
    header('Cache-Control: no-store');
    echo $conteudo;
    exit;
}

/**
 * Resposta de erro padrão: {"erro": "mensagem legível"}.
 * O $codigo é opcional e serve para o frontend reagir a um caso específico
 * (ex.: um erro que pede uma ação diferente da tela).
 */
function erro(int $status, string $mensagem, ?string $codigo = null): never
{
    $corpo = ['erro' => $mensagem];
    if ($codigo !== null) {
        $corpo['codigo'] = $codigo;
    }
    resposta_json($corpo, $status);
}
