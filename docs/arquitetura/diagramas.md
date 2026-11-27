# Diagramas (como código)

Os diagramas do projeto são escritos como código: em [Mermaid](https://mermaid.js.org/) dentro desta página (o de casos de uso, em PlantUML): o site da documentação os desenha sozinho e o histórico do Git mostra cada mudança. As imagens em `diagrams/` (usadas na *Documentação do desenvolvimento*) são geradas a partir destes blocos; para atualizar uma imagem, edite o bloco aqui e gere a imagem de novo (por exemplo, colando o bloco em [mermaid.live](https://mermaid.live) e exportando em PNG).

Eles refletem o **código atual** (`database/init/001-schema.sql`, `backend/src/routes.php`). Ao mudar o schema ou as permissões, atualize o diagrama no mesmo pull request.

| Diagrama | Seção da documentação | Imagem |
| --- | --- | --- |
| [Casos de uso](#casos-de-uso) | 5.1 | `diagrams/casos-de-uso.png` |
| [Classes de domínio](#classes-de-domínio) | 5.4 | `diagrams/classes.png` |
| [Atividades](#atividades) | 5.5 | `diagrams/atividade-atendimento.png`, `diagrams/atividade-reserva.png` |
| [Sequência](#sequência) | 5.6 | `diagrams/sequencia-pedido.png`, `diagrams/sequencia-pagamento.png` |
| [MER](#mer-modelo-conceitual) | 5.7 | `diagrams/mer.png` |
| [Modelo físico](#modelo-físico-tabelas) | 5.8 / 5.9 | `diagrams/modelo-fisico.png` |
| [Estados](#estados-do-pedido-e-da-comanda) | — | `diagrams/estados.png` |

## Casos de uso

O Mermaid não tem diagrama de casos de uso. Por isso este é escrito em **PlantUML** ([`diagrams/casos-de-uso.puml`](diagrams/casos-de-uso.puml)). A imagem (`casos-de-uso.svg`/`.png`, a mesma da seção 5.1) segue o desenho do grupo: **todos os atores à esquerda** e as ligações com ponta. Ao mudar o diagrama, mantenha os dois iguais.

![Diagrama de casos de uso](diagrams/casos-de-uso.svg)

Leitura do diagrama:

- **Generalização** (triângulo vazado): Cozinha e Garçom são Funcionários (todos fazem login e consultam o cardápio); o Caixa faz tudo o que o Garçom faz; o Administrador herda do Caixa e da Cozinha (RN02: as permissões se somam), por isso só as ligações exclusivas de cada um aparecem.
- **«include» Verificar Reserva da Mesa** (UC27, RN07): abrir comanda e editar comanda (trocar de mesa) sempre conferem se a mesa tem reserva começando em até 1 hora; se tiver, o sistema pergunta se as pessoas são da reserva.
- **«include» Verificar Disponibilidade da Mesa** (UC28, RN05): reservar sempre confere se nenhuma das mesas escolhidas já tem reserva no horário e se elas comportam as pessoas.
- **«extend» Pedir Meio a Meio** (UC29, RN09): opcional no registro do pedido, só para pizzas.
- **«extend» Atualizar Status Pedido** (UC06): a partir da fila da cozinha (UC19), o funcionário escolhe um pedido e avança o status.
- **«extend» Redefinir Senha** (UC08): opcional dentro da edição do funcionário (só o administrador troca senhas; não há "esqueci minha senha").
- Não há *Editar Reserva*: nenhum requisito pede (RF03 é registrar e consultar); o cliente que muda de planos desiste (Cancelar Reserva) e o caixa registra outra.

## Classes de domínio

O backend é PHP **procedural** (RT01, ADR 0003): não há classes no código. Este diagrama é o **modelo de domínio**: cada classe é uma entidade do negócio e cada operação corresponde a um endpoint (`routes.php`) implementado pelas funções do módulo de mesmo nome. Valores derivados (total, situação da mesa) aparecem como operações, porque não são gravados.

<!-- diagrama: classes -->
```mermaid
classDiagram
    direction TB
    class Funcionario {
        +nome
        +sobrenome
        +cpf
        -senha_hash
        +ativo
        +funcoes : Funcao[1..*]
        +login(cpf, senha)
        +cadastrar()
        +editar()
        +redefinirSenha()
        +inativar()
    }
    class Funcao {
        <<enumeration>>
        garcom
        caixa
        cozinha
        administrador
    }
    class Categoria {
        +nome
        +ativa
        +aceita_fracao
    }
    class ItemCardapio {
        +nome
        +descricao
        +tipo : produto | adicional
        +preco
        +ativo
        +definirAdicionais()
        +inativar()
    }
    class Mesa {
        +numero
        +capacidade
        +ativa
        +situacao() livre|ocupada|reservada|inativa
    }
    class Reserva {
        +nome_cliente
        +inicio_em
        +fim_em
        +quantidade_pessoas
        +registrar()
        +excluir()
    }
    class Comanda {
        +numero
        +tipo : mesa | retirada
        +nome_cliente
        +status : aberta | encerrada | cancelada
        +aberta_em
        +encerrada_em
        +motivo_cancelamento
        +abrir()
        +editar()
        +transferir(mesa)
        +cancelar(motivo)
        +total()
    }
    class Pedido {
        +status : pendente | em_preparo | pronto | entregue | cancelado
        +criado_em
        +anotar()
        +editar(motivo)
        +cancelar(motivo)
        +avancarStatus()
        +total()
    }
    class PedidoItem {
        +quantidade
        +preco_unitario
        +observacao
        +cancelado
    }
    class HistoricoPedido {
        +acao : edicao | cancelamento
        +motivo
        +detalhes
        +criado_em
    }
    class Pagamento {
        +valor_total
        +forma_pagamento
        +pago_em
        +registrar()
    }

    Funcionario "1" --> "1..*" Funcao
    Categoria "1" o-- "0..*" ItemCardapio
    ItemCardapio "0..*" --> "0..*" ItemCardapio : adicionais permitidos
    Reserva "0..*" --> "1..*" Mesa
    Mesa "0..1" <-- "0..*" Comanda : atendida em
    Funcionario "1" <-- "0..*" Comanda : aberta por
    Comanda "1" *-- "0..*" Pedido
    Pedido "1" *-- "1..*" PedidoItem
    PedidoItem "0..*" --> "1" ItemCardapio : produto
    PedidoItem "0..*" --> "0..2" ItemCardapio : sabores (½)
    PedidoItem "0..*" --> "0..*" ItemCardapio : adicionais
    Pedido "1" *-- "0..*" HistoricoPedido
    HistoricoPedido "0..*" --> "1" Funcionario : feito por
    Comanda "1" -- "0..1" Pagamento : quitada por
    Pagamento "0..*" --> "1" Funcionario : recebido por
```

## Atividades

### Atendimento de uma comanda (do cliente sentar ao pagamento)

<!-- diagrama: atividade-atendimento -->
```mermaid
flowchart TD
    inicio((" ")) --> tipo{"Mesa ou retirada?"}
    tipo -- "retirada (só caixa)" --> abreRet["Abrir comanda de retirada<br/>(número + cliente)"]
    tipo -- mesa --> escolhe["Atendente escolhe a mesa"]
    escolhe --> reservada{"Reserva da mesa começa em<br/>até 1 h ou está acontecendo?"}
    reservada -- não --> abreMesa["Abrir comanda de mesa<br/>(número + mesa + cliente)"]
    reservada -- sim --> daReserva{"As pessoas são<br/>da reserva?"}
    daReserva -- sim --> abreMesa
    daReserva -- não --> outra["Pedir para escolherem outra mesa"] --> escolhe
    abreMesa --> anota
    abreRet --> anota
    anota["Registrar pedido<br/>(itens, adicionais, observação; preço copiado — RN03)"] --> fila["Pedido entra na fila da cozinha"]
    fila --> preparo["Cozinha: pendente → em preparo → pronto → entregue"]
    preparo --> mais{"Cliente pede mais?"}
    mais -- sim --> anota
    mais -- não --> entregues{"Todos os pedidos<br/>entregues ou cancelados?"}
    entregues -- não --> preparo
    entregues -- sim --> consumo{"Tem consumo?"}
    consumo -- não --> cancela["Cancelar a comanda com motivo"] --> fim
    consumo -- sim --> paga["Caixa confere o total, escolhe a forma<br/>e registra o pagamento"]
    paga --> encerra["Comanda encerrada; mesa liberada"] --> fim(((" ")))
```

### Reserva de mesa (caixa)

<!-- diagrama: atividade-reserva -->
```mermaid
flowchart TD
    inicio((" ")) --> dados["Informar cliente, data, entrada, saída e pessoas"]
    dados --> mesa["Escolher a mesa"]
    mesa --> valida{"Mesa ativa e<br/>comporta as pessoas?"}
    valida -- não --> mesa
    valida -- sim --> conflito{"Sobrepõe outra reserva<br/>da mesma mesa? (RN05)"}
    conflito -- sim --> ajusta["Mostrar conflito; ajustar mesa ou horário"] --> mesa
    conflito -- não --> grava["Gravar a reserva"]
    grava --> espera["Mesa aparece como reservada<br/>1 h antes do início (RN07)"]
    espera --> chegou{"Cliente veio?"}
    chegou -- sim --> ocupa["Ocupar a mesa: abrir comanda<br/>das pessoas da reserva"] --> fim(((" ")))
    chegou -- "desistiu" --> exclui["Excluir a reserva (com confirmação)"] --> fim
```

## Sequência

Os mesmos fluxos (e mais quatro: login, abrir comanda, atualizar status na cozinha e reservar mesa) também estão em **preto e branco** no arquivo `diagrams/sequencia.drawio`, uma página por fluxo, para abrir e editar em [app.diagrams.net](https://app.diagrams.net) (*Arquivo > Abrir de > Dispositivo*). Ele é gerado por `python3 scripts/gerar-sequencias-drawio.py`; para mudar um fluxo, edite a lista `FLUXOS` do script e gere de novo.

### Registrar pedido até a cozinha

<!-- diagrama: sequencia-pedido -->
```mermaid
sequenceDiagram
    autonumber
    actor G as Garçom
    participant T as Tela pedidos/ (navegador)
    participant R as Roteador (routes.php)
    participant P as Módulo pedidos
    participant DB as MariaDB
    participant K as Tela cozinha/

    G->>T: escolhe itens, adicionais e observação
    T->>R: POST /api/comandas/{id}/pedidos
    R->>R: confere sessão e função (garçom ou caixa)
    R->>P: pedidos_anotar(params)
    P->>P: valida itens (rules.php)
    P->>DB: BEGIN, SELECT comanda FOR UPDATE
    alt comanda não está aberta
        P-->>T: 409 {"erro": "..."}
    else comanda aberta
        P->>DB: SELECT preços atuais dos itens
        P->>DB: INSERT pedidos, pedido_itens (preço copiado — RN03)
        P->>DB: COMMIT
        P-->>T: 201 {"id_pedido", "status": "pendente"}
    end
    loop a cada 3 s (ADR 0006)
        K->>R: GET /api/cozinha/fila
        R-->>K: pedidos por ordem de chegada
    end
```

### Fechar a conta

<!-- diagrama: sequencia-pagamento -->
```mermaid
sequenceDiagram
    autonumber
    actor C as Caixa
    participant T as Tela pagamentos/
    participant R as Roteador
    participant PG as Módulo pagamentos
    participant DB as MariaDB

    C->>T: escolhe a comanda
    T->>R: GET /api/comandas/{id}/pedidos
    R-->>T: itens consumidos e total
    C->>T: escolhe a forma e confirma o total
    T->>R: POST /api/comandas/{id}/pagamento {forma_pagamento, valor_total}
    R->>PG: pagamentos_fechar_comanda(params)
    PG->>DB: BEGIN, SELECT comanda FOR UPDATE
    PG->>DB: SELECT SUM dos itens válidos
    alt comanda fechada, pedido não entregue ou total diferente
        PG-->>T: 409 {"erro": "..."}
    else tudo certo
        PG->>DB: INSERT pagamentos (id_funcionario = caixa)
        PG->>DB: UPDATE comandas SET status = 'encerrada'
        PG->>DB: COMMIT
        PG-->>T: 201 pagamento registrado
    end
    Note over DB: vw_situacao_mesas passa a mostrar a mesa livre
```

## MER (modelo conceitual)

Entidades e relacionamentos, sem detalhes de implementação (tipos, tabelas associativas e a view ficam no modelo físico).

<!-- diagrama: mer -->
```mermaid
erDiagram
    FUNCIONARIO ||--|{ FUNCAO : "exerce"
    FUNCIONARIO ||--o{ COMANDA : "abre"
    FUNCIONARIO |o--o{ COMANDA : "cancela"
    FUNCIONARIO ||--o{ PAGAMENTO : "recebe"
    FUNCIONARIO ||--o{ HISTORICO_PEDIDO : "registra"
    CATEGORIA ||--o{ ITEM_CARDAPIO : "agrupa"
    ITEM_CARDAPIO }o--o{ ITEM_CARDAPIO : "permite adicional"
    MESA }|--o{ RESERVA : "é reservada em"
    MESA |o--o{ COMANDA : "atende"
    COMANDA ||--o{ PEDIDO : "contém"
    COMANDA ||--o| PAGAMENTO : "é quitada por"
    PEDIDO ||--|{ ITEM_PEDIDO : "possui"
    PEDIDO ||--o{ HISTORICO_PEDIDO : "tem"
    ITEM_CARDAPIO ||--o{ ITEM_PEDIDO : "é pedido em"
    ITEM_PEDIDO }o--o{ ITEM_CARDAPIO : "leva adicional / sabor"

    FUNCIONARIO { string cpf UK  string nome  string sobrenome  boolean ativo }
    FUNCAO { string nome PK }
    CATEGORIA { string nome UK  boolean ativa  boolean aceita_fracao }
    ITEM_CARDAPIO { string nome  string descricao  string tipo  decimal preco  boolean ativo }
    MESA { int numero UK  int capacidade  boolean ativa }
    RESERVA { string nome_cliente  datetime inicio_em  datetime fim_em  int quantidade_pessoas }
    COMANDA { int numero  string tipo  string nome_cliente  string status  datetime aberta_em }
    PEDIDO { string status  datetime criado_em }
    ITEM_PEDIDO { int quantidade  decimal preco_unitario  string observacao  boolean cancelado }
    HISTORICO_PEDIDO { string acao  string motivo  datetime criado_em }
    PAGAMENTO { decimal valor_total  string forma_pagamento  datetime pago_em }
```

## Modelo físico (tabelas)

Igual ao `001-schema.sql`. A situação da mesa não é coluna: vem da view `vw_situacao_mesas` (inativa > ocupada > reservada > livre; "reservada" começa 1 h antes da reserva).

<!-- diagrama: modelo-fisico -->
```mermaid
erDiagram
    funcionarios ||--|{ funcionario_funcoes : ""
    funcionarios ||--o{ comandas : "id_func_abertura"
    funcionarios |o--o{ comandas : "id_func_cancelamento"
    funcionarios ||--o{ pagamentos : ""
    funcionarios ||--o{ pedido_historico : ""
    categorias ||--o{ itens_cardapio : ""
    itens_cardapio ||--o{ item_adicionais_permitidos : "id_item"
    itens_cardapio ||--o{ item_adicionais_permitidos : "id_adicional"
    reservas ||--|{ reserva_mesas : "ON DELETE CASCADE"
    mesas ||--o{ reserva_mesas : ""
    mesas |o--o{ comandas : ""
    comandas ||--o{ pedidos : ""
    comandas ||--o| pagamentos : ""
    pedidos ||--|{ pedido_itens : ""
    pedidos ||--o{ pedido_historico : ""
    itens_cardapio ||--o{ pedido_itens : ""
    pedido_itens ||--o{ pedido_item_sabores : ""
    itens_cardapio ||--o{ pedido_item_sabores : ""
    pedido_itens ||--o{ pedido_item_adicionais : ""
    itens_cardapio ||--o{ pedido_item_adicionais : "id_adicional"

    funcionarios {
        int id_funcionario PK
        varchar nome
        varchar sobrenome
        char cpf UK "11 dígitos"
        varchar senha_hash
        boolean ativo
        datetime criado_em
        datetime atualizado_em
    }
    funcionario_funcoes {
        int id_funcionario PK,FK
        enum funcao PK "garcom, caixa, cozinha, administrador"
    }
    categorias {
        int id_categoria PK
        varchar nome UK
        boolean ativa
        boolean aceita_fracao
    }
    itens_cardapio {
        int id_item PK
        int id_categoria FK
        varchar nome "UK com a categoria"
        text descricao
        enum tipo "produto, adicional"
        decimal preco
        boolean ativo
    }
    item_adicionais_permitidos {
        int id_item PK,FK
        int id_adicional PK,FK
    }
    mesas {
        int id_mesa PK
        smallint numero UK
        smallint capacidade
        boolean ativa
    }
    reservas {
        int id_reserva PK
        varchar nome_cliente
        datetime inicio_em
        datetime fim_em
        smallint quantidade_pessoas
        datetime criado_em
    }
    reserva_mesas {
        int id_reserva_mesa PK
        int id_reserva FK
        int id_mesa FK
    }
    comandas {
        int id_comanda PK
        smallint numero "único entre as abertas"
        enum tipo "mesa, retirada"
        int id_mesa FK "nulo na retirada"
        varchar nome_cliente
        enum status "aberta, encerrada, cancelada"
        datetime aberta_em
        int id_func_abertura FK
        datetime encerrada_em
        int id_func_cancelamento FK
        varchar motivo_cancelamento
    }
    pedidos {
        int id_pedido PK
        int id_comanda FK
        enum status "pendente, em_preparo, pronto, entregue, cancelado"
        datetime criado_em
        datetime atualizado_em
    }
    pedido_itens {
        int id_pedido_item PK
        int id_pedido FK
        int id_item FK
        smallint quantidade
        decimal preco_unitario "copiado (RN03)"
        varchar observacao
        boolean cancelado
    }
    pedido_item_sabores {
        int id_pedido_item PK,FK
        tinyint posicao PK "1 ou 2"
        int id_item FK
        decimal preco_unitario
    }
    pedido_item_adicionais {
        int id_pedido_item PK,FK
        int id_adicional PK,FK
        decimal preco_unitario
    }
    pedido_historico {
        int id_historico PK
        int id_pedido FK
        int id_funcionario FK
        enum acao "edicao, cancelamento"
        varchar motivo
        text detalhes
        datetime criado_em
    }
    pagamentos {
        int id_pagamento PK
        int id_comanda FK,UK
        decimal valor_total
        enum forma_pagamento "dinheiro, pix, cartao_credito, cartao_debito"
        datetime pago_em
        int id_funcionario FK
    }
```

## Estados do pedido e da comanda

<!-- diagrama: estados -->
```mermaid
stateDiagram-v2
    direction LR
    state "Pedido" as pedido {
        [*] --> pendente : anotado
        pendente --> em_preparo : cozinha
        em_preparo --> pronto : cozinha
        pronto --> entregue : cozinha
        pendente --> cancelado : garçom/caixa, com motivo
        em_preparo --> cancelado : garçom/caixa, com motivo
        entregue --> [*]
        cancelado --> [*]
    }
    state "Comanda" as comanda {
        [*] --> aberta : abrir (mesa ou retirada)
        aberta --> aberta : editar / transferir
        aberta --> encerrada : pagamento (todos os pedidos entregues)
        aberta --> cancelada : sem pedido válido, com motivo
        encerrada --> [*]
        cancelada --> [*]
    }
```
