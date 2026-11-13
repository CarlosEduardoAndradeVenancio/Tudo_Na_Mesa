# TudoNaMesa — Especificação técnica

Versão 1.0 · Base para o início do desenvolvimento.

Este documento complementa a **Documentação do Desenvolvimento** (requisitos RF/RN/RNF, histórias HU01–HU14 e critérios de aceitação), que continua valendo. Onde ele muda algo do que foi entregue, a mudança está na seção 6 (para registrar na seção 5.10 da documentação) ou na seção 7 (decisões para o grupo confirmar).

> Os critérios citados (CAxx) seguem a numeração da **seção 4.5** da documentação. A seção 6.2 usa outra numeração (ver 8.3).

A organização do código está em [`arquitetura-inicial.md`](arquitetura-inicial.md).

## 1. Funções e permissões

Um funcionário pode ter várias funções; as permissões são a **soma** delas (RN02). O **administrador acessa tudo**.

| Recurso | Garçom | Caixa | Cozinha | Administrador |
| --- | :-: | :-: | :-: | :-: |
| Consultar cardápio | ✔ | ✔ | ✔ | ✔ |
| Gerir cardápio, categorias e adicionais | | | | ✔ |
| Gerir funcionários (inclusive CPF, senha e inativação) | | | | ✔ |
| Cadastrar e inativar mesas | | | | ✔ |
| Ver situação das mesas | ✔ | ✔ | | ✔ |
| Registrar e consultar reservas | | ✔ | | ✔ |
| Abrir e transferir comanda de mesa | ✔ | ✔ | | ✔ |
| Comanda de balcão (online/retirada) | | ✔ | | ✔ |
| Anotar, editar e cancelar pedido | ✔ | ✔ | | ✔ |
| Fila da cozinha e mudar status do pedido | | | ✔ | ✔ |
| Pagamento e histórico financeiro | | ✔ | | ✔ |

Qualquer **administrador** cadastra funcionários escolhendo a senha deles, edita os dados (inclusive CPF e senha) e inativa ou reativa o acesso. Ninguém inativa o próprio cadastro (conferido no handler de `funcionarios`).

A permissão é declarada em cada linha de `backend/src/routes.php` e checada pelo roteador. A mesma regra, para esconder telas, está em `TELAS` (`frontend/assets/js/navegacao.js`); **as duas precisam andar juntas**.

## 2. API

### 2.1 Formato

- Base: `/api`. Corpo e resposta em JSON (`Content-Type: application/json`).
- Sucesso: os dados (`{"itens": [...]}`), com 200 (ou 201 ao criar).
- Erro: `{"erro": "mensagem legível em português"}`, às vezes com `"codigo"` para o frontend reagir a um caso específico.

| Status | Quando |
| --- | --- |
| 400 | Requisição malformada (JSON inválido, campo com tipo errado) |
| 401 | Sem login ou sessão expirada |
| 403 | Sem permissão |
| 404 / 405 | Rota inexistente / método não aceito na rota |
| 409 | Conflito com o estado atual (reserva sobreposta, CPF já cadastrado, mesa ocupada) |
| 422 | Regra de negócio violada ou campo inválido (ex.: senha curta, pedido já pronto — RN06) |
| 500 | Erro inesperado (detalhe só no log) |

- Datas e horas em ISO 8601 (`2026-10-15`, `2026-10-15T19:30`), no fuso `America/Sao_Paulo`.
- Valores monetários como número com 2 casas (`45.9`). CPF sempre só com dígitos na API.

### 2.2 Endpoints

Marcados ✔ já estão implementados na base; o resto é o roteiro dos módulos.

