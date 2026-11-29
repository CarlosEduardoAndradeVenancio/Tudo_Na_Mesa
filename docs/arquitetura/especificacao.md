# TudoNaMesa — Especificação técnica

Versão 1.0 · Base para o início do desenvolvimento.

Este documento complementa a **Documentação do Desenvolvimento** (`DOCUMENTAÇÃO DO DESENVOLVIMENTO.docx`: requisitos RF/RN/RNF, histórias HU01–HU16 e critérios de aceitação), que continua valendo. Onde ele muda algo do que foi entregue, a mudança está na seção 6 (para registrar na seção 5.10 da documentação) ou na seção 7 (decisões para o grupo confirmar).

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
| Registrar e excluir reservas | | ✔ | | ✔ |
| Consultar reservas (cliente e horário no card da mesa) | ✔ | ✔ | | ✔ |
| Abrir, editar (inclusive transferir de mesa) e cancelar comanda | ✔ | ✔ | | ✔ |
| Comanda de balcão (online/retirada) | | ✔ | | ✔ |
| Anotar, editar e cancelar pedido | ✔ | ✔ | | ✔ |
| Fila da cozinha e mudar status do pedido | | | ✔ | ✔ |
| Pagamento, histórico financeiro e relatórios (HU14, HU15) | | ✔ | | ✔ |
| Backup do banco e exportação dos dados (RNF04) | | | | ✔ |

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
| reservas | `GET /reservas?data=` ✔ (reservas que tocam o dia) · `POST /reservas` ✔ (`{id_mesas: [..], nome_cliente, inicio_em, fim_em, quantidade_pessoas}`: uma ou mais mesas, pessoas até a soma das capacidades; 409 em sobreposição em qualquer das mesas, RN05; as respostas trazem `mesas: [{id_mesa, numero}]`) · `DELETE /reservas/{id}` ✔ (desistência: a reserva é excluída) | caixa (o `GET` também garçom) | HU03 ✔ |
| comandas | `GET /comandas` ✔ (só as abertas, ordem RN01; inclui número físico; `?status=` só aceita `aberta`: encerradas e canceladas não são listadas) · `GET /comandas/{id}` ✔ · `POST /comandas` ✔ (`{numero, id_mesa, nome_cliente, da_reserva?}`; 409 `mesa_reservada` pela RN07) | garçom, caixa | HU04 |
| comandas | `POST /comandas/retirada` ✔ (`{numero, nome_cliente}`; rota própria para o roteador garantir o perfil) | caixa | HU10 |
| comandas | `PUT /comandas/{id}` ✔ (`{numero, nome_cliente, id_mesa, da_reserva?}`; trocar `id_mesa` é a **transferência**) · `POST /comandas/{id}/cancelar` ✔ (`{motivo}`; só sem pedido válido) | garçom, caixa | HU04 (RF04/CA04) |
| pedidos | `GET /comandas/{id}/pedidos` ✔ (pedidos, linhas, adicionais e totais) · `POST /comandas/{id}/pedidos` ✔ | garçom, caixa | HU05 |
| pedidos | `PUT /pedidos/{id}` ✔ (`{motivo, itens: [{id_pedido_item, quantidade \| cancelado}]}`) · `POST /pedidos/{id}/cancelar` ✔ (`{motivo}`) | garçom, caixa | HU07 |
| pedidos | `GET /pedidos/mais-pedidos?de=&ate=` ✔ (itens mais pedidos no período de até 31 dias: quantidade, com ½ como fração, e valor vendido; relatório de pedidos) | caixa | HU14 |
| cozinha | `GET /cozinha/fila` ✔ (pendentes, em preparo e prontos + entregues do dia, por ordem de chegada) · `PUT /cozinha/pedidos/{id}/status` ✔ (`{"status": "<próximo>"}`) | cozinha | HU06 |
| pagamentos | `POST /comandas/{id}/pagamento` ✔ (`{forma_pagamento, valor_total}`; caixa) · `GET /comandas/{id}/pagamento` ✔ (garçom, caixa) · `GET /pagamentos?de=&ate=&forma=` ✔ (período de até 31 dias, padrão hoje; inclui número da comanda, quem abriu e quem recebeu com função; caixa) | caixa | HU08 ✔, HU11 ✔, HU15 ✔ |
| backup | `GET /backup/tabelas` ✔ (tabelas e nº de linhas) · `GET /backup/sql` ✔ (cópia completa para restaurar) · `GET /backup/json` ✔ (todas as tabelas) · `GET /backup/planilha/{tabela}` ✔ (CSV de uma tabela). JSON e planilha não levam `senha_hash` | adm | RNF04 ✔ |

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
| **Situação da mesa** (RF10) | Calculada pela view `vw_situacao_mesas`: *inativa* > *ocupada* (comanda aberta) > *reservada* (de 1 hora antes do início até o fim da reserva, RN07) > *livre*. Comanda de retirada não ocupa mesa (RF08). |
| **RN01 / CA04 — ordem das comandas** | `ORDER BY numero` (número da comanda, do menor para o maior) na listagem: a comanda 1 vem antes da 5, mesmo que tenha sido aberta depois. |
| **RN02 — várias funções** | Linhas em `funcionario_funcoes`; um login só, permissões somadas. |
| **RN03 — preço histórico** | `pedido_itens`, `pedido_item_sabores` e `pedido_item_adicionais` copiam o **preço** do cardápio no momento do pedido. Item em ½: o preço da linha é a soma de preço ÷ nº de sabores de cada sabor, arredondada no centavo (`pedidos_preco_fracionado`). O nome vem de `itens_cardapio` por `JOIN`: renomear um item muda o nome nos pedidos antigos. |
| **RN04 — várias comandas por mesa** | Nada impede duas comandas abertas na mesma mesa; comanda de mesa exige mesa **ativa** e nome do cliente (`CHECK` + `comandas/rules.php`). |
| **Número reutilizável da comanda** | `comandas.numero` é informado na abertura e pode se repetir no histórico; `uq_comandas_numero_aberta` impede repetição enquanto houver uma comanda aberta. O pagamento (ou o cancelamento) encerra a comanda na mesma transação e libera o número. `id_comanda` continua sendo a chave interna. |
| **RN07 — margem antes da reserva** | De 1 hora antes do início até o fim de uma reserva, a mesa só recebe comanda das **pessoas da reserva**. Abrir comanda (ou transferir para a mesa) nesse intervalo responde 409 com `codigo: "mesa_reservada"`; a tela pergunta se são as pessoas da reserva e reenvia com `da_reserva: true` (`assets/js/mesa-reservada.js`). Regra em `comandas_reserva_bloqueia()`, checada com a mesa travada (`FOR UPDATE`). Ex.: reserva às 17:00 → a partir das 16:00 ninguém de fora senta na mesa. |
| **RN05 — reserva sem sobreposição** | Uma reserva pode ter várias mesas (grupos grandes) e a quantidade de pessoas não passa da soma das capacidades (`reservas_validar_mesas`). Para cada mesa da reserva, conflita se `inicio_novo < fim_existente AND fim_novo > inicio_existente` entre as reservas existentes (não há `status`: a desistência exclui a reserva). Checar com `SELECT ... FOR UPDATE` nas mesas (na ordem do id, para não haver deadlock) **dentro** de `transacao()`, junto com o `INSERT` (senão dois caixas ao mesmo tempo passam). |
| **RN09 — meio a meio só em pizzas** | Só categoria com `categorias.aceita_fracao` aceita item em ½ (`pedidos/rules.php`, 422); no banco, só **Pizzas** tem a coluna ligada (migration `2026-11-20-meio-a-meio-so-pizzas.sql`). A esfirra é sempre inteira. |
| **RN06 — pedido imutável** | Pedido `pronto`, `entregue` ou `cancelado` não aceita edição nem cancelamento (`pedidos/rules.php`, resposta 422). |
| **Adicionais** (RF02, CA05) | Só os vinculados ao produto em `item_adicionais_permitidos`; valem por unidade: total do item = `quantidade × (preco_unitario + Σ adicionais)`. |
| **Histórico do pedido** (CA05) | Toda edição/cancelamento grava `pedido_historico` com funcionário e **motivo obrigatório** (`CHECK`). A tela de pedidos mostra a última edição/cancelamento e a cozinha sinaliza pedidos editados. Mudanças de status não geram histórico; `atualizado_em` registra o instante mais recente. O pedido não guarda quem o anotou. |
| **Funcionários no pagamento** | `comandas.id_func_abertura` identifica quem abriu a comanda; `pagamentos.id_funcionario` identifica quem recebeu o pagamento (RF07). |
| **Totais** | Total do pedido = soma dos itens não cancelados; total da comanda = soma dos pedidos não cancelados. Calculados no SQL, nunca gravados. |
| **Pagamento** (RF07, CA07) | Um pagamento integral por comanda (`UNIQUE`). Gravar o pagamento e mudar a comanda para `encerrada` acontece na **mesma transação**. Valor > 0 (`CHECK`): comanda sem consumo não é paga, é **cancelada**. |
| **Editar e transferir comanda** (RF04, CA04) | `PUT /comandas/{id}` muda número, cliente e mesa da comanda **aberta**. Trocar a mesa é a transferência: a mesa nova passa pelas mesmas conferências da abertura (ativa e RN07), com a mesa travada. A situação das duas mesas se recalcula sozinha (view). |
| **Cancelar comanda** | Só a comanda **aberta** sem pedido válido (nenhum pedido ou todos cancelados): aberta por engano ou cliente que saiu sem consumir. Motivo obrigatório; grava `status = 'cancelada'`, `id_func_cancelamento`, `motivo_cancelamento` e `encerrada_em` (`ck_comandas_cancelamento`). Nada é apagado; a mesa e o número ficam livres. Comanda com pedido pronto ou entregue precisa ser paga (RN06). |
| **Inativar em vez de apagar** | Funcionário, item, categoria e mesa têm `ativo`/`ativa`; nada é apagado (UC07 FA01). Exceção: a reserva é excluída na desistência (o `CASCADE` remove `reserva_mesas`). |
| **Backup** (RNF04) | O administrador baixa na tela `backup/` a cópia do banco em SQL (estrutura + dados, inclusive `senha_hash`, para restaurar) e exporta os dados em JSON ou planilha CSV (sem `senha_hash`). A leitura é feita numa transação, para a cópia ser consistente. O backup **diário** é o `scripts/backup.sh` (`mariadb-dump` compactado, últimos 14 dias em `backups/`), agendado no cron do servidor. |
| **Senhas** (RNF03) | Só `password_hash()`, mínimo de 8 caracteres. O administrador escolhe a senha no cadastro e pode trocá-la na edição; não há senha temporária nem troca obrigatória no primeiro acesso. |

