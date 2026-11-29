-- Dados de DESENVOLVIMENTO: volume para o sistema parecer em uso (3 meses de pizzaria).
-- Nunca usar em produção. Roda depois do 003-seed.sql e do 004-seed-movimento.sql e não mexe
-- no cenário deles (só acrescenta; os únicos UPDATEs são a data de cadastro dos funcionários do 003).
--
-- Tudo é FICTÍCIO (LGPD, RNF06): nomes sorteados de listas de nomes comuns e CPFs inventados
-- (com dígitos verificadores válidos, para a tela de funcionários aceitar).
--
-- O que acrescenta:
--   Equipe:     16 funcionários (garçons, caixas, cozinha, uma gerente), 3 deles desligados.
--   Cardápio:   ~75 itens. Pizzas salgadas e doces, esfirras, bebidas, alcoólicas e adicionais,
--               com itens que saíram do cardápio (inativos) e um lançamento recente. Houve um
--               reajuste de preços há @dias_reajuste dias: os pedidos antigos guardam o preço antigo (RN03).
--   Mesas:      7 a 20 (de 2 a 10 lugares); a 15 está inativa.
--   Movimento:  @dias_historico dias de comandas (terça a domingo, das 18h às 23h30, pico às 20h40),
--               com mais movimento no fim de semana e nas datas comemorativas; fechado às segundas
--               e no Natal/Ano Novo. Pedidos, meio a meio (½), adicionais, observações, itens e
--               pedidos cancelados com histórico (CA05), comandas canceladas e um pagamento por
--               comanda encerrada (RN04).
--   Hoje:       mais comandas encerradas nas últimas horas e 7 abertas (mesas 7, 9, 11, 13, 16
--               e 18 e uma retirada) com pedidos pendentes, em preparo e prontos na cozinha.
--   Reservas:   as do passado e as dos próximos 30 dias (algumas em várias mesas), sem
--               sobreposição (RN05); as de hoje começam pelo menos 2 h depois da criação do banco.
--
-- Como no 004, os horários são relativos ao NOW() de quando o banco é criado.
-- Para mudar o volume, troque @dias_historico (90 ≈ 2.800 comandas). Mais de ~6 meses estoura a
-- memória do backup em JSON (o JSON inteiro é montado de uma vez no PHP, com 128 MB).
SET NAMES utf8mb4;

SET @agora          = NOW();
SET @dias_historico = 90;
SET @dias_reajuste  = 45;
SET @senha123       = '$2y$10$Jt1QkzLBe1.LRnqa6u6tse9iftd0JRpXz6cyQ.9pqe0.e0.FmZbu2';

-- ---------------------------------------------------------------
-- Equipe
-- ---------------------------------------------------------------
-- Os funcionários do 003 "trabalham" na pizzaria desde antes do histórico.
UPDATE funcionarios SET criado_em = @agora - INTERVAL 400 DAY WHERE id_funcionario <= 5;

-- desde/ate: há quantos dias o funcionário começou e saiu (0 = continua). Peso = quanto atende.
CREATE TABLE seed_pessoas (
    nome       VARCHAR(60),
    sobrenome  VARCHAR(100),
    cpf        CHAR(11),
    funcoes    VARCHAR(60),
    desde_dias INT,
    ate_dias   INT,
    peso       DECIMAL(4,2)
);

INSERT INTO seed_pessoas VALUES
    ('Cláudia',        'Machado',      '15881399803', 'administrador',  400, 0, 1),
    ('Rafael',         'Moreira',      '69879730917', 'garcom',         390, 0, 1.2),
    ('Camila',         'Ribeiro',      '11417075350', 'garcom',         380, 0, 1.1),
    ('Thiago',         'Carvalho',     '64556815177', 'garcom',         150, 0, 1),
    ('Larissa',        'Mendes',       '88447294072', 'garcom',         300, 0, 0.9),
    ('Bruno',          'Azevedo',      '55761698757', 'garcom',         260, 0, 0.8),
    ('Patrícia',       'Gomes',        '16897684600', 'garcom',         395, 0, 1),
    ('Letícia',        'Pereira',      '97880932054', 'garcom',          25, 0, 0.7),
    ('Vinícius',       'Barbosa',      '81967273138', 'garcom',         380, 30, 1),
    ('Diego',          'Santana',      '77848648842', 'garcom',         400, 70, 1),
    ('Renata',         'Fonseca',      '76634400210', 'caixa',          390, 0, 1),
    ('Eduardo',        'Teixeira',     '97875347718', 'caixa',          220, 0, 0.8),
    ('Aline',          'Cardoso',      '87680457190', 'caixa,garcom',   330, 0, 0.6),
    ('Marcos',         'Oliveira',     '78472671445', 'cozinha',        400, 0, 1),
    ('Sandra',         'Lopes',        '75136270101', 'cozinha',        360, 0, 1),
    ('Paulo Henrique', 'Vieira',       '07981933102', 'cozinha',         60, 0, 1),
    ('Rogério',        'Nascimento',   '90845205994', 'cozinha',        400, 50, 1);

INSERT INTO funcionarios (nome, sobrenome, cpf, senha_hash, ativo, criado_em)
SELECT nome, sobrenome, cpf, @senha123, ate_dias = 0, @agora - INTERVAL desde_dias DAY
  FROM seed_pessoas;

INSERT INTO funcionario_funcoes (id_funcionario, funcao)
SELECT f.id_funcionario, fn.funcao
  FROM seed_pessoas p
  JOIN funcionarios f ON f.cpf = p.cpf
  JOIN (SELECT 'garcom' AS funcao UNION ALL SELECT 'caixa' UNION ALL SELECT 'cozinha'
        UNION ALL SELECT 'administrador') fn ON FIND_IN_SET(fn.funcao, p.funcoes);

-- Quem pode abrir comanda / receber pagamento em cada dia do histórico (o 003 entra aqui também).
CREATE TABLE seed_equipe (
    id_funcionario INT UNSIGNED,
    funcao         VARCHAR(20),
    desde_dias     INT,
    ate_dias       INT,
    peso           DECIMAL(4,2)
);

INSERT INTO seed_equipe VALUES
    (2, 'garcom', 400, 0, 1.3),   -- Jorge
    (3, 'caixa',  400, 0, 1.4);   -- Maria

INSERT INTO seed_equipe
SELECT f.id_funcionario, ff.funcao, p.desde_dias, p.ate_dias, p.peso
  FROM seed_pessoas p
  JOIN funcionarios f ON f.cpf = p.cpf
  JOIN funcionario_funcoes ff ON ff.id_funcionario = f.id_funcionario
 WHERE ff.funcao IN ('garcom', 'caixa');

