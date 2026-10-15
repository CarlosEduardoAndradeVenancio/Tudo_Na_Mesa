-- Schema inicial do TudoNaMesa. Executado somente na criação do volume MariaDB.

CREATE TABLE funcoes (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(30) NOT NULL UNIQUE,
    nome VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO funcoes (codigo, nome) VALUES
    ('ADMINISTRADOR', 'Administrador'),
    ('GARCOM', 'Garçom'),
    ('CAIXA', 'Caixa'),
    ('COZINHA', 'Cozinha');

CREATE TABLE funcionarios (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    cpf CHAR(11) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE funcionario_funcoes (
    funcionario_id BIGINT UNSIGNED NOT NULL,
    funcao_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (funcionario_id, funcao_id),
    CONSTRAINT fk_funcionario_funcoes_funcionario
        FOREIGN KEY (funcionario_id) REFERENCES funcionarios (id),
    CONSTRAINT fk_funcionario_funcoes_funcao
        FOREIGN KEY (funcao_id) REFERENCES funcoes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE mesas (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    numero SMALLINT UNSIGNED NOT NULL UNIQUE,
    capacidade SMALLINT UNSIGNED NOT NULL,
    ativa BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_mesas_capacidade CHECK (capacidade > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reservas (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    mesa_id BIGINT UNSIGNED NOT NULL,
    nome_responsavel VARCHAR(120) NOT NULL,
    telefone_responsavel VARCHAR(20) NULL,
    data_reserva DATE NOT NULL,
    horario_inicio TIME NOT NULL,
    horario_fim TIME NOT NULL,
    quantidade_pessoas SMALLINT UNSIGNED NOT NULL,
    situacao ENUM('CONFIRMADA', 'CANCELADA', 'CONCLUIDA') NOT NULL DEFAULT 'CONFIRMADA',
    registrado_por_funcionario_id BIGINT UNSIGNED NOT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_reservas_horario CHECK (horario_fim > horario_inicio),
    CONSTRAINT chk_reservas_quantidade CHECK (quantidade_pessoas > 0),
    CONSTRAINT fk_reservas_mesa
        FOREIGN KEY (mesa_id) REFERENCES mesas (id),
    CONSTRAINT fk_reservas_funcionario
        FOREIGN KEY (registrado_por_funcionario_id) REFERENCES funcionarios (id),
    INDEX idx_reservas_disponibilidade (mesa_id, data_reserva, horario_inicio, horario_fim, situacao)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE categorias_cardapio (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(80) NOT NULL UNIQUE,
    ativa BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE itens_cardapio (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    categoria_id BIGINT UNSIGNED NOT NULL,
    nome VARCHAR(120) NOT NULL,
    descricao TEXT NULL,
    tipo ENUM('PRODUTO', 'ADICIONAL') NOT NULL DEFAULT 'PRODUTO',
    preco_atual DECIMAL(10, 2) NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_itens_cardapio_preco CHECK (preco_atual >= 0),
    CONSTRAINT fk_itens_cardapio_categoria
        FOREIGN KEY (categoria_id) REFERENCES categorias_cardapio (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE item_adicionais_permitidos (
    item_id BIGINT UNSIGNED NOT NULL,
    adicional_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (item_id, adicional_id),
    CONSTRAINT chk_item_adicional_diferente CHECK (item_id <> adicional_id),
    CONSTRAINT fk_item_adicionais_item
        FOREIGN KEY (item_id) REFERENCES itens_cardapio (id),
    CONSTRAINT fk_item_adicionais_adicional
        FOREIGN KEY (adicional_id) REFERENCES itens_cardapio (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE comandas (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tipo ENUM('MESA', 'BALCAO', 'RETIRADA') NOT NULL,
    mesa_id BIGINT UNSIGNED NULL,
    nome_cliente VARCHAR(120) NOT NULL,
    situacao ENUM('ABERTA', 'ENCERRADA', 'CANCELADA') NOT NULL DEFAULT 'ABERTA',
    aberta_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    encerrada_em DATETIME NULL,
    aberta_por_funcionario_id BIGINT UNSIGNED NOT NULL,
    CONSTRAINT chk_comandas_origem CHECK (
        (tipo = 'MESA' AND mesa_id IS NOT NULL)
        OR (tipo IN ('BALCAO', 'RETIRADA') AND mesa_id IS NULL)
    ),
    CONSTRAINT fk_comandas_mesa
        FOREIGN KEY (mesa_id) REFERENCES mesas (id),
    CONSTRAINT fk_comandas_funcionario
        FOREIGN KEY (aberta_por_funcionario_id) REFERENCES funcionarios (id),
    INDEX idx_comandas_mesa_situacao (mesa_id, situacao)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pedidos (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    comanda_id BIGINT UNSIGNED NOT NULL,
    situacao ENUM('PENDENTE', 'EM_PREPARO', 'PRONTO', 'ENTREGUE', 'CANCELADO') NOT NULL DEFAULT 'PENDENTE',
    observacao TEXT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    criado_por_funcionario_id BIGINT UNSIGNED NOT NULL,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    atualizado_por_funcionario_id BIGINT UNSIGNED NOT NULL,
    CONSTRAINT fk_pedidos_comanda
        FOREIGN KEY (comanda_id) REFERENCES comandas (id),
    CONSTRAINT fk_pedidos_criador
        FOREIGN KEY (criado_por_funcionario_id) REFERENCES funcionarios (id),
    CONSTRAINT fk_pedidos_atualizador
        FOREIGN KEY (atualizado_por_funcionario_id) REFERENCES funcionarios (id),
    INDEX idx_pedidos_cozinha (situacao, criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pedido_itens (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    pedido_id BIGINT UNSIGNED NOT NULL,
    item_cardapio_id BIGINT UNSIGNED NOT NULL,
    nome_item VARCHAR(120) NOT NULL,
    quantidade SMALLINT UNSIGNED NOT NULL,
    preco_unitario DECIMAL(10, 2) NOT NULL,
    observacao TEXT NULL,
    CONSTRAINT chk_pedido_itens_quantidade CHECK (quantidade > 0),
    CONSTRAINT chk_pedido_itens_preco CHECK (preco_unitario >= 0),
    CONSTRAINT fk_pedido_itens_pedido
        FOREIGN KEY (pedido_id) REFERENCES pedidos (id),
    CONSTRAINT fk_pedido_itens_item
        FOREIGN KEY (item_cardapio_id) REFERENCES itens_cardapio (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pedido_item_adicionais (
    pedido_item_id BIGINT UNSIGNED NOT NULL,
    adicional_id BIGINT UNSIGNED NOT NULL,
    nome_adicional VARCHAR(120) NOT NULL,
    preco_unitario DECIMAL(10, 2) NOT NULL,
    PRIMARY KEY (pedido_item_id, adicional_id),
    CONSTRAINT chk_pedido_item_adicionais_preco CHECK (preco_unitario >= 0),
    CONSTRAINT fk_pedido_item_adicionais_pedido_item
        FOREIGN KEY (pedido_item_id) REFERENCES pedido_itens (id),
    CONSTRAINT fk_pedido_item_adicionais_adicional
        FOREIGN KEY (adicional_id) REFERENCES itens_cardapio (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pedido_auditorias (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    pedido_id BIGINT UNSIGNED NOT NULL,
    acao ENUM('CRIACAO', 'EDICAO', 'CANCELAMENTO', 'MUDANCA_STATUS') NOT NULL,
    justificativa TEXT NULL,
    registrado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    registrado_por_funcionario_id BIGINT UNSIGNED NOT NULL,
    CONSTRAINT fk_pedido_auditorias_pedido
        FOREIGN KEY (pedido_id) REFERENCES pedidos (id),
    CONSTRAINT fk_pedido_auditorias_funcionario
        FOREIGN KEY (registrado_por_funcionario_id) REFERENCES funcionarios (id),
    INDEX idx_pedido_auditorias_pedido (pedido_id, registrado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pagamentos (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    comanda_id BIGINT UNSIGNED NOT NULL UNIQUE,
    forma ENUM('DINHEIRO', 'PIX', 'CARTAO') NOT NULL,
    valor DECIMAL(10, 2) NOT NULL,
    recebido_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    recebido_por_funcionario_id BIGINT UNSIGNED NOT NULL,
    CONSTRAINT chk_pagamentos_valor CHECK (valor > 0),
    CONSTRAINT fk_pagamentos_comanda
        FOREIGN KEY (comanda_id) REFERENCES comandas (id),
    CONSTRAINT fk_pagamentos_funcionario
        FOREIGN KEY (recebido_por_funcionario_id) REFERENCES funcionarios (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A situação é uma leitura do momento, não um campo que pode ficar desatualizado.
CREATE VIEW vw_situacao_mesas AS
SELECT
    m.id,
    m.numero,
    m.capacidade,
    CASE
        WHEN NOT m.ativa THEN 'INATIVA'
        WHEN EXISTS (
            SELECT 1 FROM comandas c
            WHERE c.mesa_id = m.id AND c.situacao = 'ABERTA'
        ) THEN 'OCUPADA'
        WHEN EXISTS (
            SELECT 1 FROM reservas r
            WHERE r.mesa_id = m.id
              AND r.situacao = 'CONFIRMADA'
              AND NOW() BETWEEN TIMESTAMP(r.data_reserva, r.horario_inicio)
                            AND TIMESTAMP(r.data_reserva, r.horario_fim)
        ) THEN 'RESERVADA'
        ELSE 'LIVRE'
    END AS situacao
FROM mesas m;
