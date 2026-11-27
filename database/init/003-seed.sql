-- Dados de DESENVOLVIMENTO. Nunca usar em produção.
SET NAMES utf8mb4;

-- Funcionários de teste (o login é o CPF, só dígitos):
--   Administrador        00000000000  admin123
--   Garçom               11111111111  senha123
--   Caixa                22222222222  senha123
--   Cozinha              33333333333  senha123
-- Os nomes são as personas da documentação (seção 2.3).
INSERT INTO funcionarios (id_funcionario, nome, sobrenome, cpf, senha_hash) VALUES
    (1, 'Administrador', 'Inicial', '00000000000', '$2y$10$Wlouu15Er0c6wpEvDEHfbuMKdRHdxYVE9PFEWBFH9y.sNr02n/lEW'),
    (2, 'Jorge',    'Teste', '11111111111', '$2y$10$Jt1QkzLBe1.LRnqa6u6tse9iftd0JRpXz6cyQ.9pqe0.e0.FmZbu2'),
    (3, 'Maria',    'Teste', '22222222222', '$2y$10$Jt1QkzLBe1.LRnqa6u6tse9iftd0JRpXz6cyQ.9pqe0.e0.FmZbu2'),
    (5, 'Fernando', 'Teste', '33333333333', '$2y$10$Jt1QkzLBe1.LRnqa6u6tse9iftd0JRpXz6cyQ.9pqe0.e0.FmZbu2');

INSERT INTO funcionario_funcoes (id_funcionario, funcao) VALUES
    (1, 'administrador'),
    (2, 'garcom'),
    (3, 'caixa'),
    (5, 'cozinha');

-- Categorias na ordem dos filtros do protótipo (a tela ordena pelo id).
-- Só as pizzas podem ser pedidas em ½ (2 sabores, RN09); esfirras são sempre inteiras.
INSERT INTO categorias (id_categoria, nome, aceita_fracao) VALUES
    (1, 'Pizzas',     TRUE),
    (2, 'Esfirras',   FALSE),
    (3, 'Bebidas',    FALSE),
    (4, 'Alcoólicas', FALSE),
    (5, 'Adicionais', FALSE);

INSERT INTO itens_cardapio (id_item, id_categoria, nome, descricao, tipo, preco) VALUES
    (1,  1, 'Mussarela',           'Molho de tomate, mussarela e orégano',           'produto',   45.00),
    (2,  1, 'Calabresa',           'Molho de tomate, mussarela, calabresa e cebola', 'produto',   48.00),
    (3,  1, 'Portuguesa',          'Mussarela, presunto, ovo, cebola e azeitona',    'produto',   52.00),
    (4,  2, 'Esfirra de carne',    'Carne temperada com tomate',                     'produto',    6.50),
    (5,  2, 'Esfirra de queijo',   'Queijo mussarela derretido',                     'produto',    6.00),
    (6,  2, 'Esfirra de frango',   'Frango desfiado com catupiry',                   'produto',    7.00),
    (7,  3, 'Refrigerante 2 L',    'Garrafa de 2 litros',                            'produto',   12.00),
    (8,  3, 'Suco natural 500 ml', 'Laranja ou limão',                               'produto',    9.00),
    (9,  3, 'Água mineral 500 ml', 'Sem gás',                                        'produto',    4.00),
    (10, 4, 'Cerveja long neck',   'Garrafa de 355 ml',                              'produto',   10.00),
    (11, 4, 'Vinho tinto (taça)',  'Taça de 150 ml',                                 'produto',   15.00),
    (12, 5, 'Borda de catupiry',   'Borda recheada com catupiry',                    'adicional',  8.00),
    (13, 5, 'Borda de cheddar',    'Borda recheada com cheddar',                     'adicional',  8.00),
    (14, 5, 'Bacon extra',         'Porção extra de bacon',                          'adicional',  6.00);

-- Bordas e bacon só combinam com pizzas.
INSERT INTO item_adicionais_permitidos (id_item, id_adicional) VALUES
    (1, 12), (1, 13), (1, 14),
    (2, 12), (2, 13), (2, 14),
    (3, 12), (3, 13), (3, 14);

INSERT INTO mesas (numero, capacidade) VALUES
    (1, 4), (2, 4), (3, 4), (4, 6), (5, 6), (6, 8);