-- ---------------------------------------------------------------
-- Cardápio
-- ---------------------------------------------------------------
-- grupo: como o gerador sorteia (pizza salgada, pizza doce, esfirra, bebida, alcoólica e os
-- adicionais de cada tipo de pizza). peso = popularidade. sai_ha_dias: saiu do cardápio há N dias
-- (inativo, só aparece nos pedidos antigos). entra_ha_dias: lançado há N dias.
CREATE TABLE seed_cardapio (
    id_item       INT UNSIGNED NULL,
    id_categoria  INT UNSIGNED,
    nome          VARCHAR(100),
    descricao     TEXT,
    tipo          VARCHAR(10),
    preco         DECIMAL(10,2),
    preco_antigo  DECIMAL(10,2) NULL,
    grupo         VARCHAR(20),
    peso          DECIMAL(5,2),
    sai_ha_dias   INT NULL,
    entra_ha_dias INT NULL
);

-- Itens do 003 (já existem: só entram com grupo e popularidade).
INSERT INTO seed_cardapio (id_item, id_categoria, nome, preco, grupo, peso) VALUES
    (1,  1, 'Mussarela',           45.00, 'pizza',     14),
    (2,  1, 'Calabresa',           48.00, 'pizza',     18),
    (3,  1, 'Portuguesa',          52.00, 'pizza',     12),
    (4,  2, 'Esfirra de carne',     6.50, 'esfirra',   14),
    (5,  2, 'Esfirra de queijo',    6.00, 'esfirra',   10),
    (6,  2, 'Esfirra de frango',    7.00, 'esfirra',   10),
    (7,  3, 'Refrigerante 2 L',    12.00, 'bebida',    14),
    (8,  3, 'Suco natural 500 ml',  9.00, 'bebida',     8),
    (9,  3, 'Água mineral 500 ml',  4.00, 'bebida',     6),
    (10, 4, 'Cerveja long neck',   10.00, 'alcoolica', 12),
    (11, 4, 'Vinho tinto (taça)',  15.00, 'alcoolica',  3),
    (12, 5, 'Borda de catupiry',    8.00, 'adicional_salgada', 10),
    (13, 5, 'Borda de cheddar',     8.00, 'adicional_salgada',  7),
    (14, 5, 'Bacon extra',          6.00, 'adicional_salgada',  5);

INSERT INTO seed_cardapio (id_categoria, nome, descricao, tipo, preco, grupo, peso, sai_ha_dias, entra_ha_dias) VALUES
    -- Pizzas salgadas
    (1, 'Margherita',              'Molho de tomate, mussarela de búfala, tomate e manjericão fresco',     'produto', 54.00, 'pizza', 9,  NULL, NULL),
    (1, 'Frango com Catupiry',     'Frango desfiado temperado e Catupiry',                                 'produto', 52.00, 'pizza', 16, NULL, NULL),
    (1, 'Quatro Queijos',          'Mussarela, provolone, parmesão e gorgonzola',                          'produto', 56.00, 'pizza', 10, NULL, NULL),
    (1, 'Napolitana',              'Mussarela, tomate em rodelas, parmesão e manjericão',                  'produto', 50.00, 'pizza', 5,  NULL, NULL),
    (1, 'Bacon',                   'Mussarela e bacon crocante',                                           'produto', 52.00, 'pizza', 7,  NULL, NULL),
    (1, 'Toscana',                 'Calabresa moída, mussarela e cebola',                                  'produto', 50.00, 'pizza', 6,  NULL, NULL),
    (1, 'Baiana',                  'Calabresa moída apimentada, ovo, cebola e pimenta biquinho',           'produto', 53.00, 'pizza', 4,  NULL, NULL),
    (1, 'Atum',                    'Atum sólido, cebola e azeitonas pretas',                               'produto', 55.00, 'pizza', 4,  NULL, NULL),
    (1, 'Palmito',                 'Palmito pupunha, mussarela e azeitona',                                'produto', 56.00, 'pizza', 3,  NULL, NULL),
    (1, 'Lombo Canadense',         'Lombo defumado, mussarela e Catupiry',                                 'produto', 58.00, 'pizza', 4,  NULL, NULL),
    (1, 'Moda da Casa',            'Mussarela, presunto, calabresa, bacon, milho e Catupiry',              'produto', 62.00, 'pizza', 8,  NULL, NULL),
    (1, 'Brócolis com Bacon',      'Brócolis, alho frito, bacon e mussarela',                              'produto', 55.00, 'pizza', 4,  NULL, NULL),
    (1, 'Milho com Catupiry',      'Milho verde, mussarela e Catupiry',                                    'produto', 48.00, 'pizza', 3,  NULL, NULL),
    (1, 'Escarola',                'Escarola refogada no alho, mussarela e bacon',                         'produto', 52.00, 'pizza', 2,  NULL, NULL),
    (1, 'Carne Seca com Catupiry', 'Carne seca desfiada, cebola roxa e Catupiry',                          'produto', 66.00, 'pizza', 6,  NULL, NULL),
    (1, 'Pepperoni',               'Mussarela e pepperoni fatiado',                                        'produto', 60.00, 'pizza', 6,  NULL, NULL),
    (1, 'Vegetariana',             'Mussarela, brócolis, palmito, milho, ervilha e tomate',                'produto', 54.00, 'pizza', 2,  NULL, NULL),
    (1, 'Alho e Óleo',             'Mussarela, alho frito, azeite e parmesão',                             'produto', 47.00, 'pizza', 2,  NULL, NULL),
    (1, 'Strogonoff de Frango',    'Strogonoff de frango, mussarela e batata palha',                       'produto', 56.00, 'pizza', 4,  60,   NULL),
    (1, 'Costela com Cebola Caramelizada', 'Costela bovina desfiada, cebola caramelizada e mussarela',     'produto', 68.00, 'pizza', 7,  NULL, 30),
    -- Pizzas doces (também em ½, só entre doces)
    (1, 'Chocolate',               'Chocolate ao leite e granulado',                                       'produto', 48.00, 'pizza_doce', 5, NULL, NULL),
    (1, 'Prestígio',               'Chocolate ao leite e coco ralado',                                     'produto', 50.00, 'pizza_doce', 4, NULL, NULL),
    (1, 'Romeu e Julieta',         'Mussarela e goiabada cascão',                                          'produto', 47.00, 'pizza_doce', 3, NULL, NULL),
    (1, 'Banana com Canela',       'Banana, açúcar, canela e leite condensado',                            'produto', 45.00, 'pizza_doce', 3, NULL, NULL),
    (1, 'Brigadeiro',              'Chocolate, brigadeiro cremoso e granulado',                            'produto', 50.00, 'pizza_doce', 4, NULL, NULL),
    (1, 'Morango com Chocolate',   'Chocolate ao leite e morangos frescos',                                'produto', 56.00, 'pizza_doce', 3, NULL, NULL),
    -- Esfirras
    (2, 'Esfirra de calabresa',    'Calabresa moída com cebola',                                           'produto',  6.50, 'esfirra', 6, NULL, NULL),
    (2, 'Esfirra de carne com queijo', 'Carne temperada e mussarela',                                      'produto',  7.50, 'esfirra', 6, NULL, NULL),
    (2, 'Esfirra de escarola',     'Escarola refogada no alho',                                            'produto',  6.50, 'esfirra', 2, NULL, NULL),
    (2, 'Esfirra de palmito',      'Palmito com molho branco',                                             'produto',  7.50, 'esfirra', 2, NULL, NULL),
    (2, 'Esfirra bauru',           'Presunto, mussarela e tomate',                                         'produto',  7.00, 'esfirra', 3, NULL, NULL),
    (2, 'Esfirra de zaatar',       'Zaatar, azeite e cebola',                                              'produto',  6.00, 'esfirra', 1, NULL, NULL),
    (2, 'Esfirra de espinafre',    'Espinafre refogado com ricota',                                        'produto',  7.00, 'esfirra', 1, 50,   NULL),
    (2, 'Esfirra de chocolate',    'Chocolate ao leite e granulado',                                       'produto',  8.00, 'esfirra', 3, NULL, NULL),
    -- Bebidas
    (3, 'Refrigerante lata 350 ml', 'Cola, guaraná, laranja ou limão',                                     'produto',  6.00, 'bebida', 16, NULL, NULL),
    (3, 'Refrigerante 600 ml',     'Cola ou guaraná',                                                      'produto',  8.00, 'bebida', 5,  NULL, NULL),
    (3, 'Água com gás 500 ml',     'Garrafa de 500 ml',                                                    'produto',  4.50, 'bebida', 3,  NULL, NULL),
    (3, 'Suco natural 1 L',        'Jarra de laranja, limão, maracujá ou abacaxi',                         'produto', 16.00, 'bebida', 4,  NULL, NULL),
    (3, 'Chá gelado 450 ml',       'Limão ou pêssego',                                                     'produto',  7.00, 'bebida', 3,  NULL, NULL),
    (3, 'Suco de uva integral 300 ml', 'Garrafa de 300 ml',                                                'produto',  8.00, 'bebida', 2,  NULL, NULL),
    (3, 'Água tônica lata 350 ml', 'Lata de 350 ml',                                                       'produto',  6.00, 'bebida', 1,  NULL, NULL),
    -- Alcoólicas
    (4, 'Cerveja 600 ml',          'Garrafa de 600 ml, pilsen',                                            'produto', 16.00, 'alcoolica', 14, NULL, NULL),
    (4, 'Chope 300 ml',            'Chope claro',                                                          'produto', 11.00, 'alcoolica', 6,  NULL, NULL),
    (4, 'Cerveja artesanal IPA 500 ml', 'Cervejaria da região',                                            'produto', 24.00, 'alcoolica', 3,  NULL, NULL),
    (4, 'Cerveja sem álcool long neck', 'Garrafa de 355 ml',                                               'produto', 10.00, 'alcoolica', 1,  NULL, NULL),
    (4, 'Vinho tinto (garrafa)',   'Cabernet Sauvignon, 750 ml',                                           'produto', 75.00, 'alcoolica', 2,  NULL, NULL),
    (4, 'Vinho branco (taça)',     'Taça de 150 ml',                                                       'produto', 15.00, 'alcoolica', 1,  NULL, NULL),
    (4, 'Caipirinha',              'Limão, cachaça, açúcar e gelo',                                        'produto', 22.00, 'alcoolica', 5,  NULL, NULL),
    (4, 'Caipiroska',              'Limão ou morango, vodca, açúcar e gelo',                               'produto', 25.00, 'alcoolica', 3,  NULL, NULL),
    (4, 'Gin tônica',              'Gin, água tônica, limão e especiarias',                                'produto', 28.00, 'alcoolica', 2,  NULL, NULL),
    -- Adicionais
    (5, 'Borda de cream cheese',   'Borda recheada com cream cheese',                                      'adicional', 10.00, 'adicional_salgada', 4, NULL, NULL),
    (5, 'Mussarela extra',         'Porção extra de mussarela',                                            'adicional',  8.00, 'adicional_salgada', 3, NULL, NULL),
    (5, 'Calabresa extra',         'Porção extra de calabresa',                                            'adicional',  7.00, 'adicional_salgada', 2, NULL, NULL),
    (5, 'Borda de requeijão',      'Borda recheada com requeijão cremoso',                                 'adicional',  7.00, 'adicional_salgada', 4, 70,   NULL),
    (5, 'Borda de chocolate',      'Borda recheada com chocolate ao leite',                                'adicional', 10.00, 'adicional_doce',    5, NULL, NULL),
    (5, 'Borda de doce de leite',  'Borda recheada com doce de leite',                                     'adicional', 10.00, 'adicional_doce',    3, NULL, NULL);

