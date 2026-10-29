
# Mudanças no Banco de Dados

As mudanças anotadas foram identificadas a partir do banco de dados gerado pela IA e devem ser refletidas nos documentos de **MER (Modelo Entidade-Relacionamento)** e **MR (Modelo Relacional)**.

---

## 1. Funcionários

### Alterações na tabela `funcionarios`

**Campos adicionados:**

```sql
sobrenome VARCHAR(100) NOT NULL,
ativo BOOLEAN NOT NULL DEFAULT TRUE,
criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
```

**Campo removido:**

- `funcao`: será criada uma tabela específica para associação dos funcionários às suas funções.

### Nova tabela: `funcionario_funcoes`

```sql
CREATE TABLE funcionario_funcoes (
    id_funcionario INT UNSIGNED NOT NULL,
    funcao         ENUM('garcom', 'caixa', 'cozinha', 'administrador') NOT NULL,
    PRIMARY KEY (id_funcionario, funcao),
    CONSTRAINT fk_funcionario_funcoes_funcionario
        FOREIGN KEY (id_funcionario) REFERENCES funcionarios (id_funcionario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 2. Cardápio

### Nova tabela: `categorias`

```sql
CREATE TABLE categorias (
    id_categoria INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nome         VARCHAR(50) NOT NULL,
    ativa        BOOLEAN     NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_categorias_nome UNIQUE (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Alterações na tabela `itens_cardapio`

**Campos adicionados:**

```sql
id_categoria INT UNSIGNED NOT NULL,
tipo         ENUM('produto', 'adicional') NOT NULL DEFAULT 'produto',
ativo        BOOLEAN NOT NULL DEFAULT TRUE,
FOREIGN KEY (id_categoria) REFERENCES categorias (id_categoria)
```

### Nova tabela: `item_adicionais_permitidos`

```sql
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
```

**Justificativa:**

- Definir quais adicionais (borda, bacon extra etc.) podem acompanhar cada produto (RF02).

---

## 3. Mesas e Reservas

### Alterações na tabela `mesas`

**Campo adicionado:**

```sql
capacidade SMALLINT UNSIGNED NOT NULL
```

### Alterações na tabela `reservas`

**Campos adicionados:**

```sql
fim_em DATETIME NOT NULL, -- previsão de encerramento (RF03)
criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
```

**Campo alterado:**

- `data`: substituído por `inicio_em`, passando a representar o início da reserva.
- `fim_em`: representa a previsão de encerramento da reserva.

---

## 4. Comandas, Pedidos e Pagamentos

### Nova tabela: `comandas`

```sql
CREATE TABLE comandas (
    id_comanda           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, -- é o "número da comanda"
    tipo                 ENUM('mesa', 'balcao', 'retirada') NOT NULL DEFAULT 'mesa', -- balcão = online/retirada (RF08)
    id_mesa              INT UNSIGNED NULL, -- vazio na comanda de balcão
    nome_cliente         VARCHAR(100) NOT NULL,
    status               ENUM('aberta', 'encerrada',) NOT NULL DEFAULT 'aberta',
    aberta_em            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_func_abertura     INT UNSIGNED NOT NULL,
    encerrada_em         DATETIME NULL, -- ao pagar
    id_func_encerramento INT UNSIGNED NULL,

    CONSTRAINT ck_comandas_tipo_mesa CHECK (
        (tipo = 'mesa' AND id_mesa IS NOT NULL)
        OR (tipo = 'balcao' AND id_mesa IS NULL)
        OR (tipo = 'retirada' AND id_mesa IS NULL)
    ),

    CONSTRAINT ck_comandas_encerramento CHECK (
        (status = 'aberta' AND encerrada_em IS NULL AND id_func_encerramento IS NULL)
        OR (status <> 'aberta' AND encerrada_em IS NOT NULL AND id_func_encerramento IS NOT NULL)
    ),

    CONSTRAINT fk_comandas_mesa
        FOREIGN KEY (id_mesa) REFERENCES mesas (id_mesa),

    CONSTRAINT fk_comandas_func_abertura
        FOREIGN KEY (id_func_abertura) REFERENCES funcionarios (id_funcionario),

    CONSTRAINT fk_comandas_func_encerramento
        FOREIGN KEY (id_func_encerramento) REFERENCES funcionarios (id_funcionario),

    INDEX idx_comandas_status_mesa (status, id_comanda, id_mesa) -- fila do caixa (HU11)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Alterações na tabela `pedidos`

**Campos adicionados:**

```sql
id_comanda       INT UNSIGNED NOT NULL,
criado_em        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
atualizado_em    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

CONSTRAINT fk_pedidos_comanda
    FOREIGN KEY (id_comanda) REFERENCES comandas (id_comanda)
```

**Campos removidos:**

- `numero_comanda`;
- `numero_mesa` (REFERENCES mesas);
- `valor_total`;
- `data`;
- `hora`.

### Alterações na tabela `pedido_itens`

**Campo adicionado:**

```sql
cancelado BOOLEAN NOT NULL DEFAULT FALSE -- cancelar um item sem apagar (CA05)
```

### Nova tabela: `pedido_item_adicionais`

```sql
CREATE TABLE pedido_item_adicionais (
    id_pedido_item INT UNSIGNED NOT NULL,
    id_adicional   INT UNSIGNED NOT NULL,
    PRIMARY KEY (id_pedido_item, id_adicional),
    CONSTRAINT ck_pedido_item_adicionais_preco CHECK (preco_unitario >= 0),
    CONSTRAINT fk_pedido_item_adicionais_pedido_item
        FOREIGN KEY (id_pedido_item) REFERENCES pedido_itens (id_pedido_item),
    CONSTRAINT fk_pedido_item_adicionais_adicional
        FOREIGN KEY (id_adicional) REFERENCES itens_cardapio (id_item)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Nova tabela: `pedido_historico`

```sql
CREATE TABLE pedido_historico (
    id_historico   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_pedido      INT UNSIGNED NOT NULL,
    id_funcionario INT UNSIGNED NOT NULL,
    acao           ENUM('edicao', 'cancelamento') NOT NULL,
    motivo         VARCHAR(255) NULL, -- ex.: "quantidade 2 -> 1", "pendente -> em_preparo"
    criado_em      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_pedido_historico_motivo CHECK (motivo IS NOT NULL),

    CONSTRAINT fk_pedido_historico_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedidos (id_pedido),

    CONSTRAINT fk_pedido_historico_funcionario
        FOREIGN KEY (id_funcionario) REFERENCES funcionarios (id_funcionario),

    INDEX idx_pedido_historico_pedido (id_pedido, criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Alterações na tabela `pagamentos`

**Campos adicionados:**

```sql
id_comanda INT UNSIGNED NOT NULL,
pago_em    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
```

**Campos removidos:**

- `data`;
- `hora`.

---

## 5. Situação das Mesas

### Nova VIEW: `vw_situacao_mesas`

Foi criada uma VIEW para calcular a situação das mesas no momento da consulta, conforme a ADR 0004.

**Prioridade de situação:**

1. Inativa;
2. Ocupada (comanda aberta);
3. Reservada (reserva cobrindo o horário atual);
4. Livre.

```sql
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
```

---

## 6. Observações

As alterações descritas neste documento devem ser consideradas durante a atualização dos modelos de dados do projeto.

- **MER:** atualizar entidades, atributos e relacionamentos conforme as novas tabelas e associações.
- **MR:** atualizar as relações, chaves primárias (PK), chaves estrangeiras (FK), atributos e restrições.
- **Banco de Dados:** utilizar as alterações como referência para a atualização da estrutura física do banco.

