<?php
// Carrega o núcleo, os módulos e a tabela de rotas.

declare(strict_types=1);

require __DIR__ . '/core/http.php';

// Warnings e notices viram exceção: não passam despercebidos nem saem no meio do JSON.
set_error_handler(function (int $nivel, string $mensagem, string $arquivo, int $linha): bool {
    if (!(error_reporting() & $nivel)) {
        return false; // erro silenciado com @
    }
    throw new ErrorException($mensagem, 0, $nivel, $arquivo, $linha);
});

// Qualquer exceção não tratada vira uma resposta 500 genérica; o detalhe vai para o log
// (docker compose logs -f app), nunca para o navegador.
set_exception_handler(function (Throwable $e): void {
    error_log((string) $e);
    erro(500, 'Erro interno do servidor.');
});

require __DIR__ . '/core/db.php';
require __DIR__ . '/core/auth.php';
require __DIR__ . '/core/router.php';

// Módulos: cada pasta em src/modules/ tem handlers.php, queries.php e rules.php.
// Os arquivos só declaram funções e constantes (sem efeitos colaterais), então a ordem não importa.
foreach (glob(__DIR__ . '/modules/*/*.php') as $arquivo) {
    require_once $arquivo;
}

require __DIR__ . '/routes.php';