INSERT INTO itens_cardapio (id_categoria, nome, descricao, tipo, preco, ativo)
SELECT id_categoria, nome, descricao, tipo, preco, sai_ha_dias IS NULL
  FROM seed_cardapio
 WHERE id_item IS NULL;

UPDATE seed_cardapio s
  JOIN itens_cardapio i ON i.id_categoria = s.id_categoria AND i.nome = s.nome
   SET s.id_item = i.id_item;

-- Preço antes do reajuste (cerca de 8% menor, arredondado em R$ 0,50).
UPDATE seed_cardapio SET preco_antigo = GREATEST(0.50, ROUND(preco / 1.08 * 2) / 2);

-- Bordas e extras salgados nas pizzas salgadas; bordas doces nas doces.
INSERT IGNORE INTO item_adicionais_permitidos (id_item, id_adicional)
SELECT p.id_item, a.id_item
  FROM seed_cardapio p
  JOIN seed_cardapio a ON a.grupo = CONCAT('adicional_', IF(p.grupo = 'pizza', 'salgada', 'doce'))
 WHERE p.grupo IN ('pizza', 'pizza_doce');

-- Observações que o garçom costuma anotar, por tipo de item.
CREATE TABLE seed_observacoes (grupo VARCHAR(20), texto VARCHAR(255));
INSERT INTO seed_observacoes VALUES
    ('pizza', 'sem cebola'), ('pizza', 'bem assada'), ('pizza', 'pouco molho'), ('pizza', 'sem azeitona'),
    ('pizza', 'cortar em 12 pedaços'), ('pizza', 'massa fina'), ('pizza', 'sem orégano'),
    ('pizza', 'caprichar no queijo'), ('pizza', 'metade sem cebola'), ('pizza', 'sem pimenta'),
    ('pizza_doce', 'pouco açúcar'), ('pizza_doce', 'cortar em 8 pedaços'), ('pizza_doce', 'levar junto com a salgada'),
    ('esfirra', 'bem assadas'), ('esfirra', 'sem cebola'), ('esfirra', 'com limão à parte'), ('esfirra', 'abertas'),
    ('bebida', 'com gelo e limão'), ('bebida', 'sem gelo'), ('bebida', 'bem gelado'),
    ('bebida', 'trazer copos para todos'), ('bebida', 'servir junto com a pizza'),
    ('alcoolica', 'bem gelada'), ('alcoolica', 'trazer dois copos'), ('alcoolica', 'copo com gelo'),
    ('alcoolica', 'trazer junto com a pizza');

