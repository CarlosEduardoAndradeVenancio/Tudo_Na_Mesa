-- Dados de DESENVOLVIMENTO: um dia de movimento (D1 em docs/arquitetura/melhorias-e-ideias.md).
-- Nunca usar em produção. Depende dos funcionários, do cardápio e das mesas do 003-seed.sql.
--
-- Os horários são relativos ao momento em que o banco é criado (NOW()), para o cenário
-- sempre cair em "hoje": quem sobe o banco às 10h vê comandas abertas há minutos e
-- pagamentos de horas atrás. (Criado logo depois da meia-noite, parte do "hoje" cai no dia anterior.)
--
-- O que aparece em cada tela:
--   Mesas:      1 e 2 ocupadas; 5 reservada (reserva daqui a 30–60 min, RN07); 3, 4 e 6 livres
--               (4 e 6 reservadas amanhã às 20h).
--   Comandas:   3 abertas (mesa 1, mesa 2 e uma retirada); encerradas e uma cancelada.
--   Cozinha:    pedidos pendentes, em preparo, pronto e entregues do dia; um editado.
--   Pedidos:    meio a meio (½), adicionais, observação, item cancelado, pedido cancelado
--               e histórico com motivo (CA05).
--   Pagamentos: 2 hoje (PIX e crédito), 2 ontem e 1 há 3 dias, para os relatórios (HU14, HU15).
--
-- Funcionários: 2 = Jorge (garçom), 3 = Maria (caixa).
-- Preços copiados do cardápio (RN03). ½: soma de preço ÷ 2 de cada sabor.
SET NAMES utf8mb4;

SET @agora = NOW();

-- ---------------------------------------------------------------
-- Comandas
-- ---------------------------------------------------------------
-- O número só é único entre as abertas: a 1 de hoje reaproveita o número de ontem.
INSERT INTO comandas
    (id_comanda, numero, tipo, id_mesa, nome_cliente, status, aberta_em, id_func_abertura,
     encerrada_em, id_func_cancelamento, motivo_cancelamento)
VALUES
    -- abertas agora
    (1, 1, 'mesa',     1,    'Ana Souza',      'aberta',    @agora - INTERVAL 90 MINUTE, 2, NULL, NULL, NULL),
    (2, 2, 'mesa',     2,    'Carlos Lima',    'aberta',    @agora - INTERVAL 40 MINUTE, 2, NULL, NULL, NULL),
    (3, 3, 'retirada', NULL, 'Beatriz Rocha',  'aberta',    @agora - INTERVAL 15 MINUTE, 3, NULL, NULL, NULL),
    -- encerradas hoje (pagas)
    (4, 4, 'mesa',     3,    'Daniel Alves',   'encerrada', @agora - INTERVAL 240 MINUTE, 2, @agora - INTERVAL 150 MINUTE, NULL, NULL),
    (5, 1, 'retirada', NULL, 'Elisa Martins',  'encerrada', @agora - INTERVAL 180 MINUTE, 3, @agora - INTERVAL 165 MINUTE, NULL, NULL),
    -- cancelada hoje: aberta por engano, sem pedido
    (6, 5, 'mesa',     4,    'Felipe Costa',   'cancelada', @agora - INTERVAL 120 MINUTE, 2, @agora - INTERVAL 110 MINUTE, 2, 'Comanda aberta na mesa errada'),
    -- dias anteriores
    (7, 1, 'mesa',     1,    'Gabriela Nunes', 'encerrada', @agora - INTERVAL 1 DAY - INTERVAL 180 MINUTE, 2, @agora - INTERVAL 1 DAY - INTERVAL 60 MINUTE, NULL, NULL),
    (8, 2, 'mesa',     6,    'Henrique Dias',  'encerrada', @agora - INTERVAL 1 DAY - INTERVAL 120 MINUTE, 2, @agora - INTERVAL 1 DAY - INTERVAL 30 MINUTE, NULL, NULL),
    (9, 1, 'mesa',     5,    'Isabela Ramos',  'encerrada', @agora - INTERVAL 3 DAY - INTERVAL 120 MINUTE, 2, @agora - INTERVAL 3 DAY - INTERVAL 60 MINUTE, NULL, NULL);

