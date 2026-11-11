# Decisões para revisar

Decisões tomadas durante a implementação **sem confirmação prévia**, para alguém do grupo olhar depois. Cada passo novo acrescenta linhas aqui.

**Como usar:** leia a linha e troque o **Status**:

- `pendente`: ninguém olhou ainda;
- `ok`: a decisão fica;
- `mudar`: escreva ao lado o que deve ser feito.

As decisões de **regra de negócio** que também valem para a documentação oficial ficam na [seção 7 da especificação](especificacao.md#7-decisões-tomadas-nesta-base--confirmar-com-o-grupo). Aqui elas aparecem só com o número e o link.

## Documentação desatualizada em relação ao schema

Os commits `91e43cd` (`refactor(banco): simplifica o schema V2`) e `4226a8e` (`refactor(banco): alterado e removido informações de mesas/reservas...`) mudaram o banco, mas a documentação não acompanhou. Em 2026-11-09 a documentação foi alinhada ao schema atual (D1 a D4 e D6), e a coluna `mesas.ocupada` foi removida (D5).

| # | Divergência | Consequência | O que decidir | Status |
| --- | --- | --- | --- | --- |
| D1 | `pedido_itens.nome_item` e `pedido_item_adicionais.nome_adicional` foram removidos, mas `CLAUDE.md`, a especificação (§6, linha 10), `decisoes-e-trade-offs.md`, `guia-do-desenvolvedor.md` e `melhorias-e-ideias.md` ainda dizem que o **nome** é copiado no pedido. | O **preço** continua congelado (RN03). O **nome** vem de `itens_cardapio`: renomear um item muda o nome nos pedidos antigos e no histórico. | Voltar a copiar o nome (2 colunas e `down -v`) **ou** corrigir a documentação. A HU05 foi feita com o schema atual (nome por `JOIN`). | ok: documentação corrigida (o nome não é copiado; voltar a copiar continua possível) |
| D2 | O cancelamento de comanda saiu do schema (`status` é só `aberta`/`encerrada`), mas a especificação §3 ("Cancelar comanda") e a decisão 8 da §7 ainda o descrevem. | Comanda aberta por engano não tem como ser cancelada; só encerrada pelo pagamento, que exige valor > 0. | Corrigir a doc **ou** voltar a ter o cancelamento. | ok: documentação corrigida (sem cancelamento de comanda; a comanda sem consumo continua sem saída, ver F9) |
| D3 | `reservas.status` saiu do schema (desistência exclui a reserva), mas a RN05 na especificação §3 ainda fala em reservas `confirmada`. | Só a documentação está errada; afeta quem for implementar a HU03. | Corrigir a especificação. | ok: especificação corrigida (RN05 e rota `DELETE /reservas/{id}`) |
| D4 | `mudanca_status` saiu de `pedido_historico`, mas o cabeçalho de `backend/src/modules/cozinha/handlers.php` ainda diz que mudar o status gera histórico. | Sem histórico de status. Na HU06 fiquei com o schema atual: só a **última** mudança fica registrada (`pedidos.id_func_atualiza` e `atualizado_em`); corrigi o cabeçalho do módulo e a §3 da especificação. | Aceitar (feito assim) **ou** voltar a ter `mudanca_status` (`ENUM` + `down -v`) para ver todo o caminho do pedido. | ok: documentação alinhada (só a última mudança de status fica registrada) |
| D5 | O commit `4226a8e` criou `mesas.ocupada` e fez a `vw_situacao_mesas` ler *ocupada* dessa coluna, em vez de procurar comanda aberta. **Nenhum código grava essa coluna**: abrir comanda, pagar e (futuramente) transferir não a alteram. | **Bug:** depois de um `down -v`, nenhuma mesa aparece como *ocupada*, mesmo com comanda aberta, e a decisão 11 da §7 (mesa ocupada não pode ser inativada) deixa de valer. Também contraria a ADR 0004 e o comentário de `comandas/handlers.php`. | Voltar a derivar *ocupada* das comandas abertas (remover a coluna) **ou** manter a coluna e atualizá-la, dentro de `transacao()`, ao abrir comanda, ao encerrar a última comanda da mesa e ao transferir (e escrever uma nova ADR). | ok: coluna removida e view de volta à versão derivada das comandas abertas (ADR 0004 mantida) |
| D6 | O commit `4226a8e` também removeu `funcionarios.deve_trocar_senha`, a função `administrador_master`, `reservas.telefone_cliente` e `pedidos.observacao`, e deixou `pedidos.id_func_atualiza` aceitar `NULL`. | Nenhum código usava essas colunas. A documentação foi conferida: a observação continua por item (`pedido_itens.observacao`) e a reserva guarda só o nome do cliente. | — | ok: documentação alinhada |

## Geral / processo

| # | O que foi feito | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| G1 | Push direto na `dev`, sem PR, da HU13 (`0f4253c`), depois das HU02, HU04 e HU05 e depois das HU06, HU07 e HU08 (com a correção do login). | Pedido explícito ("commit push dev"). | PR revisado por outro membro, como diz `fluxo-de-desenvolvimento.md`. | pendente |
| G2 | A mudança em `layout.js` (tirar o nome do funcionário do cabeçalho) foi para um commit separado (`4f59a06`). | Não misturar com a HU13. | Ir junto. | pendente |
| G3 | As branches empilhadas `feature/cardapio-gestao` (HU02) → `feature/comandas-abertura` (HU04) → `feature/pedidos-anotacao` (HU05) entraram na `dev` por fast-forward, sem PR; o mesmo vale para `feature/cozinha-fila` (HU06) → `feature/pedidos-edicao` (HU07 + `fix(autenticacao)`) → `feature/pagamentos-fechamento` (HU08). | Pedido explícito ("commit push dev"). | Um PR por branch, na ordem. | pendente |
| G4 | `docs/prototipos-telas/` foi versionado em commit próprio (`docs(estrutura)`), a pedido. | Pedido explícito. | — | ok |
| G5 | O navegador guarda versões antigas de `layout.js` e `navegacao.js` (o Apache não manda `Cache-Control`). Durante o desenvolvimento é preciso recarregar com Ctrl+Shift+R. | Nada foi alterado ainda. | `Header set Cache-Control "no-cache"` para `/assets` e `/features` no Apache (`docker/`). | pendente |
| G6 | O login quebrava no celular por causa de um `.autenticacao` solto no CSS (commit `4f659a1`), que desligava o tamanho da logo (1366 px). Corrigido em commit próprio (`fix(autenticacao)`). | Pedido do usuário. | — | pendente |

## HU13 — Mesas

| # | O que decidi | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| M1 | Mesa com comanda aberta não pode ser inativada (409). Ver [§7 nº 11](especificacao.md#7-decisões-tomadas-nesta-base--confirmar-com-o-grupo). | A comanda ficaria presa numa mesa fora de uso. | Permitir. | pendente |
| M2 | Número da mesa de 1 a 9999 e capacidade de 1 a 50 lugares. | Limites razoáveis para uma pizzaria. | Outros limites. | pendente |
| M3 | O filtro inicial da tela de mesas passou de "Reservadas" para "Mesas livres". | Sem reservas (HU03), a tela abria vazia. | Manter "Reservadas", como no protótipo. | pendente |
| M4 | O filtro "Inativas" e o lápis de edição aparecem só para o administrador. | Só ele cadastra e inativa (HU13). | — | pendente |
| M5 | O card da mesa reservada não mostra mais o nome do cliente (era dado de exemplo). | A view ainda não traz o cliente; volta com a HU03. | — | pendente |

## HU02 — Cardápio

| # | O que decidi | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| C1 | Rota extra `GET /cardapio/gestao` (só administrador), com itens inativos e categorias. | O `GET /cardapio` mostra só o que está ativo, e o handler não pode conferir a função. | `GET /cardapio?todos=1` checando o perfil no handler, o que foge do padrão do projeto. | pendente |
| C2 | Inativar uma categoria esconde os itens dela sem inativá-los. Ver [§7 nº 12](especificacao.md#7-decisões-tomadas-nesta-base--confirmar-com-o-grupo). | Reativar a categoria traz tudo de volta. | Inativar os itens junto. | pendente |
| C3 | Não se troca o tipo (produto ↔ adicional) de item com vínculos (409); a tela remove os vínculos antes. Ver [§7 nº 13](especificacao.md#7-decisões-tomadas-nesta-base--confirmar-com-o-grupo). | Evita vínculo inconsistente. | — | pendente |
| C4 | O preço aceita vírgula (`39,90`), vai até 99.999.999,99 e tem no máximo 2 casas. A descrição tem no máximo 1000 caracteres. | Limite do `DECIMAL(10,2)`; a descrição é `TEXT`. | — | pendente |
| C5 | Mantive os **cards** já portados em vez da **tabela** do protótipo. | Visual igual ao das outras telas. | Tabela como no protótipo. | pendente |
| C6 | O formulário de item ganhou o campo **Tipo** (produto/adicional), que o protótipo não tem. | Sem ele não dá para cadastrar adicionais (bordas). | — | pendente |
| C7 | Categoria inativa não aparece no select de item novo. Na edição, aparece só se já for a do item. | Evita cadastrar item escondido. | — | pendente |
| C8 | As abas de categoria seguem a ordem alfabética, com as categorias só de adicionais no fim. | Era a ordem antes da HU02 (Pizzas antes de Adicionais). | Só ordem alfabética. | pendente |

## HU04 / HU10 — Comandas

| # | O que decidi | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| K1 | A HU04 foi feita sem pedidos; a HU05 veio no passo seguinte. | A pergunta de escopo ficou sem resposta; segui o recomendado. | Fazer as duas juntas. | pendente |
| K2 | O balcão tem rota própria, `POST /comandas/retirada` (só caixa), em vez do `POST /comandas` único da especificação. | O roteador garante o perfil; os handlers não conferem função. | Um `POST /comandas` com `tipo`, conferindo o caixa no handler. | pendente |
| K3 | Mesa **reservada** pode receber comanda; a abertura não confere reserva. | O cliente da reserva chega e senta. A HU03 ainda não existe. | Avisar ou bloquear quando a reserva é de outra pessoa. | pendente |
| K4 | O detalhe da comanda é a tela `features/pedidos/?comanda=N`. Criei `voltarPara` em `TELAS` (`navegacao.js`) e no `layout.js`, para o voltar ir às comandas. | `pedidos` já existia como tela "aberta a partir de uma comanda". | Uma tela `comanda/` separada. | pendente |
| K5 | Tirei a prévia "A comanda receberá o número X" do formulário. | Era um palpite do front (pode haver outra comanda criada ao mesmo tempo). O número aparece depois de criar. | — | pendente |
| K6 | O administrador também abre comanda de balcão. | O administrador sempre passa no roteador (regra da base). | — | pendente |
| K7 | Ficaram de fora o total na lista de comandas, o cancelamento (ver D2) e a transferência (HU14). | Fora do escopo da HU04. | — | pendente |

## HU05 — Anotar pedidos

| # | O que decidi | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| P1 | Só a HU05 (anotar). Editar e cancelar pedido ou item com motivo ficam para a HU07. | Passos menores e revisáveis. | Fazer junto. | pendente |
| P2 | A coluna `pedidos.observacao` (do pedido inteiro) **não é usada**; só a observação por item (`pedido_itens.observacao`). | Duas caixas de texto parecidas confundem; a documentação fala em observação por item. | Remover a coluna do schema **ou** usar as duas. | ok: a coluna foi removida do schema em `4226a8e` |
| P3 | Rota de leitura `GET /comandas/{id}/pedidos` no módulo `pedidos`; `GET /comandas/{id}` não traz mais `pedidos: []`. | Um módulo não usa o SQL de outro (regra da base). | Embutir os pedidos no detalhe da comanda. | pendente |
| P4 | `GET /cardapio` passou a devolver `adicionais` (ids permitidos **e ativos**) em cada item. | O garçom precisa saber quais adicionais oferecer; `/gestao` é só do administrador. | Rota separada só para isso. | pendente |
| P5 | Limites do pedido: até 50 linhas, quantidade de 1 a 99 por linha e observação de até 255 caracteres. | O tamanho da coluna é 255; os outros são proteção contra erro de digitação. | Outros limites. | pendente |
| P6 | O total por pedido e o total da comanda são calculados no SQL. O pedido **cancelado** continua na lista com seu valor, mas não entra no total da comanda. | Regra "Totais" da especificação §3. | Esconder os pedidos cancelados. | pendente |
| P7 | Pedir o mesmo produto duas vezes no "Novo pedido" gera **duas linhas** (cada uma com seus adicionais e sua observação), em vez de somar a quantidade. | Uma pizza com borda e outra sem são linhas diferentes. | Somar quando item, adicionais e observação forem iguais. | pendente |
| P8 | "Pedido 01, 02…" é a ordem do pedido **dentro da comanda**, não o `id_pedido` do banco. | Igual ao protótipo `detalhes-comanda.png`. | Mostrar o id global. | pendente |
| P9 | Os rótulos de status seguem o RF06 (Pendente, Em preparo, Pronto, Entregue, Cancelado), não os do protótipo ("Finalizado", "Em andamento"). | Decisão 9 da §7. | — | pendente |
| P10 | O total do "Novo pedido" é uma **estimativa** do navegador; o valor gravado usa o preço do cardápio no momento do POST (RN03). Item inativado no meio do caminho é recusado (422) com o nome do item. | O servidor é a fonte do preço. | — | pendente |
| P11 | O catálogo do "Novo pedido" mostra só **produtos**; os adicionais aparecem como caixas dentro de cada produto, já com o preço. | Adicional não é pedido sozinho (o backend recusa). | — | pendente |

## HU06 — Cozinha

| # | O que decidi | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| Z1 | Mudar status **não** grava `pedido_historico` (ver D4). | O schema atual não tem `mudanca_status`. | Voltar com a coluna. | ok (ver D4) |
| Z2 | O PUT recebe o status **desejado** e só aceita o próximo do atual (409 caso contrário), com o pedido travado (`FOR UPDATE`). Ver [§7 nº 14](especificacao.md#7-decisões-tomadas-nesta-base--confirmar-com-o-grupo). | Dois cozinheiros ou dois cliques não pulam etapa. | `POST .../avancar` sem corpo, que avançaria duas vezes. | pendente |
| Z3 | Quem marca **entregue** é a cozinha (botão na tela dela); o garçom não tem esse botão na comanda. | A rota da especificação é só da cozinha e a tela de exemplo já tinha o botão. | Dar ao garçom um "Marcar como entregue" no detalhe da comanda (rota com `garcom`). | pendente |
| Z4 | A fila traz todos os pendentes, em preparo e prontos, mas os **entregues só do dia** (`atualizado_em >= CURDATE()`). | Sem limite, a aba "Entregues" cresceria para sempre. | Últimos N entregues; ou não mostrar entregues. | pendente |
| Z5 | Pedido de comanda já **encerrada** continua na fila. | A comida ainda precisa sair; o pagamento (HU08) ainda não existe. | Esconder; ou impedir encerrar comanda com pedido não entregue (decidir na HU08). | pendente |
| Z6 | Itens **cancelados** não aparecem na cozinha; pedido cancelado sai da fila. | A cozinha não deve preparar o que foi cancelado (HU07). | Mostrar riscado. | pendente |
| Z7 | Identificação na fila: "Pedido 02" (posição na comanda, igual à tela da comanda) + cliente + "Comanda N" + hora de chegada. | O id global do pedido não aparece em nenhuma outra tela. | Mostrar o `id_pedido`. | pendente |
| Z8 | A cozinha **não cancela** pedido (8.1 da especificação: falta de ingrediente) e o PUT recusa `cancelado` (422). | Cancelar exige motivo e é da HU07. | Cozinha cancela com motivo na HU07. | pendente |
| Z9 | A tela abre no filtro **Pendentes** e mantém os filtros com contagem; o mapa de status/rotulos é do RF06. | Igual à tela de exemplo. | — | pendente |

## HU07 — Editar e cancelar pedidos

| # | O que decidi | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| E1 | A edição só **muda quantidade** ou **cancela item**. Não inclui item novo nem troca adicional ou observação. Ver [§7 nº 15](especificacao.md#7-decisões-tomadas-nesta-base--confirmar-com-o-grupo). | O CA05 fala só em "alterar quantidades ou cancelar itens"; item novo já tem o "Adicionar pedido". | Edição completa (incluir item, trocar adicional e observação). | pendente |
| E2 | Pedido **em preparo** ainda pode ser editado e cancelado; só pronto, entregue e cancelado travam (422). | É o texto da RN06 ("Pronto" ou "Entregue"). | Travar já em "em preparo" (a pizza já está no forno). | pendente |
| E3 | A **exceção da RN06** (administrador ou caixa alterar pedido pronto) **não** foi feita; continua em aberto na §8.1. | Falta decidir como seria a autorização. | Rota própria só do caixa (o administrador sempre passa) para cancelar pedido pronto com motivo. | pendente |
| E4 | Cancelar **todos** os itens pela edição é recusado (422): é preciso usar "Cancelar pedido". | Evita um pedido "vivo" sem nada, que continuaria na fila da cozinha. | Cancelar o pedido automaticamente. | pendente |
| E5 | Item cancelado **não volta** (não há "descancelar"). | O histórico fica mais simples de ler. | Permitir reativar com motivo. | pendente |
| E6 | Pedido de comanda **encerrada** não muda (409). | Depois do pagamento o valor não pode mudar. | — | pendente |
| E7 | Uma edição gera **uma** linha em `pedido_historico` (`acao = edicao`), com todas as mudanças em `detalhes` ("Mussarela: quantidade 2 → 1; Suco: item cancelado"). O cancelamento grava "Status anterior: ...". | Um motivo vale para o conjunto de mudanças feitas juntas. | Uma linha por item alterado. | pendente |
| E8 | O histórico aparece no cartão do pedido (quem, quando, motivo e o que mudou) e `GET /comandas/{id}/pedidos` passou a trazer `historico` em cada pedido. | O CA05 pede a identificação de quem alterou; sem tela ninguém vê. | Mostrar só para o administrador ou o caixa. | pendente |
| E9 | A cozinha **não cancela** pedido: a rota é só de garçom e caixa (403 para a cozinha). | Ponto em aberto na §8.1 (falta de ingrediente). | Incluir `cozinha` na rota de cancelar. | pendente |
| E10 | A fila da cozinha ganhou o selo **"Alterado"** nos pedidos editados. Pedido cancelado some da fila **sem aviso**. | Quem já está preparando precisa notar a mudança. | Avisar o cancelamento com um toast na cozinha, ou manter o pedido riscado por um tempo. | pendente |
| E11 | O motivo vai até 255 caracteres (tamanho da coluna) e só espaços conta como vazio. | — | — | pendente |

## HU08 — Pagamento e encerramento

| # | O que decidi | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| F1 | O recebimento é feito no **detalhe da comanda** ("Fechar conta", só para caixa e administrador). O "Adicionar novo pagamento" da tela de pagamentos leva à lista de comandas. | O CA07 pede ver os itens e o total antes de receber, e isso já está no detalhe. | Escolher a comanda num select dentro da tela de pagamentos. | pendente |
| F2 | O POST manda o **total conferido** e o servidor recusa (409) se ele não bate com o total atual. Ver [§7 nº 16](especificacao.md#7-decisões-tomadas-nesta-base--confirmar-com-o-grupo). | Evita cobrar um valor velho quando o garçom anota um pedido com a conta aberta. | Não conferir. | pendente |
| F3 | Pedido **não entregue** (pendente, em preparo ou pronto) não bloqueia o pagamento; o diálogo só avisa. O pedido continua na fila da cozinha (Z5). | O balcão costuma pagar antes de receber. | Bloquear; ou exigir tudo entregue só na comanda de mesa. | pendente |
| F4 | O **troco** é calculado só na tela (valor recebido é opcional) e **não é gravado**. | O schema não tem coluna para isso e o RF07 não pede. | Gravar o valor recebido e o troco. | pendente |
| F5 | O formulário tem **4 formas** (dinheiro, PIX, cartão de crédito e cartão de débito), como o `ENUM`, apesar de o RF07 citar só "Cartão". | O protótipo mostra crédito e débito separados. | Uma forma "Cartão" só. | pendente |
| F6 | A soma do total foi **repetida** em `pagamentos/queries.php` (a mesma de `pedidos_total_da_comanda`). | Regra da base: um módulo não chama o SQL de outro. | Uma view `vw_total_comandas` usada pelos dois módulos (muda o schema). | pendente |
| F7 | Rota extra `GET /comandas/{id}/pagamento` (garçom e caixa): a comanda encerrada mostra como foi paga, por quanto, quando e quem recebeu. | Sem ela o olho da lista de pagamentos levaria a uma comanda sem informação do pagamento. | — | pendente |
| F8 | A tela de pagamentos já lista os pagamentos do **dia** (`GET /pagamentos?data=`, padrão hoje) com o total, como no protótipo. Isso adianta parte da HU11; ficam para ela as comandas encerradas, o total por forma e outros filtros. | A tela do protótipo é essa lista. | Deixar a lista toda para a HU11. | pendente |
| F9 | Comanda **sem consumo** continua sem saída: o pagamento exige valor > 0 (422) e não existe cancelamento de comanda (D2). | Depende da decisão D2. | Voltar com o cancelamento de comanda. | pendente |
| F10 | `GET /pagamentos` é só do caixa (e do administrador), igual a `TELAS.pagamentos`. | A HU11 cita "administrador ou caixa". | — | pendente |


## Interface — função no cabeçalho

| # | O que foi feito | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| I1 | O cabeçalho mostra a **função** de quem está logado, como texto simples, à esquerda do botão de tema. Com mais de uma função, aparecem todas ("Garçom · Caixa"). Os rótulos das funções passaram para `navegacao.js` (`ROTULOS_FUNCAO`/`rotuloFuncoes`), usados também pela tela de funcionários. | Pedido do usuário. | Mostrar o nome em vez de (ou junto com) a função. | substituída por J2 |
| I2 | Até 800px o título deixa de ser centralizado e entra no fluxo do cabeçalho (antes isso era só até 600px), porque entre 600px e 800px ele cobria a função. Quando falta espaço, o título ("Olá, nome!") tem prioridade: não encolhe abaixo da maior palavra e a função é que termina em reticências (até 600px ela também fica limitada a 6rem). | Não sobrepor título e função; o título é o principal. | Esconder a função quando não couber. | substituída por J2 |

## Interface — telas portadas da branch `frontend` (branch `dev-frontend`)

Cada tela passa a ficar igual à da branch `frontend`, adaptada às regras do projeto e sem nada a mais.

| # | O que foi feito | Por quê | Alternativa | Status |
| --- | --- | --- | --- | --- |
| J1 | O CSS antigo virou `assets/css/legado.css` e só as telas **ainda não portadas** o usam; o `global.css` novo é o da branch `frontend` com as cores em variáveis. `layout.js` ainda importa `toast.js` e `barra-modal.js` só por causa delas. Quando todas forem portadas, apagar `legado.css` (e o que só ele usa). | Portar uma tela por vez sem quebrar as outras. | Trocar o CSS de uma vez e conviver com telas quebradas. | pendente |
| J2 | O cabeçalho ficou igual ao do protótipo: só voltar (seta SVG) e título. Saíram a função do funcionário, o botão de tema e o **Sair**, então não havia como deslogar pela interface; o **Sair** voltou só na tela inicial (ver J23). | Decisão do usuário ("igual ao protótipo"). | Manter só o Sair. | pendente |
| J3 | Tema claro removido (`tema.js` apagado): tudo é escuro, como no protótipo. | O protótipo só tem o tema escuro. | — | pendente |
| J4 | Login: sem toast (máscara de CPF e olho da senha voltaram a pedido do usuário, ver J22); o erro da API aparece num `<p class="msg-erro">` vermelho acima do Enviar (o mesmo padrão dos modais do protótipo). O form tem `method="post"` como no protótipo, para a senha nunca ir na URL se o envio acontecer antes do JS carregar. | O protótipo não tem esses extras; algum aviso de erro é necessário. | — | pendente |
| J5 | Início: cards só com ícone e título, na ordem do protótipo (Mesas, Comandas, Funcionários, Cozinha, Pagamentos, Cardápio); o campo `descricao` saiu de `TELAS`. O filtro por função continua: cada um vê só as telas que pode abrir (CA01), ao contrário do protótipo, que mostra todas. | Regra de acesso do sistema. | — | pendente |
| J6 | Funcionários — nome: um campo só ("Nome do Funcionário"), como no protótipo; o texto é dividido no primeiro espaço ("Ana Maria Souza" → nome "Ana", sobrenome "Maria Souza"). Nome de uma palavra só dá erro pedindo o nome completo. | O backend guarda nome e sobrenome separados e exige os dois. | Dois campos (Nome e Sobrenome). | pendente |
| J7 | Funcionários — funções: os dois campos de texto livre do protótipo ("Função" e "Outra função (opcional)") viraram dois selects com as 4 funções do sistema; o segundo tem "Nenhuma". A tela limita a 2 funções (hoje ninguém tem mais que isso) e o card mostra "Garçom / Caixa". | O backend só aceita garçom, caixa, cozinha e administrador. | Caixas de marcar com as 4 funções. | pendente |
| J8 | Funcionários — o botão "Excluir" do protótipo virou **"Inativar"** (com `confirm`, como o Excluir do protótipo) e só aparece para quem está ativo; reativar é pelo rádio Atividade. No cadastro, marcar "Inativo" cria e inativa em seguida (o POST sempre cria ativo). Saíram os extras da tela antiga: confirmação ao marcar Administrador, CPF mascarado no card e toasts (o olho da senha voltou, ver J22). | Decisão do usuário; o sistema nunca apaga funcionário. | Remover o botão. | pendente |
| J9 | Cardápio — categorias: os filtros e os rádios de categoria saem das categorias do banco (ordem de cadastro), não da lista fixa do protótipo. A **gestão de categorias saiu** da tela (não existe no protótipo): criar, renomear ou inativar categoria só pelo banco. As rotas `POST/PUT /cardapio/categorias` continuam. | Igual ao protótipo. | Manter um botão "Categorias". | pendente |
| J10 | Cardápio — tipo do item: sem campo novo; o tipo sai da categoria (quem está na categoria "Adicionais" é `adicional`, o resto é `produto`). Depende do nome da categoria. | No protótipo "Adicional" é só uma categoria. | Rádio "Tipo" no modal. | pendente |
| J11 | Cardápio — a lista **"Adicionais permitidos"** (caixas) ficou no modal de produto, embora o protótipo não tenha. | Decisão do usuário: sem ela, produto novo nunca aceita adicional. | Remover. | pendente |
| J12 | Cardápio — "Excluir" virou **"Inativar"** (como em J8); desativado volta pelo rádio Status. Quem não é administrador vê só os ativos, sem "+ Novo item" e sem abrir o modal (CA02). A validação de preço aceita 0 (regra do backend), não "maior que zero" como no protótipo. | O sistema não apaga itens. | — | pendente |
| J13 | Cozinha — as 3 abas do protótipo cobrem os 4 status: "Não iniciado" = `pendente`, "Em andamento" = `em_preparo`, "Finalizados" = `pronto` + `entregue` (entregues só de hoje, como a fila já fazia). Botões: Iniciar (cinza), Finalizar (laranja, vai para pronto) e **"Entregar"** (cinza, no lugar do "Voltar para andamento", que a regra de só andar para frente proíbe); entregue fica sem botão. A coluna Mesa mostra o número com 3 dígitos ou "Retirada". Cada item vira uma linha "2 Calabresa + Borda de catupiry (sem cebola)". Saíram o selo "Alterado" (E10), a hora de chegada, os toasts e a contagem nos filtros; erro ao mudar status aparece em `alert`. A atualização a cada 3 s continua (ADR 0006). | Decisão do usuário (opção recomendada). | Finalizado = só pronto, ou só entregue. | pendente |
| J14 | Pagamentos — volta o "Adicionar novo pagamento" **na própria tela** (como no protótipo; substitui F1): o select lista as comandas abertas **com consumo** e o total de cada uma (comanda sem consumo não pode ser paga e fica de fora); a **Data** (hoje) e o **Valor** (total da comanda) ficam só para leitura, porque o sistema grava a hora do pagamento e o backend recusa valor diferente do total (409). A lista mostra só os pagamentos de **hoje** (saiu o filtro de data da tela antiga, que o protótipo não tem); o olho abre o modal de detalhes com os itens da comanda. O **relatório de pagamentos** (`features/pagamentos/relatorio.html`, chave `relatorio-pagamentos` em `TELAS`) é calculado na tela a partir dos pagamentos de hoje, sem rota nova. O "Fechar conta" do detalhe da comanda continua existindo até a tela de pedidos ser portada. | O protótipo tem tudo isso; os dados saem das rotas que já existem. | Manter o recebimento só no detalhe da comanda (F1). | pendente |
| J15 | Comandas — sem o campo "Número da comanda" (o número é o `id_comanda` gerado pelo banco e aparece no card ao criar). Tipo com só duas opções, **"Mesa"** e **"Balcão / Retirada"** (o schema só tem `mesa`/`retirada`); a segunda some para o garçom (rota só do caixa). O número da mesa é digitado, como no protótipo, e convertido no `id_mesa` por `GET /mesas` ("A mesa 99 não existe ou está inativa."). Saiu o modal "Editar comanda" do protótipo (nenhum botão o abria e não há rota de edição). Criar fecha o modal e atualiza a lista, como no protótipo (antes abria o detalhe). A atualização a cada 3 s continua. | Decisão do usuário (recomendadas). | Campo de número só leitura; três tipos. | pendente |
| J16 | Relatório de comandas (`features/comandas/relatorio.html`, chave `relatorio-comandas`): **do dia** — abertas agora + encerradas hoje; faturamento = soma dos pagamentos de hoje; ticket médio = faturamento ÷ fechadas hoje (o protótipo usava R$ 75 fictícios por comanda). O botão "Gerar Relatório" **só aparece para o caixa**, porque `GET /pagamentos` é só dele. O CSS dos dois relatórios virou `assets/css/relatorio.css`. | Decisão do usuário (recomendada); só rotas existentes. | Garçom vê o relatório sem faturamento. | pendente |
| J17 | Pedidos (detalhe da comanda) — tabela Pedidos/Status/Valor/ações e os 3 modais do protótipo (pedido → categoria → produtos). Categorias vêm do banco (só as que têm produto); os ícones pizza/esfirra/lata/martini foram copiados do protótipo e escolhidos pelo nome da categoria (categoria sem ícone próprio usa o do cardápio). Acréscimos ao protótipo: **observação** digitada no lugar do "Nenhuma observação", **adicionais permitidos** em caixas abaixo do item e "+" de novo no mesmo produto soma 1 na linha. | Decisão do usuário (recomendadas); o backend e a cozinha já usam os três. | Igual ao protótipo, sem observação e adicionais. | pendente |
| J18 | Pedidos — editar usa o mesmo modal, mas sem "+ Adicionar item" (item novo vai num pedido novo), com −/+ na quantidade, X que **cancela** o item e campo **Motivo** obrigatório (CA05). O ✕ da tabela **cancela** o pedido com motivo pedido num `prompt` (nada é apagado). ✏️ e ✕ só em "Não iniciado"/"Em andamento" de comanda aberta (RN06). Embaixo dos itens fica a última alteração ("Cancelado por Jorge: cliente desistiu"). Status com os nomes da cozinha: amarelo na cozinha, verde pronto/entregue, vermelho cancelado. O **"Fechar conta" saiu** do detalhe (o pagamento é na tela de pagamentos, J14). | Decisão do usuário (recomendadas). | Tirar o histórico da tela. | pendente |
| J19 | Mesas — portada **sem reservas**: saíram o filtro por data e o "+ Nova Reserva" do protótipo, que entram com a HU03 (o módulo `reservas` do backend ainda é stub). O filtro "Reservas" (aberto ao entrar, como no protótipo) mostra as mesas que a view já calcula como reservadas. O clique no card abre o modal da mesa: **garçom e caixa só consultam** (status num select travado e botão "Fechar"); o **administrador edita** número, capacidade e o status **Ativa/Inativa** (HU13; livre/ocupada não se escolhe, vem das comandas). "+ Nova Mesa" pede número e **capacidade** (no lugar do select de status com só "Mesa livre") e só aparece para o administrador, que também ganha o filtro **"Mesas inativas"**. Cards só com o número (3 dígitos); atualização a cada 3 s. | Decisão do usuário (recomendadas). | Implementar a HU03 junto. | pendente |
| J20 | Fim do porte: todas as telas usam o `global.css` novo. Apagados `legado.css`, `toast.css`/`toast.js`, `barra-modal.js`, o Font Awesome (`assets/fa`) e as logos do tema claro; `layout.js` não importa mais nada disso. A abertura (`index.html`) ficou igual à do protótipo (com o "pagamentis" corrigido). `features/README.md` descreve as convenções novas. Os `teste-visual.*` (fora do git, no `.gitignore`) dependiam do CSS antigo e deixaram de funcionar. | Conclusão de J1. | — | pendente |
| J21 | O Apache passou a mandar `Cache-Control: no-cache` nos arquivos do frontend (`docker/apache/000-default.conf`): sem isso o navegador guardava CSS/JS antigos por heurística e misturava com o HTML novo, deixando telas "um em cima do outro" depois do porte. Responsividade revisada em 1920, 1532×740 (janela do usuário), 1280, 1024, 900, 768 e 390 px, seguindo o visual dos protótipos: título do cabeçalho com limite de largura (e menor no celular); modal rola por dentro quando não cabe; login e abertura se ajustam à largura; início não entra sob o cabeçalho; no cardápio o "+ Novo item" saiu da posição absoluta (ficava sobre os filtros entre 768 e 1024 px) e fica antes dos filtros; cards em duas colunas no celular (funcionários, cardápio, comandas, mesas); tabelas de pedidos e relatórios mais compactas no celular. | Pedido do usuário ("deixe utilizável", adaptando com o design dos protótipos). | — | pendente |
| J22 | Login ganhou a mesma máscara de CPF da tela de funcionários (`000.000.000-00`, `inputmode="numeric"`). Todo campo de senha (login e modal de funcionários) tem um botão de olho à direita que alterna mostrar/ocultar; o código é um só, `assets/js/senha.js` (`ativarMostrarSenha(campo)`), com o ícone em SVG desenhado pelo JS (sem Font Awesome) e o CSS em `global.css`. A senha volta a ficar oculta quando o formulário é resetado (ao reabrir o modal). A máscara de CPF ficou duplicada no login e em funcionários. | Pedido do usuário. | Extrair a máscara de CPF para `assets/js/`. | pendente |
| J23 | Tela inicial ganhou o botão **Sair** no canto superior direito do cabeçalho (só o ícone de porta com seta para fora, laranja e redondo como o voltar; o texto "Sair" fica no `title`/`aria-label`). Chama `POST /autenticacao/logout` e vai para o login; erro aparece em `alert`. Só no início: as outras telas continuam com voltar + título (J2). | Pedido do usuário. | Sair em todas as telas (no `layout.js`). | pendente |
| J24 | Seed do cardápio (`database/init/002-seed.sql`) com as categorias do protótipo, na ordem dos filtros: **Pizzas, Esfirras, Bebidas, Alcoólicas, Adicionais**; "Outros" (e a batata frita) saiu. Grafia corrigida para "Alcoólicas" (o protótipo escreve "Alcóolicas"). Itens de exemplo: 3 pizzas, 3 esfirras, 3 bebidas, 2 alcoólicas e 3 adicionais (ids 12–14, permitidos só nas pizzas). Os nomes dos itens não mudam a regra: o tipo continua vindo da categoria "Adicionais" (J10) e os ícones dos pedidos já reconheciam esfirra e alcoólica (J17). Precisa de `docker compose down -v` para valer num banco já criado. | Pedido do usuário ("igual ao protótipo"). | Manter "Outros". | pendente |