CREATE TABLE seed_motivos (tipo VARCHAR(20), texto VARCHAR(255));
INSERT INTO seed_motivos VALUES
    ('comanda', 'Comanda aberta na mesa errada'), ('comanda', 'Cliente foi embora antes de pedir'),
    ('comanda', 'Comanda aberta em duplicidade'), ('comanda', 'Cliente decidiu pedir para retirada'),
    ('comanda', 'Aberta por engano'),
    ('pedido', 'Cliente desistiu'), ('pedido', 'Pedido anotado duas vezes'),
    ('pedido', 'Pedido lançado na comanda errada'), ('pedido', 'Demora na cozinha, cliente desistiu'),
    ('item', 'Item em falta'), ('item', 'Cliente desistiu do item'), ('item', 'Item anotado errado'),
    ('quantidade', 'Cliente pediu menos'), ('quantidade', 'Quantidade anotada errada');

-- ---------------------------------------------------------------
-- Mesas
-- ---------------------------------------------------------------
INSERT INTO mesas (numero, capacidade, ativa) VALUES
    (7, 2, TRUE), (8, 2, TRUE), (9, 4, TRUE), (10, 4, TRUE), (11, 4, TRUE), (12, 4, TRUE),
    (13, 6, TRUE), (14, 6, TRUE), (15, 4, FALSE), (16, 4, TRUE), (17, 8, TRUE), (18, 4, TRUE),
    (19, 4, TRUE), (20, 10, TRUE);

-- ---------------------------------------------------------------
-- Nomes dos clientes (combinações de nomes e sobrenomes comuns)
-- ---------------------------------------------------------------
CREATE TABLE seed_nomes (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(40));
INSERT INTO seed_nomes (nome) VALUES
    ('Ana'), ('Maria'), ('Juliana'), ('Fernanda'), ('Mariana'), ('Beatriz'), ('Amanda'), ('Bruna'),
    ('Gabriela'), ('Larissa'), ('Letícia'), ('Camila'), ('Aline'), ('Jéssica'), ('Natália'), ('Vanessa'),
    ('Patrícia'), ('Tatiane'), ('Carolina'), ('Isabela'), ('Luana'), ('Rafaela'), ('Daniela'), ('Priscila'),
    ('Sofia'), ('Helena'), ('Alice'), ('Laura'), ('Manuela'), ('Valentina'), ('Lívia'), ('Heloísa'),
    ('Simone'), ('Cristina'), ('Adriana'), ('Luciana'), ('Sandra'), ('Márcia'), ('Regina'), ('Rosana'),
    ('João'), ('José'), ('Pedro'), ('Lucas'), ('Gabriel'), ('Mateus'), ('Guilherme'), ('Rafael'),
    ('Felipe'), ('Bruno'), ('Gustavo'), ('Rodrigo'), ('Leonardo'), ('Thiago'), ('Diego'), ('Marcelo'),
    ('Eduardo'), ('Vinícius'), ('André'), ('Fábio'), ('Ricardo'), ('Alexandre'), ('Carlos'), ('Paulo'),
    ('Luiz'), ('Fernando'), ('Daniel'), ('Murilo'), ('Caio'), ('Henrique'), ('Arthur'), ('Davi'),
    ('Bernardo'), ('Heitor'), ('Enzo'), ('Samuel'), ('Antônio'), ('Francisco'), ('Sérgio'), ('Roberto'),
    ('Renato'), ('Márcio'), ('Wagner'), ('Leandro'), ('Otávio'), ('Igor');

CREATE TABLE seed_sobrenomes (id INT AUTO_INCREMENT PRIMARY KEY, sobrenome VARCHAR(40));
INSERT INTO seed_sobrenomes (sobrenome) VALUES
    ('Silva'), ('Santos'), ('Oliveira'), ('Souza'), ('Rodrigues'), ('Ferreira'), ('Alves'), ('Pereira'),
    ('Lima'), ('Gomes'), ('Costa'), ('Ribeiro'), ('Martins'), ('Carvalho'), ('Almeida'), ('Lopes'),
    ('Soares'), ('Fernandes'), ('Vieira'), ('Barbosa'), ('Rocha'), ('Dias'), ('Nascimento'), ('Andrade'),
    ('Moreira'), ('Nunes'), ('Marques'), ('Machado'), ('Mendes'), ('Freitas'), ('Cardoso'), ('Ramos'),
    ('Gonçalves'), ('Santana'), ('Teixeira'), ('Correia'), ('Araújo'), ('Pinto'), ('Moraes'), ('Batista'),
    ('Cavalcanti'), ('Monteiro'), ('Campos'), ('Rezende'), ('Prado'), ('Duarte'), ('Fonseca'), ('Bueno'),
    ('Toledo'), ('Camargo'), ('Godoy'), ('Siqueira'), ('Pacheco'), ('Brandão'), ('Castro'), ('Miranda'),
    ('Tavares'), ('Peixoto'), ('Queiroz'), ('Sampaio');

SET @qtd_nomes      = (SELECT COUNT(*) FROM seed_nomes);
SET @qtd_sobrenomes = (SELECT COUNT(*) FROM seed_sobrenomes);

-- Mesa usada como "escolha" temporária ao montar reservas de várias mesas.
CREATE TABLE seed_escolha (id_mesa INT UNSIGNED PRIMARY KEY, capacidade INT);

-- ---------------------------------------------------------------
-- Gerador (procedimentos temporários, apagados no fim)
-- ---------------------------------------------------------------
DELIMITER $$

CREATE FUNCTION seed_nome_cliente() RETURNS VARCHAR(100) NOT DETERMINISTIC
BEGIN
    DECLARE v_nome, v_sobrenome VARCHAR(40);
    DECLARE v_i, v_j INT;
    SET v_i = 1 + FLOOR(RAND() * @qtd_nomes);
    SET v_j = 1 + FLOOR(RAND() * @qtd_sobrenomes);
    SELECT nome INTO v_nome FROM seed_nomes WHERE id = v_i;
    SELECT sobrenome INTO v_sobrenome FROM seed_sobrenomes WHERE id = v_j;
    RETURN CONCAT(v_nome, ' ', v_sobrenome);
END$$

-- Funcionário com a função que trabalhava na pizzaria há p_dias dias (sorteio pelo peso).
CREATE FUNCTION seed_funcionario(p_funcao VARCHAR(20), p_dias INT) RETURNS INT NOT DETERMINISTIC
BEGIN
    DECLARE v_id INT;
    SELECT id_funcionario INTO v_id
      FROM seed_equipe
     WHERE funcao = p_funcao AND p_dias <= desde_dias AND p_dias >= ate_dias
     ORDER BY -LN(1 - RAND()) / peso
     LIMIT 1;
    RETURN v_id;
END$$