-- ---------------------------------------------------------------
-- Pedidos (todos os status do RF06)
-- ---------------------------------------------------------------
INSERT INTO pedidos (id_pedido, id_comanda, status, criado_em, atualizado_em) VALUES
    (1,  1, 'entregue',   @agora - INTERVAL 85 MINUTE,  @agora - INTERVAL 60 MINUTE),
    (2,  1, 'em_preparo', @agora - INTERVAL 30 MINUTE,  @agora - INTERVAL 20 MINUTE),
    (3,  1, 'pendente',   @agora - INTERVAL 5 MINUTE,   @agora - INTERVAL 5 MINUTE),
    (4,  1, 'cancelado',  @agora - INTERVAL 50 MINUTE,  @agora - INTERVAL 45 MINUTE),
    (5,  2, 'pronto',     @agora - INTERVAL 35 MINUTE,  @agora - INTERVAL 10 MINUTE),
    (6,  2, 'pendente',   @agora - INTERVAL 8 MINUTE,   @agora - INTERVAL 6 MINUTE),
    (7,  3, 'pendente',   @agora - INTERVAL 12 MINUTE,  @agora - INTERVAL 12 MINUTE),
    (8,  4, 'entregue',   @agora - INTERVAL 230 MINUTE, @agora - INTERVAL 200 MINUTE),
    (9,  4, 'entregue',   @agora - INTERVAL 190 MINUTE, @agora - INTERVAL 170 MINUTE),
    (10, 5, 'entregue',   @agora - INTERVAL 178 MINUTE, @agora - INTERVAL 168 MINUTE),
    (11, 7, 'entregue',   @agora - INTERVAL 1 DAY - INTERVAL 170 MINUTE, @agora - INTERVAL 1 DAY - INTERVAL 140 MINUTE),
    (12, 8, 'entregue',   @agora - INTERVAL 1 DAY - INTERVAL 110 MINUTE, @agora - INTERVAL 1 DAY - INTERVAL 80 MINUTE),
    (13, 9, 'entregue',   @agora - INTERVAL 3 DAY - INTERVAL 110 MINUTE, @agora - INTERVAL 3 DAY - INTERVAL 80 MINUTE),
    (14, 8, 'cancelado',  @agora - INTERVAL 1 DAY - INTERVAL 100 MINUTE, @agora - INTERVAL 1 DAY - INTERVAL 98 MINUTE);

-- Itens: 1 Mussarela 45 · 2 Calabresa 48 · 3 Portuguesa 52 · 4 Esf. carne 6,50 · 5 Esf. queijo 6
-- 6 Esf. frango 7 · 7 Refrigerante 12 · 8 Suco 9 · 9 Água 4 · 10 Cerveja 10 · 11 Vinho 15
INSERT INTO pedido_itens (id_pedido_item, id_pedido, id_item, quantidade, preco_unitario, observacao, cancelado) VALUES
    (1,  1,  2,  1, 48.00, NULL,          FALSE),
    (2,  1,  7,  1, 12.00, NULL,          FALSE),
    (3,  2,  1,  1, 48.50, NULL,          FALSE),  -- ½ Mussarela / ½ Portuguesa: 22,50 + 26,00
    (4,  3,  10, 2, 10.00, NULL,          FALSE),
    (5,  4,  11, 1, 15.00, NULL,          FALSE),
    (6,  5,  4,  6,  6.50, 'sem cebola',  FALSE),
    (7,  5,  8,  2,  9.00, 'laranja',     FALSE),
    (8,  6,  5,  2,  6.00, NULL,          FALSE),  -- era 3 (ver histórico)
    (9,  7,  3,  1, 52.00, 'bem assada',  FALSE),
    (10, 7,  7,  1, 12.00, NULL,          FALSE),
    (11, 8,  1,  1, 45.00, NULL,          FALSE),
    (12, 8,  9,  2,  4.00, 'com gelo',    FALSE),
    (13, 9,  6,  4,  7.00, NULL,          FALSE),
    (14, 9,  10, 1, 10.00, NULL,          TRUE),   -- item cancelado (ver histórico)
    (15, 10, 2,  1, 48.00, NULL,          FALSE),
    (16, 10, 7,  1, 12.00, NULL,          FALSE),
    (17, 11, 3,  1, 52.00, NULL,          FALSE),
    (18, 11, 11, 2, 15.00, NULL,          FALSE),
    (19, 12, 2,  1, 46.50, NULL,          FALSE),  -- ½ Calabresa / ½ Mussarela: 24,00 + 22,50
    (20, 12, 10, 3, 10.00, NULL,          FALSE),
    (21, 13, 4, 10,  6.50, NULL,          FALSE),
    (22, 13, 8,  2,  9.00, 'limão',       FALSE),
    (23, 14, 9,  1,  4.00, NULL,          FALSE);

