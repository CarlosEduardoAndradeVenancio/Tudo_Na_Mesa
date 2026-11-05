<?php
// Sessão e controle de acesso por função.

declare(strict_types=1);

const FUNCOES = ['garcom', 'caixa', 'cozinha', 'administrador', 'administrador_master'];

function sessao_iniciar(): void
{
    session_name('tudonamesa');
    session_set_cookie_params([
        'path'     => '/',
        'httponly' => true,                    // o JavaScript não lê o cookie
        'samesite' => 'Strict',                // o navegador não envia o cookie a partir de outros sites (CSRF)
        'secure'   => !empty($_SERVER['HTTPS']), // só trafega por HTTPS quando houver HTTPS
    ]);
    session_start();
}

/** Login bem-sucedido: troca o id da sessão (evita fixação de sessão) e guarda só o id do funcionário. */
function sessao_entrar(int $idFuncionario): void
{
    session_regenerate_id(true);
    $_SESSION['id_funcionario'] = $idFuncionario;
}

function sessao_encerrar(): void
{
    $_SESSION = [];
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
    setcookie(session_name(), '', ['expires' => 1, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict']);
}

/**
 * Funcionário logado: ['id', 'nome', 'sobrenome', 'funcoes', 'deve_trocar_senha'] ou null.
 *
 * A sessão guarda só o id; o resto é relido do banco (uma vez por requisição). Assim,
 * inativar um funcionário ou mudar suas funções vale na hora, sem esperar o logout.
 */
function usuario_logado(): ?array
{
    static $carregado = false;
    static $usuario = null;

    if (!$carregado) {
        $carregado = true;
        $id = $_SESSION['id_funcionario'] ?? null;
        if ($id !== null) {
            $usuario = autenticacao_buscar_usuario((int) $id); // null se foi inativado
            if ($usuario === null) {
                sessao_encerrar();
            }
        }
    }
    return $usuario;
}

/** O administrador tem acesso a tudo; os demais precisam de ao menos uma das funções pedidas. */
function usuario_tem_funcao(array $usuario, array $funcoes): bool
{
    if (in_array('administrador', $usuario['funcoes'], true) || in_array('administrador_master', $usuario['funcoes'], true)) {
        return true;
    }
    return count(array_intersect($usuario['funcoes'], $funcoes)) > 0;
}

/**
 * Chamada pelo roteador antes de cada handler.
 *  - PUBLICA (null)  -> qualquer pessoa
 *  - LOGADO  ([])    -> qualquer funcionário logado
 *  - ['caixa', ...]  -> precisa ter alguma das funções listadas (ou ser administrador)
 *
 * Quem está com senha temporária (deve_trocar_senha) só passa nas rotas marcadas com
 * $liberadaComSenhaTemporaria: o bloqueio vale na API, não só na tela.
 */
function exigir_acesso(?array $funcoes, bool $liberadaComSenhaTemporaria = false): void
{
    if ($funcoes === null) {
        return;
    }
    $usuario = usuario_logado();
    if ($usuario === null) {
        erro(401, 'É necessário fazer login.');
    }
    if ($usuario['deve_trocar_senha'] && !$liberadaComSenhaTemporaria) {
        erro(403, 'Troque sua senha temporária para continuar.', 'TROCA_SENHA_OBRIGATORIA');
    }
    if ($funcoes !== [] && !usuario_tem_funcao($usuario, $funcoes)) {
        erro(403, 'Você não tem permissão para esta ação.');
    }
}