CREATE FUNCTION seed_motivo(p_tipo VARCHAR(20)) RETURNS VARCHAR(255) NOT DETERMINISTIC
BEGIN
    DECLARE v_texto VARCHAR(255);
    SELECT texto INTO v_texto FROM seed_motivos WHERE tipo = p_tipo ORDER BY RAND() LIMIT 1;
    RETURN v_texto;
END$$

-- Item do grupo que estava no cardápio há p_dias dias, sorteado pela popularidade, com o preço da época.
CREATE PROCEDURE seed_sortear_item(IN p_grupo VARCHAR(20), IN p_dias INT, OUT o_item INT, OUT o_preco DECIMAL(10,2))
BEGIN
    SELECT id_item, IF(p_dias > @dias_reajuste, preco_antigo, preco)
      INTO o_item, o_preco
      FROM seed_cardapio
     WHERE grupo = p_grupo
       AND (sai_ha_dias IS NULL OR p_dias > sai_ha_dias)
       AND (entra_ha_dias IS NULL OR p_dias <= entra_ha_dias)
     ORDER BY -LN(1 - RAND()) / peso
     LIMIT 1;
END$$

-- Uma linha do pedido: item (ou ½ + ½ nas pizzas), quantidade, observação, adicionais e,
-- às vezes, uma edição registrada no histórico (CA05).
CREATE PROCEDURE seed_linha(IN p_pedido INT, IN p_grupo VARCHAR(20), IN p_dias INT, IN p_qmin INT,
                            IN p_qmax INT, IN p_pode_editar BOOLEAN, IN p_func INT, IN p_quando DATETIME)
BEGIN
    DECLARE v_item, v_item2, v_adicional, v_linha, v_qtd INT;
    DECLARE v_preco, v_preco2, v_preco_adicional DECIMAL(10,2);
    DECLARE v_meio BOOLEAN DEFAULT FALSE;
    DECLARE v_pizza BOOLEAN;
    DECLARE v_obs VARCHAR(255) DEFAULT NULL;
    DECLARE v_nome VARCHAR(100);

    SET v_pizza = p_grupo IN ('pizza', 'pizza_doce');
    CALL seed_sortear_item(p_grupo, p_dias, v_item, v_preco);
    SET v_qtd = p_qmin + FLOOR(RAND() * (p_qmax - p_qmin + 1));

    IF v_pizza AND RAND() < 0.25 THEN
        CALL seed_sortear_item(p_grupo, p_dias, v_item2, v_preco2);
        SET v_meio = v_item2 <> v_item;
    END IF;

    IF RAND() < 0.12 THEN
        SELECT texto INTO v_obs FROM seed_observacoes WHERE grupo = p_grupo ORDER BY RAND() LIMIT 1;
    END IF;

    -- ½: soma de preço ÷ 2 de cada sabor, arredondada no centavo (pedidos_preco_fracionado).
    INSERT INTO pedido_itens (id_pedido, id_item, quantidade, preco_unitario, observacao)
    VALUES (p_pedido, v_item, v_qtd, IF(v_meio, ROUND((v_preco + v_preco2) / 2, 2), v_preco), v_obs);
    SET v_linha = LAST_INSERT_ID();

    IF v_meio THEN
        INSERT INTO pedido_item_sabores (id_pedido_item, posicao, id_item, preco_unitario)
        VALUES (v_linha, 1, v_item, v_preco), (v_linha, 2, v_item2, v_preco2);
    END IF;

    IF v_pizza AND RAND() < 0.22 THEN
        CALL seed_sortear_item(IF(p_grupo = 'pizza', 'adicional_salgada', 'adicional_doce'), p_dias, v_adicional, v_preco_adicional);
        INSERT INTO pedido_item_adicionais (id_pedido_item, id_adicional, preco_unitario)
        VALUES (v_linha, v_adicional, v_preco_adicional);
        IF p_grupo = 'pizza' AND RAND() < 0.15 THEN
            CALL seed_sortear_item('adicional_salgada', p_dias, v_adicional, v_preco_adicional);
            INSERT IGNORE INTO pedido_item_adicionais (id_pedido_item, id_adicional, preco_unitario)
            VALUES (v_linha, v_adicional, v_preco_adicional);
        END IF;
    END IF;

    IF p_pode_editar AND NOT v_meio THEN
        SELECT nome INTO v_nome FROM itens_cardapio WHERE id_item = v_item;
        IF RAND() < 0.02 THEN
            UPDATE pedido_itens SET cancelado = TRUE WHERE id_pedido_item = v_linha;
            INSERT INTO pedido_historico (id_pedido, id_funcionario, acao, motivo, detalhes, criado_em)
            VALUES (p_pedido, p_func, 'edicao', seed_motivo('item'), CONCAT(v_nome, ': item cancelado'),
                    p_quando + INTERVAL (2 + FLOOR(RAND() * 6)) MINUTE);
        ELSEIF RAND() < 0.03 THEN
            INSERT INTO pedido_historico (id_pedido, id_funcionario, acao, motivo, detalhes, criado_em)
            VALUES (p_pedido, p_func, 'edicao', seed_motivo('quantidade'),
                    CONCAT(v_nome, ': quantidade ', v_qtd + 1, ' → ', v_qtd),
                    p_quando + INTERVAL (1 + FLOOR(RAND() * 5)) MINUTE);
        END IF;
    END IF;
END$$

-- Uma comanda completa.
--   p_situacao 'encerrada': pedidos entregues (ou cancelados) e o pagamento no fim (p_duracao min).
--   p_situacao 'cancelada': sem pedidos, com motivo.
--   p_situacao 'aberta':    aberta há p_duracao min; o último pedido está na cozinha.
--   p_mesa NULL sorteia uma mesa ativa.
CREATE PROCEDURE seed_comanda(IN p_dias INT, IN p_numero INT, IN p_aberta DATETIME, IN p_duracao INT,
                              IN p_tipo VARCHAR(10), IN p_situacao VARCHAR(10), IN p_mesa INT)