### 3.1 Status do pedido

```text
pendente ──► em_preparo ──► pronto ──► entregue
    │             │
    └─────────────┴──► cancelado   (com motivo; RN06 trava depois de "pronto")
```

### 3.2 Status da comanda

```text
aberta ──► encerrada   (pagamento; todos os pedidos entregues ou cancelados)
   │
   └─────► cancelada   (com motivo; só sem pedido válido)
```

Os diagramas completos (casos de uso, classes, atividades, sequência, MER e modelo físico) estão em [Diagramas](diagramas.md).

## 4. Frontend: telas

Reservas não têm tela própria: a HU03 é feita pela tela `mesas/`, que chama as rotas `/reservas` (módulo `reservas` do backend).

| Tela (`features/`) | Quem abre | HU |
| --- | --- | --- |
| `autenticacao/login.html` ✔ | todos | HU01 |
| `inicio/` ✔ — menu com as telas permitidas (CA01) | logado | HU01 |
| `cardapio/` ✔ (leitura; gestão de itens, categorias e adicionais só para o administrador) | logado | HU02 ✔ |
| `comandas/` ✔ (lista e abertura) · `pedidos/?comanda=<n>` ✔ (detalhe da comanda com pedidos, histórico e total; "Novo pedido", "Editar" e "Cancelar pedido"; "Editar comanda", que também transfere de mesa, e "Cancelar comanda") | garçom, caixa (balcão: só caixa) | HU04 ✔, HU10 ✔, HU05 ✔, HU07 ✔ |
| `comandas/relatorio.html` ✔ (relatório de pedidos do período: totais, faturamento, ticket médio e itens mais pedidos; imprimir/PDF) | caixa | HU14 ✔ |
| `pagamentos/relatorio.html` ✔ (relatório de pagamentos do período, filtro por forma, distribuição por forma; imprimir/PDF) | caixa | HU15 ✔ |
| `mesas/` ✔ (situação por data, ocupar a mesa abrindo comanda, cadastro; reservas do dia com um card por reserva, "+ Nova Reserva" e desistência — status Reserva → livre — só para o caixa; o garçom vê cliente e horário das reservas de hoje, só consulta) | garçom, caixa | HU03 ✔, HU13 ✔, HU16 ✔ |
| `cozinha/` ✔ (fila com filtros por status, polling de 3 s e botão do próximo passo) | cozinha | HU06 ✔ |
| `pagamentos/` ✔ (pagamentos do dia e total; o recebimento é o "Fechar conta" do detalhe da comanda) | caixa | HU08 ✔, HU11 |
| `funcionarios/` ✔ (lista, cadastro e edição em modal) | administrador | HU09 ✔, HU12 ✔ |
| `backup/` ✔ (baixar a cópia do banco em SQL; exportar tudo em JSON ou uma tabela em planilha) | administrador | RNF04 ✔ |

