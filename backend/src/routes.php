<?php
// TABELA DE ROTAS — todo endpoint da API é listado aqui, com as funções que podem usá-lo.
// O administrador sempre tem acesso. Handlers ficam em src/modules/<modulo>/handlers.php.
// Matriz de permissões e endpoints previstos: docs/arquitetura/especificacao.md.

declare(strict_types=1);

// --- sistema -----------------------------------------------------
rota('GET', '/saude', 'sistema_saude', PUBLICA);

// --- autenticacao (HU01, HU12) -----------------------------------
rota('POST', '/autenticacao/login',        'autenticacao_login',        PUBLICA);
rota('POST', '/autenticacao/logout',       'autenticacao_logout',       LOGADO, liberadaComSenhaTemporaria: true);
rota('GET',  '/autenticacao/me',           'autenticacao_me',           LOGADO, liberadaComSenhaTemporaria: true);
rota('POST', '/autenticacao/trocar-senha', 'autenticacao_trocar_senha', LOGADO, liberadaComSenhaTemporaria: true);

// --- cardapio (HU02) ---------------------------------------------
rota('GET', '/cardapio', 'cardapio_listar', LOGADO);

// --- funcionarios (HU09, HU12) -----------------------------------
rota('GET',  '/funcionarios',                        'funcionarios_listar',    ['administrador']);
rota('POST', '/funcionarios',                        'funcionarios_cadastrar', ['administrador']);
rota('PUT',  '/funcionarios/{id}',                   'funcionarios_atualizar', ['administrador']);
rota('POST', '/funcionarios/{id}/redefinir-senha',   'funcionarios_redefinir_senha', ['administrador']);

// Próximas rotas, por módulo (ver docs/arquitetura/especificacao.md, seção "Endpoints previstos"):
//   mesas, reservas, comandas, pedidos, cozinha, pagamentos