BEGIN
    DECLARE v_mesa INT DEFAULT p_mesa;
    DECLARE v_func, v_caixa, v_comanda, v_pedido, v_n, v_k, v_espaco, v_idade INT;
    DECLARE v_criado, v_anterior, v_atualizado, v_fim DATETIME;
    DECLARE v_status VARCHAR(12);
    DECLARE v_esfirras BOOLEAN;
    DECLARE v_r DOUBLE;
    DECLARE v_total DECIMAL(10,2);

    IF p_tipo = 'mesa' THEN
        IF v_mesa IS NULL THEN
            SELECT id_mesa INTO v_mesa FROM mesas WHERE ativa ORDER BY RAND() LIMIT 1;
        END IF;
        SET v_func = seed_funcionario('garcom', p_dias);
    ELSE
        SET v_mesa = NULL;
        SET v_func = seed_funcionario('caixa', p_dias);
    END IF;
    SET v_caixa = seed_funcionario('caixa', p_dias);

    IF p_situacao = 'cancelada' THEN
        INSERT INTO comandas (numero, tipo, id_mesa, nome_cliente, status, aberta_em, id_func_abertura,
                              encerrada_em, id_func_cancelamento, motivo_cancelamento)
        VALUES (p_numero, p_tipo, v_mesa, seed_nome_cliente(), 'cancelada', p_aberta, v_func,
                p_aberta + INTERVAL (2 + FLOOR(RAND() * 13)) MINUTE, v_func, seed_motivo('comanda'));
    ELSE
        SET v_fim = IF(p_situacao = 'aberta', NULL, p_aberta + INTERVAL p_duracao MINUTE);
        INSERT INTO comandas (numero, tipo, id_mesa, nome_cliente, status, aberta_em, id_func_abertura, encerrada_em)
        VALUES (p_numero, p_tipo, v_mesa, seed_nome_cliente(), p_situacao, p_aberta, v_func, v_fim);
        SET v_comanda = LAST_INSERT_ID();

        IF p_tipo = 'mesa' THEN
            SET v_n = 1 + (RAND() < 0.6) + (RAND() < 0.3) + (RAND() < 0.1);
        ELSE
            SET v_n = 1 + (RAND() < 0.1);
        END IF;
        IF p_situacao = 'aberta' THEN
            SET v_n = LEAST(v_n, 1 + FLOOR(GREATEST(p_duracao - 15, 0) / 25));
        END IF;

        -- Os pedidos se espalham pela permanência e cada um é entregue em 10–25 min,
        -- antes do pagamento (RN04: só se paga com tudo entregue ou cancelado).
        SET v_esfirras = RAND() < 0.18;
        SET v_espaco = GREATEST(0, p_duracao - 40);
        SET v_anterior = p_aberta;
        SET v_k = 1;
        WHILE v_k <= v_n DO
            SET v_criado = p_aberta + INTERVAL (3 + FLOOR((v_k - 1) * v_espaco / v_n) + FLOOR(RAND() * 6)) MINUTE
                           + INTERVAL FLOOR(RAND() * 60) SECOND;
            IF p_situacao = 'aberta' AND v_k = v_n AND v_k > 1 THEN
                -- comanda aberta: o último pedido acabou de ser anotado
                SET v_criado = @agora - INTERVAL (1 + FLOOR(RAND() * 24)) MINUTE;
            END IF;
            SET v_criado = GREATEST(v_criado, v_anterior + INTERVAL 2 MINUTE);
            IF p_situacao = 'aberta' THEN
                SET v_criado = LEAST(v_criado, @agora - INTERVAL 1 MINUTE);
            END IF;
            SET v_anterior = v_criado;

            IF p_situacao = 'aberta' AND v_k = v_n THEN
                SET v_idade = TIMESTAMPDIFF(MINUTE, v_criado, @agora);
                IF v_idade < 6 THEN
                    SET v_status = 'pendente', v_atualizado = v_criado;
                ELSEIF v_idade < 20 THEN
                    SET v_status = 'em_preparo', v_atualizado = v_criado + INTERVAL 3 MINUTE;
                ELSE
                    SET v_status = 'pronto', v_atualizado = v_criado + INTERVAL 18 MINUTE;
                END IF;
            ELSEIF v_k > 1 AND RAND() < 0.04 THEN
                SET v_status = 'cancelado', v_atualizado = v_criado + INTERVAL (1 + FLOOR(RAND() * 6)) MINUTE;
            ELSE
                SET v_status = 'entregue', v_atualizado = v_criado + INTERVAL (10 + FLOOR(RAND() * 16)) MINUTE;
            END IF;

            INSERT INTO pedidos (id_comanda, status, criado_em, atualizado_em)
            VALUES (v_comanda, v_status, v_criado, v_atualizado);
            SET v_pedido = LAST_INSERT_ID();

            IF v_status = 'cancelado' THEN
                INSERT INTO pedido_historico (id_pedido, id_funcionario, acao, motivo, detalhes, criado_em)
                VALUES (v_pedido, v_func, 'cancelamento', seed_motivo('pedido'), 'Status anterior: pendente', v_atualizado);
            END IF;

            IF v_k = 1 THEN
                -- Primeiro pedido: a comida principal e a bebida. A 1ª linha nunca é cancelada,
                -- então toda comanda encerrada tem valor > 0 (ck_pagamentos_valor).
                IF p_tipo = 'retirada' THEN
                    CALL seed_linha(v_pedido, 'pizza', p_dias, 1, 1, FALSE, v_func, v_criado);
                    IF RAND() < 0.45 THEN CALL seed_linha(v_pedido, 'pizza', p_dias, 1, 1, TRUE, v_func, v_criado); END IF;
                    IF RAND() < 0.12 THEN CALL seed_linha(v_pedido, 'pizza_doce', p_dias, 1, 1, TRUE, v_func, v_criado); END IF;
                    IF RAND() < 0.6 THEN CALL seed_linha(v_pedido, 'bebida', p_dias, 1, 2, TRUE, v_func, v_criado); END IF;
                ELSEIF v_esfirras THEN
                    CALL seed_linha(v_pedido, 'esfirra', p_dias, 3, 10, FALSE, v_func, v_criado);
                    IF RAND() < 0.6 THEN CALL seed_linha(v_pedido, 'esfirra', p_dias, 2, 8, TRUE, v_func, v_criado); END IF;
                    IF RAND() < 0.3 THEN CALL seed_linha(v_pedido, 'esfirra', p_dias, 2, 6, TRUE, v_func, v_criado); END IF;
                    CALL seed_linha(v_pedido, IF(RAND() < 0.6, 'bebida', 'alcoolica'), p_dias, 1, 2, TRUE, v_func, v_criado);
                ELSE
                    CALL seed_linha(v_pedido, 'pizza', p_dias, 1, IF(RAND() < 0.08, 2, 1), FALSE, v_func, v_criado);
                    IF RAND() < 0.35 THEN CALL seed_linha(v_pedido, 'pizza', p_dias, 1, 1, TRUE, v_func, v_criado); END IF;
                    CALL seed_linha(v_pedido, IF(RAND() < 0.55, 'bebida', 'alcoolica'), p_dias, 1, 3, TRUE, v_func, v_criado);
                    IF RAND() < 0.5 THEN
                        CALL seed_linha(v_pedido, IF(RAND() < 0.5, 'bebida', 'alcoolica'), p_dias, 1, 2, TRUE, v_func, v_criado);
                    END IF;
                END IF;
            ELSE
                -- Pedidos seguintes: mais bebida, a pizza doce no fim ou "mais uma".
                SET v_r = RAND();
                IF v_r < 0.55 THEN
                    CALL seed_linha(v_pedido, IF(RAND() < 0.4, 'bebida', 'alcoolica'), p_dias, 1, 3, v_status <> 'cancelado', v_func, v_criado);
                    IF RAND() < 0.3 THEN
                        CALL seed_linha(v_pedido, 'bebida', p_dias, 1, 2, v_status <> 'cancelado', v_func, v_criado);
                    END IF;
                ELSEIF v_r < 0.8 THEN
                    CALL seed_linha(v_pedido, 'pizza_doce', p_dias, 1, 1, v_status <> 'cancelado', v_func, v_criado);
                ELSEIF v_esfirras THEN
                    CALL seed_linha(v_pedido, 'esfirra', p_dias, 2, 6, v_status <> 'cancelado', v_func, v_criado);
                ELSE
                    CALL seed_linha(v_pedido, 'pizza', p_dias, 1, 1, v_status <> 'cancelado', v_func, v_criado);
                END IF;
            END IF;

            SET v_k = v_k + 1;
        END WHILE;

        IF p_situacao = 'encerrada' THEN
            -- Paga só depois da última entrega.
            SELECT GREATEST(v_fim, MAX(atualizado_em) + INTERVAL (2 + FLOOR(RAND() * 6)) MINUTE)
              INTO v_atualizado
              FROM pedidos WHERE id_comanda = v_comanda;
            IF v_atualizado > v_fim THEN
                SET v_fim = v_atualizado;
                UPDATE comandas SET encerrada_em = v_fim WHERE id_comanda = v_comanda;
            END IF;

            -- Mesmo cálculo do sistema: pedidos e itens não cancelados, quantidade × (preço + adicionais).
            SELECT SUM(pi.quantidade * (pi.preco_unitario + COALESCE(
                       (SELECT SUM(a.preco_unitario) FROM pedido_item_adicionais a
                         WHERE a.id_pedido_item = pi.id_pedido_item), 0)))
              INTO v_total
              FROM pedido_itens pi
              JOIN pedidos p ON p.id_pedido = pi.id_pedido
             WHERE p.id_comanda = v_comanda AND p.status <> 'cancelado' AND NOT pi.cancelado;

            SET v_r = RAND();
            INSERT INTO pagamentos (id_comanda, valor_total, forma_pagamento, pago_em, id_funcionario)
            VALUES (v_comanda, v_total,
                    CASE WHEN v_r < 0.42 THEN 'pix' WHEN v_r < 0.66 THEN 'cartao_credito'
                         WHEN v_r < 0.88 THEN 'cartao_debito' ELSE 'dinheiro' END,
                    v_fim, v_caixa);
        END IF;
    END IF;
