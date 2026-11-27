<?php
// TABELA DE ROTAS — todo endpoint da API é listado aqui, com as funções que podem usá-lo.
// O administrador sempre tem acesso. Handlers ficam em src/modules/<modulo>/handlers.php.
// Matriz de permissões e endpoints previstos: docs/arquitetura/especificacao.md.

declare(strict_types=1);

// --- sistema -----------------------------------------------------
rota('GET', '/saude', 'sistema_saude', PUBLICA);

// --- autenticacao (HU01) -----------------------------------------
rota('POST', '/autenticacao/login',  'autenticacao_login',  PUBLICA);
rota('POST', '/autenticacao/logout', 'autenticacao_logout', LOGADO);
rota('GET',  '/autenticacao/me',     'autenticacao_me',     LOGADO);

// --- cardapio (HU02) ---------------------------------------------
rota('GET',  '/cardapio',                       'cardapio_listar',              LOGADO);
rota('GET',  '/cardapio/gestao',                'cardapio_listar_gestao',       ['administrador']);
rota('POST', '/cardapio/itens',                 'cardapio_cadastrar_item',      ['administrador']);
rota('PUT',  '/cardapio/itens/{id}',            'cardapio_atualizar_item',      ['administrador']);
rota('PUT',  '/cardapio/itens/{id}/adicionais', 'cardapio_definir_adicionais',  ['administrador']);
rota('POST', '/cardapio/categorias',            'cardapio_cadastrar_categoria', ['administrador']);
rota('PUT',  '/cardapio/categorias/{id}',       'cardapio_atualizar_categoria', ['administrador']);

// --- funcionarios (HU09, HU12) -----------------------------------
rota('GET',  '/funcionarios',      'funcionarios_listar',    ['administrador']);
rota('POST', '/funcionarios',      'funcionarios_cadastrar', ['administrador']);
rota('PUT',  '/funcionarios/{id}', 'funcionarios_atualizar', ['administrador']);

// --- mesas (HU13, RF10) ------------------------------------------
rota('GET',  '/mesas',      'mesas_listar',    ['garcom', 'caixa']);
rota('POST', '/mesas',      'mesas_cadastrar', ['administrador']);
rota('PUT',  '/mesas/{id}', 'mesas_atualizar', ['administrador']);

// --- comandas (HU04, HU10; RF04: editar/transferir; cancelar sem consumo) ---------------------------------------
// A retirada/balcão tem rota própria para o roteador garantir que só o caixa a abre (RF08).
rota('GET',  '/comandas',          'comandas_listar',         ['garcom', 'caixa']);
rota('POST', '/comandas',          'comandas_abrir',          ['garcom', 'caixa']);
rota('POST', '/comandas/retirada', 'comandas_abrir_retirada', ['caixa']);
rota('GET',  '/comandas/{id}',     'comandas_buscar',         ['garcom', 'caixa']);
rota('PUT',  '/comandas/{id}',     'comandas_editar',         ['garcom', 'caixa']); // inclui transferir de mesa
rota('POST', '/comandas/{id}/cancelar', 'comandas_cancelar',  ['garcom', 'caixa']);

// --- pedidos (HU05, HU07) ---------------------------------------
rota('GET',  '/comandas/{id}/pedidos', 'pedidos_listar_da_comanda', ['garcom', 'caixa']);
rota('POST', '/comandas/{id}/pedidos', 'pedidos_anotar',            ['garcom', 'caixa']);
rota('PUT',  '/pedidos/{id}',          'pedidos_editar',            ['garcom', 'caixa']);
rota('POST', '/pedidos/{id}/cancelar', 'pedidos_cancelar',          ['garcom', 'caixa']);
rota('GET',  '/pedidos/mais-pedidos',  'pedidos_listar_mais_pedidos', ['caixa']); // relatório do caixa

// --- cozinha (HU06, RF06) ----------------------------------------
rota('GET',  '/cozinha/fila',                'cozinha_listar_fila',  ['cozinha']);
rota('PUT',  '/cozinha/pedidos/{id}/status', 'cozinha_mudar_status', ['cozinha']);

// --- pagamentos (HU08) -------------------------------------------
rota('GET',  '/comandas/{id}/pagamento', 'pagamentos_buscar_comanda', ['garcom', 'caixa']);
rota('POST', '/comandas/{id}/pagamento', 'pagamentos_fechar_comanda', ['caixa']);
rota('GET',  '/pagamentos',              'pagamentos_listar',         ['caixa']);

// --- reservas (HU03, RN05: só caixa e administrador registram; o garçom só consulta) ---
rota('GET',    '/reservas',      'reservas_listar',          ['garcom', 'caixa']); // garçom: nome e horário no card da mesa
rota('POST',   '/reservas',      'reservas_registrar',       ['caixa']);
rota('DELETE', '/reservas/{id}', 'reservas_excluir_reserva', ['caixa']); // desistência

// --- backup (RNF04: cópia do banco e exportação dos dados) -------
rota('GET', '/backup/tabelas',           'backup_listar',          ['administrador']);
rota('GET', '/backup/sql',               'backup_baixar_sql',      ['administrador']);
rota('GET', '/backup/json',              'backup_baixar_json',     ['administrador']);
rota('GET', '/backup/planilha/{tabela}', 'backup_baixar_planilha', ['administrador']);