## 5. Ordem sugerida de implementação

Segue o plano de sprints da documentação; cada etapa entrega algo que já roda de ponta a ponta.

1. **Sprint 1 — Cadastros:** HU01 (já na base), HU09 (funcionários), HU13 (mesas).
2. **Sprint 2 — Cardápio e comandas:** HU02 (gestão do cardápio), HU04 (abrir comanda).
3. **Sprint 3 — Pedidos e cozinha:** HU05, HU06, HU07.
4. **Sprint 4 — Finalização:** HU08, HU10, HU11.
5. **Sprint 5 — Mesas:** HU03 (reservas), HU12 (recuperação de senha pelo administrador), HU16 (situação das mesas).
6. **Sprint 6 — Relatórios:** HU14 (relatório de pedidos), HU15 (relatório de pagamentos).

> A cozinha (HU06) tem prioridade "Baixa", mas sem ela o pedido não muda de status; por isso fica na sprint 3 junto com os pedidos.

## 6. Alterações da modelagem (V2) — para registrar na seção 5.10

| # | Alteração | Motivo |
| --- | --- | --- |
| 1 | Nova tabela `comandas` (tipo `mesa`/`retirada`, número físico reutilizável, mesa opcional, cliente, status `aberta`/`encerrada`, abertura/encerramento); `pedidos` ganha `id_comanda` e perde `numero_comanda`/`numero_mesa` | HU04/CA04 e HU10: abrir a comanda antes do primeiro pedido; `id_comanda` é a chave interna |
| 2 | `pagamentos` aponta para a comanda (1:1) e guarda o funcionário que recebeu; `pedidos` perde `id_pagamento`; `data`+`hora` viram `pago_em` | O pagamento quita e encerra a comanda |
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
| 13 | `categorias` ganha `aceita_fracao`; nova `pedido_item_sabores` (`id_pedido_item`, `posicao` 1–2, `id_item`, `preco_unitario`) | Pizza em ½ (2 sabores; a esfirra deixou de aceitar em 2026-11-20, RN09): uma linha do pedido com os sabores na ordem; o preço da linha é a soma das frações (RN03) |
| 14 | Nova `migrations_aplicadas` (`id_migration`, `arquivo` único, `aplicada_em`), criada pelo `database/migrations/aplicar.sh`; o `001-schema.sql` vira linha de base e cada mudança posterior é uma migration | Evoluir o banco sem apagar os dados (D2 em melhorias-e-ideias; trade-off 17) |
| 14 | `comandas`: `status` ganha `cancelada`; novas `id_func_cancelamento` e `motivo_cancelamento` (obrigatórias só na cancelada, `ck_comandas_cancelamento`) | Comanda aberta por engano ou sem consumo tinha que ficar aberta para sempre (o pagamento exige valor > 0) |
| 15 | `vw_situacao_mesas`: a mesa fica *reservada* a partir de 1 hora antes do início da reserva | RN07 (margem mínima para ocupar a mesa) |
| 16 | Dados (sem mudança de estrutura): `categorias.aceita_fracao = FALSE` nas Esfirras (migration `2026-11-20-meio-a-meio-so-pizzas.sql`) | RN09: só pizzas são pedidas meio a meio |