END$$

-- Um dia de funcionamento no passado: quantidade pelo dia da semana, tendência de crescimento
-- ao longo do período, datas comemorativas e dias fechados.
CREATE PROCEDURE seed_gerar_historico()
BEGIN
    DECLARE d INT DEFAULT @dias_historico;
    DECLARE v_dia DATE;
    DECLARE v_base DOUBLE;
    DECLARE v_qtd, v_n, v_minuto, v_duracao INT;
    DECLARE v_tipo VARCHAR(10);

    WHILE d >= 1 DO
        SET v_dia = CURDATE() - INTERVAL d DAY;
        SET v_base = ELT(DAYOFWEEK(v_dia), 48, 0, 20, 24, 28, 50, 60);   -- dom, seg (fechado), ter ... sáb
        IF DATE_FORMAT(v_dia, '%m-%d') IN ('12-24', '12-25', '12-31', '01-01') THEN
            SET v_base = 0;
        ELSEIF DATE_FORMAT(v_dia, '%m-%d') = '06-12'                                       -- Dia dos Namorados
            OR (DAYOFWEEK(v_dia) = 1 AND MONTH(v_dia) IN (5, 8) AND DAY(v_dia) BETWEEN 8 AND 14) -- Mães e Pais
            OR DATE_FORMAT(v_dia, '%m-%d') = '07-10' THEN                                  -- Dia da Pizza
            SET v_base = GREATEST(v_base, 40) * 1.6;
        END IF;

        SET v_qtd = ROUND(v_base * (0.85 + 0.15 * (@dias_historico - d) / @dias_historico) * (0.8 + RAND() * 0.4));
        SET v_n = 1;
        WHILE v_n <= v_qtd DO
            SET v_tipo = IF(RAND() < 0.22, 'retirada', 'mesa');
            SET v_minuto = FLOOR((RAND() + RAND() + RAND()) / 3 * 330);            -- 18h00 a 23h30
            SET v_duracao = IF(v_tipo = 'mesa', 50 + FLOOR(RAND() * 80), 32 + FLOOR(RAND() * 18));
            CALL seed_comanda(d, v_n,
                              v_dia + INTERVAL 18 HOUR + INTERVAL v_minuto MINUTE + INTERVAL FLOOR(RAND() * 60) SECOND,
                              v_duracao, v_tipo, IF(RAND() < 0.025, 'cancelada', 'encerrada'), NULL);
            SET v_n = v_n + 1;
        END WHILE;
        SET d = d - 1;
    END WHILE;
END$$

-- Hoje: comandas encerradas nas últimas horas e algumas abertas, com pedidos na cozinha.
CREATE PROCEDURE seed_gerar_hoje()
BEGIN
    DECLARE v_i INT DEFAULT 1;
    DECLARE v_tipo VARCHAR(10);
    DECLARE v_duracao INT;

    WHILE v_i <= 18 DO
        SET v_tipo = IF(RAND() < 0.25, 'retirada', 'mesa');
        SET v_duracao = IF(v_tipo = 'mesa', 50 + FLOOR(RAND() * 60), 32 + FLOOR(RAND() * 15));
        CALL seed_comanda(0, 0, @agora - INTERVAL (v_duracao + 15 + FLOOR(RAND() * 300)) MINUTE, v_duracao,
                          v_tipo, IF(v_i = 7, 'cancelada', 'encerrada'), NULL);
        SET v_i = v_i + 1;
    END WHILE;

    -- Abertas: números a partir do 10 (o 004 usa 1, 2 e 3 abertas).
    CALL seed_comanda(0, 10, @agora - INTERVAL 12 MINUTE, 12, 'mesa', 'aberta', (SELECT id_mesa FROM mesas WHERE numero = 7));
    CALL seed_comanda(0, 11, @agora - INTERVAL 27 MINUTE, 27, 'mesa', 'aberta', (SELECT id_mesa FROM mesas WHERE numero = 9));
    CALL seed_comanda(0, 12, @agora - INTERVAL 41 MINUTE, 41, 'mesa', 'aberta', (SELECT id_mesa FROM mesas WHERE numero = 11));
    CALL seed_comanda(0, 13, @agora - INTERVAL 58 MINUTE, 58, 'mesa', 'aberta', (SELECT id_mesa FROM mesas WHERE numero = 13));
    CALL seed_comanda(0, 14, @agora - INTERVAL 76 MINUTE, 76, 'mesa', 'aberta', (SELECT id_mesa FROM mesas WHERE numero = 16));
    CALL seed_comanda(0, 15, @agora - INTERVAL 97 MINUTE, 97, 'mesa', 'aberta', (SELECT id_mesa FROM mesas WHERE numero = 18));
    CALL seed_comanda(0, 16, @agora - INTERVAL 14 MINUTE, 14, 'retirada', 'aberta', NULL);