INSERT INTO pedido_item_sabores (id_pedido_item, posicao, id_item, preco_unitario) VALUES
    (3,  1, 1, 45.00),
    (3,  2, 3, 52.00),
    (19, 1, 2, 48.00),
    (19, 2, 1, 45.00);

-- 12 Borda de catupiry 8 · 13 Borda de cheddar 8 · 14 Bacon extra 6 (só em pizzas)
INSERT INTO pedido_item_adicionais (id_pedido_item, id_adicional, preco_unitario) VALUES
    (1,  12, 8.00),
    (9,  14, 6.00),
    (11, 13, 8.00),
    (17, 12, 8.00),
    (17, 14, 6.00);

-- Edições e cancelamentos, sempre com motivo (CA05). Mesmo texto que o módulo pedidos grava.
INSERT INTO pedido_historico (id_pedido, id_funcionario, acao, motivo, detalhes, criado_em) VALUES
    (4,  2, 'cancelamento', 'Cliente desistiu do vinho',      'Status anterior: pendente',          @agora - INTERVAL 45 MINUTE),
    (6,  2, 'edicao',       'Cliente pediu menos esfirras',   'Esfirra de queijo: quantidade 3 → 2', @agora - INTERVAL 6 MINUTE),
    (9,  3, 'edicao',       'Cerveja em falta',               'Cerveja long neck: item cancelado',  @agora - INTERVAL 188 MINUTE),
    (14, 2, 'cancelamento', 'Pedido anotado duas vezes',      'Status anterior: pendente',          @agora - INTERVAL 1 DAY - INTERVAL 98 MINUTE);

-- ---------------------------------------------------------------
-- Pagamentos: o valor é o total da comanda calculado como no sistema
-- (pedidos e itens não cancelados; quantidade × (preço + adicionais)).
-- ---------------------------------------------------------------
INSERT INTO pagamentos (id_comanda, valor_total, forma_pagamento, pago_em, id_funcionario)
SELECT c.id_comanda,
       (SELECT SUM(pi.quantidade * (pi.preco_unitario + COALESCE(
                   (SELECT SUM(a.preco_unitario) FROM pedido_item_adicionais a
                     WHERE a.id_pedido_item = pi.id_pedido_item), 0)))
          FROM pedido_itens pi
          JOIN pedidos p ON p.id_pedido = pi.id_pedido
         WHERE p.id_comanda = c.id_comanda
           AND p.status <> 'cancelado'
           AND NOT pi.cancelado),
       f.forma,
       c.encerrada_em,
       3
  FROM comandas c
  JOIN (SELECT 4 AS id_comanda, 'pix' AS forma
        UNION ALL SELECT 5, 'cartao_credito'
        UNION ALL SELECT 7, 'dinheiro'
        UNION ALL SELECT 8, 'cartao_debito'
        UNION ALL SELECT 9, 'pix') f ON f.id_comanda = c.id_comanda;

-- ---------------------------------------------------------------
-- Reservas de hoje
-- ---------------------------------------------------------------
-- A primeira começa na próxima meia hora cheia que esteja a 30–60 min daqui: a mesa 5 já
-- aparece "reservada" (margem de 1 h, RN07). A segunda é de amanhã às 20h, para um grupo grande
-- que ocupa duas mesas (aparece ao escolher a data de amanhã na tela de mesas).
SET @proxima_reserva = FROM_UNIXTIME(CEIL(UNIX_TIMESTAMP(@agora + INTERVAL 30 MINUTE) / 1800) * 1800);

INSERT INTO reservas (id_reserva, nome_cliente, inicio_em, fim_em, quantidade_pessoas, criado_em) VALUES
    (1, 'Juliana Prado',  @proxima_reserva,                    @proxima_reserva + INTERVAL 2 HOUR, 4,  @agora - INTERVAL 1 DAY),
    (2, 'Lucas Ferreira', CURDATE() + INTERVAL 1 DAY + INTERVAL 20 HOUR, CURDATE() + INTERVAL 1 DAY + INTERVAL 22 HOUR, 12, @agora - INTERVAL 2 DAY);

INSERT INTO reserva_mesas (id_reserva, id_mesa) VALUES
    (1, 5),
    (2, 4),
    (2, 6);