## 7. Decisões tomadas nesta base — confirmar com o grupo

> Decisões menores da implementação (limites, rotas extras, desvios de protótipo) e divergências entre a documentação e o schema estão em [Decisões para revisar](decisoes-para-revisar.md).

| # | Decisão | Base na documentação | Alternativa |
| --- | --- | --- | --- |
| 1 | **Login pelo CPF** (sem coluna `login`) | UC01 e protótipo da tela de login | Login próprio (o RF01 fala em "login e senha") |
| 2 | **Reservas só por caixa e administrador** (desde 2026-11-27 o garçom **consulta**: vê cliente e horário no card da mesa, sem registrar nem excluir) | RN05, RF03, UC04 | Incluir o garçom (a HU03 cita "caixa ou garçom") |
| 3 | **Reserva pode ter várias mesas** (implementado em 2026-11-20: a tela de mesas marca uma ou mais mesas, e as pessoas cabem na soma das capacidades) | MR (`reser_mesa`), RF03 e CA03 revisados | Uma mesa por reserva (mais simples) |
| 4 | **MariaDB** em vez de MySQL | Mesma família do XAMPP que o grupo conhece | MySQL 8.4 (sem diferença para o projeto) |
| 5 | **Tela inicial com menu** para todos | Protótipo "Tela Inicial" | Mandar cada função direto para sua tela |
| 6 | **Caixa também anota pedidos** | HU04 cita garçom ou caixa | Só o garçom (HU05/HU07) |
| 7 | **Comanda de balcão** é um tipo só (online e retirada); no banco e na API, `tipo = 'retirada'` | RF08, CA09 ("Balcão" ou "Mesa online") | Separar os dois tipos |
| 8 | **Comanda pode ser cancelada** com motivo, só se não tiver pedido válido (aberta por engano ou cliente saiu sem consumir). Com pedido pronto ou entregue, precisa ser paga. Decidido em 2026-11-16 | Glossário: "nada é apagado"; CHECK `valor_total > 0` no pagamento | Não cancelar (a comanda sem consumo ficaria aberta para sempre) |
| 9 | **Status do pedido** como na seção 3.1, com os nomes do RF06 | RF06, CA06 | Nomes do protótipo da cozinha ("Não iniciado", "Em andamento", "Finalizado") |
| 10 | **Senha escolhida pelo administrador**, no cadastro e na edição, sem troca obrigatória | HU12 e UC08 citam "administrador" | Senha temporária gerada pelo sistema e trocada pelo funcionário no primeiro acesso |
| 11 | **Mesa ocupada não pode ser inativada** (409): antes é preciso encerrar ou transferir a comanda | RF12, CA12 (não tratam o caso) | Permitir e deixar a comanda numa mesa inativa |
| 12 | **Inativar uma categoria esconde os itens dela** do cardápio sem inativá-los; ao reativar, eles voltam | RF02 (inativar categorias) | Inativar os itens junto |
| 13 | **Não se muda o tipo** (produto ↔ adicional) de item com adicionais vinculados (409); a tela remove os vínculos antes | RF02, regra de `item_adicionais_permitidos` | Apagar os vínculos automaticamente |
| 14 | **O status do pedido anda um passo por vez** e a requisição informa o status desejado: se não for o próximo do atual, a resposta é 409 (dois cliques ou duas telas não pulam etapa). A cozinha também marca **entregue** | RF06, CA06, seção 3.1 | Um `POST .../avancar` sem corpo; o garçom marcar a entrega pela tela da comanda |
| 15 | **Editar pedido** = mudar quantidade ou cancelar item (CA05); item novo vai num **pedido novo**. Cancelar todos os itens pela edição é recusado: cancela-se o pedido inteiro. Pedido de comanda encerrada não muda (409) | CA05, RN06 | Permitir incluir itens e trocar adicionais/observação na edição |
| 16 | **Fechar conta confere o total**: o caixa envia o total que viu; se alguém anotou, editou ou cancelou pedido depois, a resposta é 409 e a tela mostra o valor novo. O valor gravado é sempre o do SQL. Só se paga comanda com **todos os pedidos entregues** (cancelados não contam); senão, 409 ([F3](decisoes-para-revisar.md)) | RF07, CA07 | Confiar no total calculado sem conferência; deixar pagar com pedido não entregue |
| 17 | **RN07: margem de 1 hora antes da reserva.** A mesa só recebe as pessoas da reserva de 1 h antes do início até o fim. Para não travar as pessoas da reserva (que chegam nesse intervalo), a tela pergunta "Estas pessoas são da reserva?" e reenvia com `da_reserva: true`; na tela de mesas, ocupar a partir do status "Reserva" já conta como as pessoas da reserva | RN07, CA03, decisão do grupo (2026-11-16) | Bloquear só de 1 h antes até o início, e liberar a mesa a partir do horário da reserva |
| 18 | **Editar a comanda inclui a transferência** (`PUT /comandas/{id}` com outra mesa), em vez de uma rota `/transferir` separada | RF04, CA04 ("a comanda pode ter suas informações alteradas") | Rota própria de transferência |

