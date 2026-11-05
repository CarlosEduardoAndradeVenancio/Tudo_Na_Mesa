-- Dados de DESENVOLVIMENTO. Nunca usar em produção.
SET NAMES utf8mb4;

-- Funcionários de teste (o login é o CPF, só dígitos):
--   Administrador        00000000000  admin123  (troca de senha obrigatória no 1º acesso)
--   Administrador Master 44444444444  admin123  (troca de senha obrigatória no 1º acesso; pode desativar)
--   Garçom               11111111111  senha123
--   Caixa                22222222222  senha123
--   Cozinha              33333333333  senha123
-- Os nomes são as personas da documentação (seção 2.3).
INSERT INTO funcionarios (id_funcionario, nome, sobrenome, cpf, senha_hash, deve_trocar_senha) VALUES
    (1, 'Administrador', 'Inicial', '00000000000', '$2y$10$Wlouu15Er0c6wpEvDEHfbuMKdRHdxYVE9PFEWBFH9y.sNr02n/lEW', TRUE),
    (4, 'Administrador', 'Master',  '44444444444', '$2y$10$Wlouu15Er0c6wpEvDEHfbuMKdRHdxYVE9PFEWBFH9y.sNr02n/lEW', TRUE),
    (2, 'Jorge',    'Teste', '11111111111', '$2y$10$Jt1QkzLBe1.LRnqa6u6tse9iftd0JRpXz6cyQ.9pqe0.e0.FmZbu2', FALSE),
    (3, 'Maria',    'Teste', '22222222222', '$2y$10$Jt1QkzLBe1.LRnqa6u6tse9iftd0JRpXz6cyQ.9pqe0.e0.FmZbu2', FALSE),
    (5, 'Fernando', 'Teste', '33333333333', '$2y$10$Jt1QkzLBe1.LRnqa6u6tse9iftd0JRpXz6cyQ.9pqe0.e0.FmZbu2', FALSE);

INSERT INTO funcionario_funcoes (id_funcionario, funcao) VALUES
    (1, 'administrador'),
    (4, 'administrador_master'),
    (2, 'garcom'),
    (3, 'caixa'),
    (5, 'cozinha');

INSERT INTO categorias (id_categoria, nome) VALUES
    (1, 'Pizzas'),
    (2, 'Bebidas'),
    (3, 'Outros'),
    (4, 'Adicionais');

INSERT INTO itens_cardapio (id_item, id_categoria, nome, descricao, tipo, preco) VALUES
    (1, 1, 'Mussarela',          'Molho de tomate, mussarela e orégano',       'produto',   45.00),
    (2, 1, 'Calabresa',          'Molho de tomate, mussarela, calabresa e cebola', 'produto', 48.00),
    (3, 1, 'Portuguesa',         'Mussarela, presunto, ovo, cebola e azeitona', 'produto',   52.00),
    (4, 2, 'Refrigerante 2 L',   'Garrafa de 2 litros',                        'produto',   12.00),
    (5, 2, 'Suco natural 500 ml','Laranja ou limão',                           'produto',    9.00),
    (6, 3, 'Batata frita',       'Porção de 400 g',                            'produto',   25.00),
    (7, 4, 'Borda de catupiry',  'Borda recheada com catupiry',                'adicional',  8.00),
    (8, 4, 'Borda de cheddar',   'Borda recheada com cheddar',                 'adicional',  8.00),
    (9, 4, 'Bacon extra',        'Porção extra de bacon',                      'adicional',  6.00);

-- Bordas e bacon só combinam com pizzas.
INSERT INTO item_adicionais_permitidos (id_item, id_adicional) VALUES
    (1, 7), (1, 8), (1, 9),
    (2, 7), (2, 8), (2, 9),
    (3, 7), (3, 8), (3, 9);

INSERT INTO mesas (numero, capacidade) VALUES
    (1, 4), (2, 4), (3, 4), (4, 6), (5, 6), (6, 8);