| Módulo | Método e rota | Acesso | HU |
| --- | --- | --- | --- |
| sistema | `GET /saude` ✔ | pública | — |
| autenticacao | `POST /autenticacao/login` ✔ · `POST /autenticacao/logout` ✔ · `GET /autenticacao/me` ✔ | — | HU01 |
| cardapio | `GET /cardapio` ✔ (cada item traz `adicionais`: ids permitidos e ativos) | logado | HU02, HU05 |
| cardapio | `GET /cardapio/gestao` ✔ (inclui inativos e categorias) · `POST /cardapio/itens` ✔ · `PUT /cardapio/itens/{id}` ✔ · `PUT /cardapio/itens/{id}/adicionais` ✔ · `POST /cardapio/categorias` ✔ · `PUT /cardapio/categorias/{id}` ✔ | adm | HU02 |
| funcionarios | `GET /funcionarios` ✔ · `POST /funcionarios` ✔ · `PUT /funcionarios/{id}` ✔ (dados, CPF, senha e `ativo`) | adm | HU09 ✔, HU12 ✔ |
| mesas | `GET /mesas` ✔ (com situação) | garçom, caixa | RF10 |
| mesas | `POST /mesas` ✔ · `PUT /mesas/{id}` ✔ (número, capacidade e `ativa`) | adm | HU13 |
| reservas | `GET /reservas?data=` ✔ (reservas que tocam o dia) · `POST /reservas` ✔ (`{id_mesa, nome_cliente, inicio_em, fim_em, quantidade_pessoas}`; 409 em sobreposição, RN05) · `DELETE /reservas/{id}` ✔ (desistência: a reserva é excluída) | caixa | HU03 ✔ |
| comandas | `GET /comandas?status=` ✔ (`aberta` por padrão, ordem RN01; inclui número físico) · `GET /comandas/{id}` ✔ · `POST /comandas` ✔ (`{numero, id_mesa, nome_cliente}`) | garçom, caixa | HU04 |
| comandas | `POST /comandas/retirada` ✔ (`{numero, nome_cliente}`; rota própria para o roteador garantir o perfil) | caixa | HU10 |
| comandas | `POST /comandas/{id}/transferir` | garçom, caixa | HU14 |
| pedidos | `GET /comandas/{id}/pedidos` ✔ (pedidos, linhas, adicionais e totais) · `POST /comandas/{id}/pedidos` ✔ | garçom, caixa | HU05 |
| pedidos | `PUT /pedidos/{id}` ✔ (`{motivo, itens: [{id_pedido_item, quantidade \| cancelado}]}`) · `POST /pedidos/{id}/cancelar` ✔ (`{motivo}`) | garçom, caixa | HU07 |
| pedidos | `GET /pedidos/mais-pedidos?de=&ate=` ✔ (itens mais pedidos no período de até 31 dias: quantidade, com ½ como fração, e valor vendido; relatório geral) | caixa | — |
| cozinha | `GET /cozinha/fila` ✔ (pendentes, em preparo e prontos + entregues do dia, por ordem de chegada) · `PUT /cozinha/pedidos/{id}/status` ✔ (`{"status": "<próximo>"}`) | cozinha | HU06 |
| pagamentos | `POST /comandas/{id}/pagamento` ✔ (`{forma_pagamento, valor_total}`; caixa) · `GET /comandas/{id}/pagamento` ✔ (garçom, caixa) · `GET /pagamentos?de=&ate=&forma=` ✔ (período de até 31 dias, padrão hoje; inclui número da comanda, quem abriu e quem recebeu com função; caixa) | caixa | HU08 ✔, HU11 (parcial) |

## 3. Regras de negócio na base de dados e no PHP