## 8. Pontos em aberto

### 8.1 A decidir

- **RN06 — exceção:** como o administrador/caixa autoriza alterar um pedido já pronto? (perfil + motivo no histórico?)
- **Item esgotado** (UC03 FA01): usar `ativo = FALSE` ou criar um `disponivel` separado, para esgotar só naquele dia?
- **Pagamento dividido:** fora do MVP (1 pagamento por comanda).
- **Limite de tentativas de login:** não implementado.
- **CI** (`php -l` e os testes de `backend/testes/` a cada pull request). Os testes das regras puras já existem; faltam testes das queries e dos endpoints.

**Feito em 2026-11-17:** backup e exportação (RNF04): tela `backup/` do administrador (SQL, JSON e planilha) e `scripts/backup.sh` para o backup diário ([B1–B6](decisoes-para-revisar.md#rnf04--backup-e-exportação)).

**Decididos em 2026-11-16** (e corrigidos na documentação):

- **HU12 / UC08 — senha:** só o administrador redefine a senha de um funcionário (na edição do cadastro). Não há "esqueci minha senha" nem envio de código por e-mail ou telefone.
- **Cozinha cancelando pedido** (antigo UC06 FA01): não existe. Se faltar ingrediente, o pessoal do salão conversa com o cliente e o garçom ou caixa cancela o pedido; o sistema não controla estoque.
- **Comprovante de pagamento** (antigo UC05): não existe. O pagamento fica no histórico (HU11) e nos relatórios (HU15).
- **Transferência de comanda:** é a edição da comanda com outra mesa (decisão 18). A comanda também pode ser cancelada (decisão 8).

### 8.2 Protótipos que divergem das regras

- A tela de funcionários mostra a **senha de acesso**: isso não pode existir (RNF03, só há o hash).
- A tela "Nova Comanda" pede o **número físico da comanda**. Ele pode ser reutilizado depois do pagamento; `id_comanda` permanece como chave interna.
- A tela da cozinha usa nomes de status diferentes do RF06 (ver decisão 9).

### 8.3 Inconsistências na documentação

Na revisão de 2026-11-16 a *Documentação do desenvolvimento* (.docx) foi corrigida com marcação de cor: **laranja** = trecho alterado, **verde** = acrescentado, **vermelho riscado** = removido. Foram alinhados ao sistema:

- regras: RN02 (título), a segunda RN06 virou **RN07**, RNF07 (texto cortado);
- requisitos e critérios: RF04/CA04 (ordem pelo número da comanda; retirada sem mesa), RF11/CA12 (só o administrador redefine a senha), RF15/CA09 (um login com várias funções), CA06 (a fila mostra também prontos e entregues), CA15 (filtro por forma e mensagem de lista vazia), HU03 (só caixa reserva);
- casos de uso UC01–UC18 e os diagramas das seções 5.1 e 5.4–5.9 (gerados de [Diagramas](diagramas.md));
- planejamento: seis sprints (7.1), quadro 9.1 sem a transferência como item separado, matriz de rastreabilidade com a numeração de CAs da 6.2.

Continuam valendo:

- **Critérios de aceitação:** a seção 4.5 e a 6.2 têm numeração diferente (a 6.2 inclui o CA07 de edição de pedidos). O código e este documento citam a **4.5**.
- **Categorias:** o mini mundo lista categorias fixas; o RF02 pede categorias gerenciáveis (resolvido com a tabela `categorias`).
