# Glossário — TudoNaMesa

Linguagem do sistema interno de gestão da pizzaria Pizzaland. Estas definições alinham as conversas, a interface, o código e o banco de dados: use o termo da esquerda e evite os da linha _Evitar_.

## Atendimento

**Comanda**:
Registro do consumo de uma pessoa, aberto com o nome do cliente antes de qualquer pedido e encerrado quando é paga. Só é **cancelada** (com motivo) quando não tem pedido válido: aberta por engano ou cliente que saiu sem consumir. Enquanto aberta, pode ser **editada** (número, cliente e mesa); trocar a mesa é a **transferência**. Pode ser de mesa ou de balcão (no banco, `tipo = 'retirada'`).
_Evitar_: Conta, ficha, mesa

**Comanda de balcão**:
Comanda de pedido online ou de retirada, sem mesa, que não ocupa o salão (RF08).
_Evitar_: Mesa online, delivery

**Pedido**:
Conjunto de itens solicitados de uma vez em uma comanda e enviado à cozinha, que acompanha seu andamento pelo status.
_Evitar_: Comanda, venda, ordem

**Status do pedido**:
Etapa do pedido: pendente, em preparo, pronto, entregue ou cancelado.
_Evitar_: Situação do pedido

**Item de pedido**:
Uma quantidade de um item do cardápio dentro de um pedido, com o preço copiado no momento da inclusão (RN03). O nome é sempre o atual do cardápio.
_Evitar_: Produto vendido

**Sabor**:
Produto escolhido como parte de um item de pedido em ½ (2 sabores). Só vale para categorias que aceitam fração (só as pizzas, RN09; a esfirra é sempre inteira); o preço do item é a soma de preço ÷ nº de sabores de cada sabor.
_Evitar_: Metade, pedaço

**Adicional**:
Item do cardápio que acompanha um produto dentro do item de pedido, como borda recheada ou bacon extra. Só pode ser escolhido se estiver permitido para aquele produto.
_Evitar_: Complemento, extra, observação

**Observação**:
Texto livre sobre o preparo ("sem cebola"). Não altera o preço.
_Evitar_: Adicional

**Cliente responsável**:
Pessoa identificada pelo nome na abertura de uma comanda ou no registro de uma reserva. Não há cadastro permanente de clientes no MVP.
_Evitar_: Usuário

## Salão e reservas

**Mesa**:
Mesa física do salão, identificada por número e capacidade. Pode ser inativada (manutenção).
_Evitar_: Comanda

**Situação da mesa**:
Livre, ocupada, reservada ou inativa. É **calculada** pela view `vw_situacao_mesas` a partir das comandas abertas e das reservas vigentes, nunca gravada.
_Evitar_: Status de ocupação

**Reserva**:
Compromisso de uma ou mais mesas para um cliente, com início, término previsto e quantidade de pessoas. Na desistência, a reserva é excluída (não tem status).
_Evitar_: Agendamento, ocupação

**Transferência**:
Mudança de uma comanda aberta para outra mesa ativa (RF13).
_Evitar_: Troca de mesa

## Pessoas e acesso

**Funcionário**:
Pessoa cadastrada que opera o sistema enquanto estiver ativa. Entra com CPF e senha.
_Evitar_: Usuário, colaborador

**Função**:
Papel que define o que o funcionário pode fazer: Garçom, Caixa, Cozinha ou Administrador. Um funcionário pode acumular funções; as permissões são a soma delas.
_Evitar_: Perfil, cargo, login


## Cardápio e pagamento

**Item do cardápio**:
Produto ou adicional oferecido pela pizzaria, com categoria, descrição, preço atual e disponibilidade.
_Evitar_: Item de pedido, prato

**Categoria**:
Agrupamento de itens do cardápio, mantido pelo administrador (Pizzas, Esfirras, Bebidas, Alcoólicas, Adicionais).
_Evitar_: Tipo

**Pagamento**:
Registro do recebimento integral que encerra uma comanda: valor, forma (dinheiro, PIX ou cartão) e caixa responsável.
_Evitar_: Pedido, venda

## Relações

- Uma **comanda** reúne muitos **pedidos** e é quitada por um único **pagamento**.
- Um **pedido** tem um ou mais **itens de pedido**; cada item pode levar **adicionais**.
- Uma **categoria** agrupa muitos **itens do cardápio**.
- Uma **reserva** pode abranger várias **mesas**, e uma mesa tem várias reservas ao longo do tempo.
- Uma **mesa** pode ter várias **comandas** abertas ao mesmo tempo (uma por pessoa — RN04).
- Um **funcionário** pode ter várias **funções**.
