<?php
// Roteador feito à mão: uma tabela de rotas e uma função que despacha.

declare(strict_types=1);

const PUBLICA = null; // qualquer pessoa
const LOGADO  = [];   // qualquer funcionário logado

$GLOBALS['rotas'] = [];

/**
 * Registra uma rota. Usado em src/routes.php.
 *   rota('GET', '/comandas/{id}', 'comandas_buscar', ['garcom', 'caixa']);
 * O handler é o NOME de uma função e recebe os parâmetros da URL: ['id' => '12'].
 * $liberadaComSenhaTemporaria: só para as rotas que quem ainda não trocou a senha pode usar.
 */
function rota(string $metodo, string $caminho, string $handler, ?array $funcoes, bool $liberadaComSenhaTemporaria = false): void
{
    $regex = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $caminho) . '$#';
    $GLOBALS['rotas'][] = compact('metodo', 'regex', 'handler', 'funcoes', 'liberadaComSenhaTemporaria');
}

function despachar(): void
{
    $metodo  = $_SERVER['REQUEST_METHOD'] === 'HEAD' ? 'GET' : $_SERVER['REQUEST_METHOD']; // o Apache tira o corpo do HEAD
    $caminho = caminho_requisicao();
    $caminhoExiste = false;

    foreach ($GLOBALS['rotas'] as $r) {
        if (!preg_match($r['regex'], $caminho, $m)) {
            continue;
        }
        $caminhoExiste = true;
        if ($r['metodo'] !== $metodo) {
            continue;
        }
        exigir_acesso($r['funcoes'], $r['liberadaComSenhaTemporaria']);
        $params = array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY);
        ($r['handler'])($params);
        return;
    }

    if ($caminhoExiste) {
        erro(405, 'Método não permitido.');
    }
    erro(404, 'Rota não encontrada.');
}