END$$

-- Reservas do passado e dos próximos 30 dias, sem sobrepor outra reserva na mesma mesa (RN05).
-- Grupo pequeno: a menor mesa que comporta. Grupo grande: as maiores mesas livres, até 3.
CREATE PROCEDURE seed_gerar_reservas()
BEGIN
    DECLARE d INT DEFAULT @dias_historico;
    DECLARE v_dia DATE;
    DECLARE v_qtd, v_i, v_pessoas, v_soma, v_j, v_reserva INT;
    DECLARE v_inicio, v_fim, v_criado DATETIME;

    WHILE d >= -30 DO
        SET v_dia = CURDATE() - INTERVAL d DAY;
        SET v_qtd = CASE DAYOFWEEK(v_dia)
                        WHEN 2 THEN 0
                        WHEN 6 THEN 2 + FLOOR(RAND() * 5)
                        WHEN 7 THEN 2 + FLOOR(RAND() * 5)
                        WHEN 1 THEN 1 + FLOOR(RAND() * 4)
                        ELSE FLOOR(RAND() * 2.5)
                    END;
        IF d < -14 THEN
            SET v_qtd = FLOOR(v_qtd / 2);   -- quanto mais longe, menos reservas feitas
        END IF;
        IF DATE_FORMAT(v_dia, '%m-%d') IN ('12-24', '12-25', '12-31', '01-01') THEN
            SET v_qtd = 0;
        END IF;

        SET v_i = 1;
        WHILE v_i <= v_qtd DO
            SET v_inicio = v_dia + INTERVAL 19 HOUR + INTERVAL (FLOOR(RAND() * 5) * 30) MINUTE;
            SET v_fim = v_inicio + INTERVAL IF(RAND() < 0.7, 120, 150) MINUTE;
            SET v_pessoas = IF(RAND() < 0.12, 9 + FLOOR(RAND() * 10), 2 + FLOOR(RAND() * 7));

            IF d > 0 OR v_inicio >= @agora + INTERVAL 2 HOUR THEN
                DELETE FROM seed_escolha;
                IF v_pessoas <= 10 THEN
                    INSERT INTO seed_escolha
                    SELECT m.id_mesa, m.capacidade
                      FROM mesas m
                     WHERE m.ativa AND m.capacidade >= v_pessoas
                       AND NOT EXISTS (SELECT 1 FROM reserva_mesas rm JOIN reservas r ON r.id_reserva = rm.id_reserva
                                        WHERE rm.id_mesa = m.id_mesa AND v_inicio < r.fim_em AND v_fim > r.inicio_em)
                       AND (d <> 0 OR NOT EXISTS (SELECT 1 FROM comandas c WHERE c.id_mesa = m.id_mesa AND c.status = 'aberta'))
                     ORDER BY m.capacidade, RAND()
                     LIMIT 1;
                ELSE
                    SET v_j = 1;
                    WHILE v_j <= 3 AND COALESCE((SELECT SUM(capacidade) FROM seed_escolha), 0) < v_pessoas DO
                        INSERT INTO seed_escolha
                        SELECT m.id_mesa, m.capacidade
                          FROM mesas m
                         WHERE m.ativa
                           AND m.id_mesa NOT IN (SELECT id_mesa FROM seed_escolha)
                           AND NOT EXISTS (SELECT 1 FROM reserva_mesas rm JOIN reservas r ON r.id_reserva = rm.id_reserva
                                            WHERE rm.id_mesa = m.id_mesa AND v_inicio < r.fim_em AND v_fim > r.inicio_em)
                           AND (d <> 0 OR NOT EXISTS (SELECT 1 FROM comandas c WHERE c.id_mesa = m.id_mesa AND c.status = 'aberta'))
                         ORDER BY m.capacidade DESC, RAND()
                         LIMIT 1;
                        SET v_j = v_j + 1;
                    END WHILE;
                END IF;

                SET v_soma = COALESCE((SELECT SUM(capacidade) FROM seed_escolha), 0);
                IF v_soma >= v_pessoas THEN
                    -- Feita de 1 a 10 dias antes; as futuras foram feitas até agora.
                    SET v_criado = LEAST(v_inicio - INTERVAL (1 + FLOOR(RAND() * 10)) DAY + INTERVAL FLOOR(RAND() * 600) MINUTE,
                                         @agora - INTERVAL FLOOR(RAND() * 600) MINUTE);
                    INSERT INTO reservas (nome_cliente, inicio_em, fim_em, quantidade_pessoas, criado_em)
                    VALUES (seed_nome_cliente(), v_inicio, v_fim, v_pessoas, v_criado);
                    SET v_reserva = LAST_INSERT_ID();
                    INSERT INTO reserva_mesas (id_reserva, id_mesa) SELECT v_reserva, id_mesa FROM seed_escolha;
                END IF;
            END IF;
            SET v_i = v_i + 1;
        END WHILE;
        SET d = d - 1;
    END WHILE;
END$$

DELIMITER ;

-- ---------------------------------------------------------------
-- Execução
-- ---------------------------------------------------------------
SET @primeira_comanda = (SELECT COALESCE(MAX(id_comanda), 0) + 1 FROM comandas);

START TRANSACTION;
CALL seed_gerar_historico();
CALL seed_gerar_hoje();
CALL seed_gerar_reservas();
COMMIT;

-- Numeração do dia na ordem de abertura (a comanda 1 de cada dia é a primeira a abrir).
-- As encerradas de hoje começam no 20, depois das do 004 e das abertas.
UPDATE comandas c
  JOIN (SELECT id_comanda,
               ROW_NUMBER() OVER (PARTITION BY DATE(aberta_em) ORDER BY aberta_em, id_comanda) AS n
          FROM comandas
         WHERE id_comanda >= @primeira_comanda AND aberta_em < CURDATE()) x ON x.id_comanda = c.id_comanda
   SET c.numero = x.n;

UPDATE comandas c
  JOIN (SELECT id_comanda, 19 + ROW_NUMBER() OVER (ORDER BY aberta_em, id_comanda) AS n
          FROM comandas
         WHERE id_comanda >= @primeira_comanda AND aberta_em >= CURDATE() AND status <> 'aberta') x
    ON x.id_comanda = c.id_comanda
   SET c.numero = x.n;

-- ---------------------------------------------------------------
-- Limpeza
-- ---------------------------------------------------------------
DROP PROCEDURE seed_gerar_reservas;
DROP PROCEDURE seed_gerar_hoje;
DROP PROCEDURE seed_gerar_historico;
DROP PROCEDURE seed_comanda;
DROP PROCEDURE seed_linha;
DROP PROCEDURE seed_sortear_item;
DROP FUNCTION seed_motivo;
DROP FUNCTION seed_funcionario;
DROP FUNCTION seed_nome_cliente;
DROP TABLE seed_escolha, seed_sobrenomes, seed_nomes, seed_motivos, seed_observacoes, seed_cardapio,
           seed_equipe, seed_pessoas;