Schema completo em [`database/init/001-schema.sql`](https://github.com/CarlosEduardoAndradeVenancio/Tudo_Na_Mesa/blob/dev/database/init/001-schema.sql).

```mermaid
erDiagram
    funcionarios ||--o{ funcionario_funcoes : tem
    categorias ||--o{ itens_cardapio : agrupa
    itens_cardapio ||--o{ item_adicionais_permitidos : "aceita"
    reservas ||--|{ reserva_mesas : reserva
    mesas ||--o{ reserva_mesas : "é reservada em"
    mesas ||--o{ comandas : "recebe (mesa)"
    comandas ||--o{ pedidos : reúne
    comandas ||--o| pagamentos : "é quitada por"
    pedidos ||--|{ pedido_itens : contém
    itens_cardapio ||--o{ pedido_itens : "é pedido em"
    pedido_itens ||--o{ pedido_item_adicionais : "leva"
    pedidos ||--o{ pedido_historico : registra
```

| Regra | Como é garantida |
| --- | --- |
| **Situação da mesa** (RF10) | Calculada pela view `vw_situacao_mesas`: *inativa* > *ocupada* (comanda aberta) > *reservada* (reserva cobrindo o instante atual) > *livre*. Comanda de retirada não ocupa mesa (RF08). |
| **RN01 / CA04 — ordem das comandas** | `ORDER BY numero da mesa, nome_cliente` na listagem de comandas abertas; comandas de balcão no fim. |
| **RN02 — várias funções** | Linhas em `funcionario_funcoes`; um login só, permissões somadas. |
| **RN03 — preço histórico** | `pedido_itens`, `pedido_item_sabores` e `pedido_item_adicionais` copiam o **preço** do cardápio no momento do pedido. Item em ½: o preço da linha é a soma de preço ÷ nº de sabores de cada sabor, arredondada no centavo (`pedidos_preco_fracionado`). O nome vem de `itens_cardapio` por `JOIN`: renomear um item muda o nome nos pedidos antigos. |
| **RN04 — várias comandas por mesa** | Nada impede duas comandas abertas na mesma mesa; comanda de mesa exige mesa **ativa** e nome do cliente (`CHECK` + `comandas/rules.php`). |
| **Número reutilizável da comanda** | `comandas.numero` é informado na abertura e pode se repetir no histórico; `uq_comandas_numero_aberta` impede repetição enquanto houver uma comanda aberta. O pagamento encerra a comanda na mesma transação e libera o número. `id_comanda` continua sendo a chave interna. |
| **RN05 — reserva sem sobreposição** | Para cada mesa da reserva, conflita se `inicio_novo < fim_existente AND fim_novo > inicio_existente` entre as reservas existentes (não há `status`: a desistência exclui a reserva). Checar com `SELECT ... FOR UPDATE` nas mesas **dentro** de `transacao()`, junto com o `INSERT` (senão dois caixas ao mesmo tempo passam). |
| **RN06 — pedido imutável** | Pedido `pronto`, `entregue` ou `cancelado` não aceita edição nem cancelamento (`pedidos/rules.php`, resposta 422). |
| **Adicionais** (RF02, CA05) | Só os vinculados ao produto em `item_adicionais_permitidos`; valem por unidade: total do item = `quantidade × (preco_unitario + Σ adicionais)`. |
| **Histórico do pedido** (CA05) | Toda edição/cancelamento grava `pedido_historico` com funcionário e **motivo obrigatório** (`CHECK`). A tela de pedidos mostra a última edição/cancelamento e a cozinha sinaliza pedidos editados. Mudanças de status não geram histórico; `atualizado_em` registra o instante mais recente. O pedido não guarda quem o anotou. |
| **Funcionários no pagamento** | `comandas.id_func_abertura` identifica quem abriu a comanda; `pagamentos.id_funcionario` e `funcao_recebimento` guardam quem recebeu o pagamento e sua função naquela operação. |
| **Totais** | Total do pedido = soma dos itens não cancelados; total da comanda = soma dos pedidos não cancelados. Calculados no SQL, nunca gravados. |
| **Pagamento** (RF07, CA07) | Um pagamento integral por comanda (`UNIQUE`). Gravar o pagamento e mudar a comanda para `encerrada` acontece na **mesma transação**. Valor > 0 (`CHECK`): comanda sem consumo não pode ser paga e, como não há cancelamento de comanda, fica aberta (ver [F9](decisoes-para-revisar.md)). |
| **Transferência** (RF13, CA13) | Só para mesa ativa; muda `id_mesa` da comanda. A situação das duas mesas se recalcula sozinha (view). |
| **Inativar em vez de apagar** | Funcionário, item, categoria e mesa têm `ativo`/`ativa`; nada é apagado (UC07 FA01). Exceção: a reserva é excluída na desistência (o `CASCADE` remove `reserva_mesas`). |
| **Senhas** (RNF03) | Só `password_hash()`, mínimo de 8 caracteres. O administrador escolhe a senha no cadastro e pode trocá-la na edição; não há senha temporária nem troca obrigatória no primeiro acesso. |

### 3.1 Status do pedido

```text
pendente ──► em_preparo ──► pronto ──► entregue
    │             │
    └─────────────┴──► cancelado   (com motivo; RN06 trava depois de "pronto")
```

## 4. Frontend: telas

Reservas não têm tela própria: a HU03 é feita pela tela `mesas/`, que chama as rotas `/reservas` (módulo `reservas` do backend).

| Tela (`features/`) | Quem abre | HU |
| --- | --- | --- |
| `autenticacao/login.html` ✔ | todos | HU01 |
| `inicio/` ✔ — menu com as telas permitidas (CA01) | logado | HU01 |
| `cardapio/` ✔ (leitura; gestão de itens, categorias e adicionais só para o administrador) | logado | HU02 ✔ |
| `comandas/` ✔ (lista e abertura) · `pedidos/?comanda=<n>` ✔ (detalhe da comanda com pedidos, histórico e total; "Novo pedido", "Editar" e "Cancelar pedido") | garçom, caixa (balcão: só caixa) | HU04 ✔, HU10 ✔, HU05 ✔, HU07 ✔, HU14 |
| `mesas/` ✔ (situação por data, ocupar a mesa abrindo comanda, cadastro; reservas do dia, "+ Nova Reserva" e desistência — status Reserva → livre — só para o caixa) | garçom, caixa | HU03 ✔, HU13 ✔, RF10 ✔ |
| `cozinha/` ✔ (fila com filtros por status, polling de 3 s e botão do próximo passo) | cozinha | HU06 ✔ |
| `pagamentos/` ✔ (pagamentos do dia e total; o recebimento é o "Fechar conta" do detalhe da comanda) | caixa | HU08 ✔, HU11 |
| `funcionarios/` ✔ (lista, cadastro e edição em modal) | administrador | HU09 ✔, HU12 ✔ |

## 5. Ordem sugerida de implementação

Segue o plano de sprints da documentação; cada etapa entrega algo que já roda de ponta a ponta.

1. **Sprint 1 — Cadastros:** HU01 (já na base), HU09 (funcionários), HU13 (mesas).
2. **Sprint 2 — Cardápio e comandas:** HU02 (gestão do cardápio), HU04 (abrir comanda).
3. **Sprint 3 — Pedidos e cozinha:** HU05, HU06, HU07.
4. **Sprint 4 — Finalização:** HU08, HU10, HU11.
5. **Sprint 5 — Mesas:** HU03 (reservas), HU12 (recuperação de senha), HU14 (transferência).

> A cozinha (HU06) tem prioridade "Baixa", mas sem ela o pedido não muda de status; por isso fica na sprint 3 junto com os pedidos.

## 6. Alterações da modelagem (V2) — para registrar na seção 5.10

| # | Alteração | Motivo |
| --- | --- | --- |
| 1 | Nova tabela `comandas` (tipo `mesa`/`retirada`, número físico reutilizável, mesa opcional, cliente, status `aberta`/`encerrada`, abertura/encerramento); `pedidos` ganha `id_comanda` e perde `numero_comanda`/`numero_mesa` | HU04/CA04 e HU10: abrir a comanda antes do primeiro pedido; `id_comanda` é a chave interna |
| 2 | `pagamentos` aponta para a comanda (1:1), guarda funcionário e função que recebeu; `pedidos` perde `id_pagamento`; `data`+`hora` viram `pago_em` | O pagamento quita e encerra a comanda |
| 3 | `mesas`: ganha `id_mesa` (o `numero` vira único), `capacidade` e `ativa`; perde `status_ocupacao` | Situação derivada (RF10, ADR 0004); RF12/HU13; trocar o número da mesa não quebra referências |
| 4 | `reservas`: `data`+`horario_inicio` viram `inicio_em`/`fim_em` (DATETIME); ganha `criado_em`; perde `id_funcionario`; sem `status` (a desistência exclui a reserva) | RN05 precisa de início e término; reserva que passa da meia-noite; autoria não é necessária |
| 5 | `reser_mesa` vira `reserva_mesas`, com PK própria (`id_reserva_mesa`), `UNIQUE (id_reserva, id_mesa)` e `ON DELETE CASCADE` | Mesma associação N:N; excluir a reserva remove os vínculos |
| 6 | Nova `funcionario_funcoes`; `funcionarios` perde `funcao` e `id_gerente` | RN02/CA08: várias funções; ninguém usa o gerente |
| 7 | `funcionarios`: ganha `sobrenome`, `ativo`, datas; `cpf` vira `CHAR(11)` só com dígitos; `senha` vira `senha_hash` | CA08 (nome e sobrenome), login por CPF sem duplicar com/sem máscara, HU12, inativar |
| 8 | Nova `categorias`; `itens_cardapio` troca o texto da categoria por `id_categoria` e ganha `tipo` (produto/adicional), `ativo`; descrição obrigatória | RF02 (categorias gerenciáveis), CA02, inativar em vez de apagar |
| 9 | Nova `item_adicionais_permitidos` | RF02: vincular adicionais aos produtos |
| 10 | `pedidos_itens` vira `pedido_itens`: ganha `preco_unitario`, `observacao` e `cancelado`; nova `pedido_item_adicionais` (com `preco_unitario`) | RN03 (preço histórico; o nome vem do cardápio), RF05 (observação por item), cancelar item sem apagar (CA05), adicionais por item (HU05) |
| 11 | Nova `pedido_historico` | CA05: toda edição/cancelamento com funcionário e justificativa |
| 12 | `pedidos`: perde `valor_total`, `data`, `hora`, `id_func_criacao` e `id_func_atualiza`; ganha `criado_em` e `atualizado_em`; `status` com `cancelado` | Total derivado; datas como DATETIME; autoria da criação não é necessária |
| 13 | `categorias` ganha `aceita_fracao`; nova `pedido_item_sabores` (`id_pedido_item`, `posicao` 1–2, `id_item`, `preco_unitario`) | Pizza/esfirra em ½ (2 sabores): uma linha do pedido com os sabores na ordem; o preço da linha é a soma das frações (RN03) |

## 7. Decisões tomadas nesta base — confirmar com o grupo

> Decisões menores da implementação (limites, rotas extras, desvios de protótipo) e divergências entre a documentação e o schema estão em [Decisões para revisar](decisoes-para-revisar.md).

| # | Decisão | Base na documentação | Alternativa |
| --- | --- | --- | --- |
| 1 | **Login pelo CPF** (sem coluna `login`) | UC01 e protótipo da tela de login | Login próprio (o RF01 fala em "login e senha") |
| 2 | **Reservas só por caixa e administrador** | RN05, RF03, UC04 | Incluir o garçom (a HU03 cita "caixa ou garçom") |
| 3 | **Reserva pode ter várias mesas** | MR (`reser_mesa`) | Uma mesa por reserva (mais simples) |
| 4 | **MariaDB** em vez de MySQL | Mesma família do XAMPP que o grupo conhece | MySQL 8.4 (sem diferença para o projeto) |
| 5 | **Tela inicial com menu** para todos | Protótipo "Tela Inicial" | Mandar cada função direto para sua tela |
| 6 | **Caixa também anota pedidos** | HU04 cita garçom ou caixa | Só o garçom (HU05/HU07) |
| 7 | **Comanda de balcão** é um tipo só (online e retirada); no banco e na API, `tipo = 'retirada'` | RF08, CA09 ("Balcão" ou "Mesa online") | Separar os dois tipos |
| 8 | **Comanda não é cancelada**: só sai de `aberta` pelo pagamento (`encerrada`). Ver [D2](decisoes-para-revisar.md) | — (não previsto) | Cancelar com motivo (comanda aberta por engano ou sem consumo) |
| 9 | **Status do pedido** como na seção 3.1, com os nomes do RF06 | RF06, CA06 | Nomes do protótipo da cozinha ("Não iniciado", "Em andamento", "Finalizado") |
| 10 | **Senha escolhida pelo administrador**, no cadastro e na edição, sem troca obrigatória | HU12 e UC08 citam "administrador" | Senha temporária gerada pelo sistema e trocada pelo funcionário no primeiro acesso |
| 11 | **Mesa ocupada não pode ser inativada** (409): antes é preciso encerrar ou transferir a comanda | RF12, CA12 (não tratam o caso) | Permitir e deixar a comanda numa mesa inativa |
| 12 | **Inativar uma categoria esconde os itens dela** do cardápio sem inativá-los; ao reativar, eles voltam | RF02 (inativar categorias) | Inativar os itens junto |
| 13 | **Não se muda o tipo** (produto ↔ adicional) de item com adicionais vinculados (409); a tela remove os vínculos antes | RF02, regra de `item_adicionais_permitidos` | Apagar os vínculos automaticamente |
| 14 | **O status do pedido anda um passo por vez** e a requisição informa o status desejado: se não for o próximo do atual, a resposta é 409 (dois cliques ou duas telas não pulam etapa). A cozinha também marca **entregue** | RF06, CA06, seção 3.1 | Um `POST .../avancar` sem corpo; o garçom marcar a entrega pela tela da comanda |
| 15 | **Editar pedido** = mudar quantidade ou cancelar item (CA05); item novo vai num **pedido novo**. Cancelar todos os itens pela edição é recusado: cancela-se o pedido inteiro. Pedido de comanda encerrada não muda (409) | CA05, RN06 | Permitir incluir itens e trocar adicionais/observação na edição |
| 16 | **Fechar conta confere o total**: o caixa envia o total que viu; se alguém anotou, editou ou cancelou pedido depois, a resposta é 409 e a tela mostra o valor novo. O valor gravado é sempre o do SQL. Pedido ainda não entregue **não impede** o pagamento (só um aviso) | RF07, CA07 | Confiar no total calculado sem conferência; bloquear o pagamento com pedido não entregue |

## 8. Pontos em aberto

### 8.1 A decidir

- **HU12 — recuperação de senha:** a documentação aceita "aprovação do administrador" **ou** "código/link por e-mail/telefone" (UC08). A base suporta a primeira (o administrador define uma nova senha na edição do funcionário). Para o código seria preciso guardar e-mail/telefone e ter envio de e-mail.
- **RN06 — exceção:** como o administrador/caixa autoriza alterar um pedido já pronto? (perfil + motivo no histórico?)
- **Cozinha cancelando pedido** (UC06 FA01: falta de ingrediente): permitir, com motivo?
- **Item esgotado** (UC03 FA01): usar `ativo = FALSE` ou criar um `disponivel` separado, para esgotar só naquele dia?
- **Comprovante de pagamento** (UC05): é só uma tela para imprimir?
- **Pagamento dividido:** fora do MVP (1 pagamento por comanda).
- **Limite de tentativas de login:** não implementado.
- **Backup (RNF04):** script de `mariadb-dump` agendado.
- **CI** (`php -l` e os testes de `backend/testes/` a cada pull request). Os testes das regras puras já existem; faltam testes das queries e dos endpoints.

### 8.2 Protótipos que divergem das regras

- A tela de funcionários mostra a **senha de acesso**: isso não pode existir (RNF03, só há o hash).
- A tela "Nova Comanda" pede o **número físico da comanda**. Ele pode ser reutilizado depois do pagamento; `id_comanda` permanece como chave interna.
- A tela da cozinha usa nomes de status diferentes do RF06 (ver decisão 9).

### 8.3 Inconsistências na documentação para corrigir

- **Escopo:** o README e a *Viabilidade de produto* falavam em controle de estoque; a *Documentação do desenvolvimento* (1.7) coloca **estoque fora do escopo**. O README foi alinhado à documentação.
- **Equipe:** a documentação lista 4 integrantes (e a RT03 diz 4); o README lista 5.
- **Critérios de aceitação:** a seção 4.5 (CA01–CA13) e a 6.2 (CA01–CA14) têm numeração e conteúdo diferentes (ex.: a justificativa obrigatória está no CA05 da 4.5, mas não no CA07 da 6.2).
- **Priorização (6.4):** usa outra numeração de HU e inclui "HU10 – Cadastro de Clientes" e "HU15", que não existem no backlog.
- **Sprints:** o 7.1 fala em 4 sprints de 2 semanas, mas o 7.2–7.4 descreve 5.
- **Categorias:** o estudo de caso lista categorias fixas; o RF02 pede categorias gerenciáveis (resolvido com a tabela `categorias`).
- **CA08:** "mais de uma função em logins distintos" contradiz a RN02 (um funcionário, várias funções). A base usa um login com várias funções.
- **RF04/CA04** exigem mesa na comanda, mas o RF08 cria comandas sem mesa (balcão): vale a exceção do RF08.
