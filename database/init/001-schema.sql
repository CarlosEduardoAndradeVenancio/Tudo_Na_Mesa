-- TudoNaMesa — schema do banco (MariaDB 11.4)
-- Versão V2 da modelagem. As diferenças para o MR da documentação estão em
-- docs/ESPECIFICACAO.md, seção "Alterações da modelagem (V2)".
-- Executado automaticamente só na PRIMEIRA subida do volume do banco.
--
-- Convenções:
--   - tabelas no plural, colunas em snake_case e em português;
--   - chave primária id_<entidade>; a chave estrangeira usa o mesmo nome da PK que referencia;
--   - restrições com nome: uq_ (única), ck_ (checagem), fk_ (estrangeira), idx_ (índice);
--   - nada é apagado: registros saem de uso com ativo/ativa = FALSE ou mudando o status;
--   - valores derivados (total do pedido/comanda, situação da mesa) não viram coluna.

SET NAMES utf8mb4;

-- ---------------------------------------------------------------
-- Equipe
-- ---------------------------------------------------------------
CREATE TABLE funcionarios (
    id_funcionario    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome              VARCHAR(60)  NOT NULL,
    sobrenome         VARCHAR(100) NOT NULL,
    cpf               CHAR(11)     NOT NULL,                -- só dígitos; é o login (UC01)
    senha_hash        VARCHAR(255) NOT NULL,                -- password_hash(), nunca a senha pura
    deve_trocar_senha BOOLEAN      NOT NULL DEFAULT FALSE,  -- TRUE após cadastro/redefinição pelo administrador
    ativo             BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_funcionarios_cpf UNIQUE (cpf),
    CONSTRAINT ck_funcionarios_cpf CHECK (cpf REGEXP '^[0-9]{11}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Um funcionário pode acumular funções; as permissões são a soma delas (RN02).
CREATE TABLE funcionario_funcoes (
    id_funcionario INT UNSIGNED NOT NULL,
    funcao         ENUM('garcom', 'caixa', 'cozinha', 'administrador', 'administrador_master') NOT NULL,
    PRIMARY KEY (id_funcionario, funcao),
    CONSTRAINT fk_funcionario_funcoes_funcionario
        FOREIGN KEY (id_funcionario) REFERENCES funcionarios (id_funcionario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- Cardápio
-- ---------------------------------------------------------------
CREATE TABLE categorias (
    id_categoria INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome         VARCHAR(50) NOT NULL,
    ativa        BOOLEAN     NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_categorias_nome UNIQUE (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE itens_cardapio (
    id_item      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_categoria INT UNSIGNED  NOT NULL,
    nome         VARCHAR(100)  NOT NULL,
    descricao    TEXT          NOT NULL,                     -- obrigatória (CA02)
    tipo         ENUM('produto', 'adicional') NOT NULL DEFAULT 'produto',
    preco        DECIMAL(10,2) NOT NULL,                     -- preço ATUAL; o pedido guarda uma cópia (RN03)
    ativo        BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_itens_cardapio_nome UNIQUE (id_categoria, nome),
    CONSTRAINT ck_itens_cardapio_preco CHECK (preco >= 0),
    CONSTRAINT fk_itens_cardapio_categoria
        FOREIGN KEY (id_categoria) REFERENCES categorias (id_categoria)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Quais adicionais (borda, bacon extra...) podem acompanhar cada produto (RF02).
-- Que id_item é 'produto' e id_adicional é 'adicional' é conferido em cardapio/rules.php.
CREATE TABLE item_adicionais_permitidos (
    id_item      INT UNSIGNED NOT NULL,
    id_adicional INT UNSIGNED NOT NULL,
    PRIMARY KEY (id_item, id_adicional),
    CONSTRAINT ck_item_adicionais_diferentes CHECK (id_item <> id_adicional),
    CONSTRAINT fk_item_adicionais_item
        FOREIGN KEY (id_item) REFERENCES itens_cardapio (id_item),
    CONSTRAINT fk_item_adicionais_adicional
        FOREIGN KEY (id_adicional) REFERENCES itens_cardapio (id_item)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- Mesas e reservas
-- ---------------------------------------------------------------
-- A situação (livre/ocupada/reservada) NÃO é armazenada: ver vw_situacao_mesas no fim.
CREATE TABLE mesas (
    id_mesa    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    numero     SMALLINT UNSIGNED NOT NULL,                   -- número exibido no salão
    capacidade SMALLINT UNSIGNED NOT NULL,
    ativa      BOOLEAN           NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_mesas_numero UNIQUE (numero),
    CONSTRAINT ck_mesas_capacidade CHECK (capacidade > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reservas (
    id_reserva         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome_cliente       VARCHAR(100)      NOT NULL,
    telefone_cliente   VARCHAR(20)       NULL,
    inicio_em          DATETIME          NOT NULL,
    fim_em             DATETIME          NOT NULL,           -- previsão de encerramento (RF03)
    quantidade_pessoas SMALLINT UNSIGNED NOT NULL,
    status             ENUM('confirmada', 'cancelada') NOT NULL DEFAULT 'confirmada',
    id_funcionario     INT UNSIGNED      NOT NULL,           -- quem registrou
    criado_em          DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_reservas_periodo CHECK (fim_em > inicio_em),
    CONSTRAINT ck_reservas_pessoas CHECK (quantidade_pessoas > 0),
    CONSTRAINT fk_reservas_funcionario
        FOREIGN KEY (id_funcionario) REFERENCES funcionarios (id_funcionario),
    INDEX idx_reservas_periodo (inicio_em, fim_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Uma reserva pode abranger várias mesas (grupos grandes).
CREATE TABLE reserva_mesas (
    id_reserva INT UNSIGNED NOT NULL,
    id_mesa    INT UNSIGNED NOT NULL,
    PRIMARY KEY (id_reserva, id_mesa),
    CONSTRAINT fk_reserva_mesas_reserva
        FOREIGN KEY (id_reserva) REFERENCES reservas (id_reserva),
    CONSTRAINT fk_reserva_mesas_mesa
        FOREIGN KEY (id_mesa) REFERENCES mesas (id_mesa),
    INDEX idx_reserva_mesas_mesa (id_mesa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- Comandas, pedidos e pagamentos
-- ---------------------------------------------------------------
CREATE TABLE comandas (
    id_comanda           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,  -- é o "número da comanda"
    tipo                 ENUM('mesa', 'balcao') NOT NULL DEFAULT 'mesa',  -- balcão = online/retirada (RF08)
    id_mesa              INT UNSIGNED NULL,                        -- vazio na comanda de balcão
    nome_cliente         VARCHAR(100) NOT NULL,
    status               ENUM('aberta', 'encerrada', 'cancelada') NOT NULL DEFAULT 'aberta',
    aberta_em            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_func_abertura     INT UNSIGNED NOT NULL,
    encerrada_em         DATETIME     NULL,                        -- ao pagar ou cancelar
    id_func_encerramento INT UNSIGNED NULL,
    motivo_cancelamento  VARCHAR(255) NULL,
    CONSTRAINT ck_comandas_tipo_mesa CHECK (
        (tipo = 'mesa' AND id_mesa IS NOT NULL) OR (tipo = 'balcao' AND id_mesa IS NULL)
    ),
    CONSTRAINT ck_comandas_encerramento CHECK (
        (status = 'aberta' AND encerrada_em IS NULL AND id_func_encerramento IS NULL)
        OR (status <> 'aberta' AND encerrada_em IS NOT NULL AND id_func_encerramento IS NOT NULL)
    ),
    CONSTRAINT ck_comandas_cancelamento CHECK ((status = 'cancelada') = (motivo_cancelamento IS NOT NULL)),
    CONSTRAINT fk_comandas_mesa
        FOREIGN KEY (id_mesa) REFERENCES mesas (id_mesa),
    CONSTRAINT fk_comandas_func_abertura
        FOREIGN KEY (id_func_abertura) REFERENCES funcionarios (id_funcionario),
    CONSTRAINT fk_comandas_func_encerramento
        FOREIGN KEY (id_func_encerramento) REFERENCES funcionarios (id_funcionario),
    INDEX idx_comandas_status_mesa (status, id_mesa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- O valor do pedido não é armazenado: é calculado a partir dos itens (ver pedido_itens).
CREATE TABLE pedidos (
    id_pedido        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_comanda       INT UNSIGNED NOT NULL,
    status           ENUM('pendente', 'em_preparo', 'pronto', 'entregue', 'cancelado')
                     NOT NULL DEFAULT 'pendente',
    observacao       VARCHAR(255) NULL,
    criado_em        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_func_criacao  INT UNSIGNED NOT NULL,
    atualizado_em    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    id_func_atualiza INT UNSIGNED NOT NULL,
    CONSTRAINT fk_pedidos_comanda
        FOREIGN KEY (id_comanda) REFERENCES comandas (id_comanda),
    CONSTRAINT fk_pedidos_func_criacao
        FOREIGN KEY (id_func_criacao) REFERENCES funcionarios (id_funcionario),
    CONSTRAINT fk_pedidos_func_atualiza
        FOREIGN KEY (id_func_atualiza) REFERENCES funcionarios (id_funcionario),
    INDEX idx_pedidos_status_criado (status, criado_em)         -- fila da cozinha
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Nome e preço são COPIADOS do cardápio no momento do pedido (RN03).
-- Total do item = quantidade × (preco_unitario + Σ adicionais); item cancelado não entra.
CREATE TABLE pedido_itens (
    id_pedido_item INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_pedido      INT UNSIGNED      NOT NULL,
    id_item        INT UNSIGNED      NOT NULL,
    nome_item      VARCHAR(100)      NOT NULL,
    quantidade     SMALLINT UNSIGNED NOT NULL,
    preco_unitario DECIMAL(10,2)     NOT NULL,
    observacao     VARCHAR(255)      NULL,                   -- ex.: "sem cebola"
    cancelado      BOOLEAN           NOT NULL DEFAULT FALSE, -- cancelar um item sem apagar (CA05)
    CONSTRAINT ck_pedido_itens_quantidade CHECK (quantidade > 0),
    CONSTRAINT ck_pedido_itens_preco CHECK (preco_unitario >= 0),
    CONSTRAINT fk_pedido_itens_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedidos (id_pedido),
    CONSTRAINT fk_pedido_itens_item
        FOREIGN KEY (id_item) REFERENCES itens_cardapio (id_item)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Adicionais escolhidos para um item do pedido (ex.: borda de catupiry na pizza).
-- Valem para cada unidade do item. Nome e preço também são cópias (RN03).
CREATE TABLE pedido_item_adicionais (
    id_pedido_item INT UNSIGNED  NOT NULL,
    id_adicional   INT UNSIGNED  NOT NULL,
    nome_adicional VARCHAR(100)  NOT NULL,
    preco_unitario DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (id_pedido_item, id_adicional),
    CONSTRAINT ck_pedido_item_adicionais_preco CHECK (preco_unitario >= 0),
    CONSTRAINT fk_pedido_item_adicionais_pedido_item
        FOREIGN KEY (id_pedido_item) REFERENCES pedido_itens (id_pedido_item),
    CONSTRAINT fk_pedido_item_adicionais_adicional
        FOREIGN KEY (id_adicional) REFERENCES itens_cardapio (id_item)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Auditoria do pedido: toda edição/cancelamento (com motivo, CA05) e toda mudança de status.
CREATE TABLE pedido_historico (
    id_historico   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_pedido      INT UNSIGNED NOT NULL,
    id_funcionario INT UNSIGNED NOT NULL,
    acao           ENUM('edicao', 'cancelamento', 'mudanca_status') NOT NULL,
    motivo         VARCHAR(255) NULL,
    detalhes       TEXT         NULL,                        -- ex.: "quantidade 2 -> 1", "pendente -> em_preparo"
    criado_em      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_pedido_historico_motivo CHECK (acao = 'mudanca_status' OR motivo IS NOT NULL),
    CONSTRAINT fk_pedido_historico_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedidos (id_pedido),
    CONSTRAINT fk_pedido_historico_funcionario
        FOREIGN KEY (id_funcionario) REFERENCES funcionarios (id_funcionario),
    INDEX idx_pedido_historico_pedido (id_pedido, criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Um pagamento integral quita e encerra a comanda (relação 1:1 no MVP).
CREATE TABLE pagamentos (
    id_pagamento    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_comanda      INT UNSIGNED  NOT NULL,
    valor_total     DECIMAL(10,2) NOT NULL,
    forma_pagamento ENUM('dinheiro', 'pix', 'cartao') NOT NULL,
    pago_em         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_funcionario  INT UNSIGNED  NOT NULL,                  -- caixa que recebeu
    CONSTRAINT uq_pagamentos_comanda UNIQUE (id_comanda),
    CONSTRAINT ck_pagamentos_valor CHECK (valor_total > 0),  -- comanda sem consumo é cancelada, não paga
    CONSTRAINT fk_pagamentos_comanda
        FOREIGN KEY (id_comanda) REFERENCES comandas (id_comanda),
    CONSTRAINT fk_pagamentos_funcionario
        FOREIGN KEY (id_funcionario) REFERENCES funcionarios (id_funcionario),
    INDEX idx_pagamentos_pago_em (pago_em)                   -- histórico do dia (HU11)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------
-- Situação das mesas (calculada no momento da consulta — ADR 0004)
-- Prioridade: inativa > ocupada (comanda aberta) > reservada (reserva cobrindo agora) > livre.
-- ---------------------------------------------------------------
CREATE VIEW vw_situacao_mesas AS
SELECT
    m.id_mesa,
    m.numero,
    m.capacidade,
    CASE
        WHEN NOT m.ativa THEN 'inativa'
        WHEN EXISTS (
            SELECT 1 FROM comandas c
             WHERE c.id_mesa = m.id_mesa AND c.status = 'aberta'
        ) THEN 'ocupada'
        WHEN EXISTS (
            SELECT 1 FROM reserva_mesas rm
              JOIN reservas r ON r.id_reserva = rm.id_reserva
             WHERE rm.id_mesa = m.id_mesa
               AND r.status = 'confirmada'
               AND NOW() >= r.inicio_em AND NOW() < r.fim_em
        ) THEN 'reservada'
        ELSE 'livre'
    END AS situacao
FROM mesas m;
