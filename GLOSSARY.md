# TudoNaMesa

Linguagem do sistema interno de gestão da pizzaria Pizzaland. Estas definições alinham as conversas, a interface e o banco de dados.

## Atendimento

**Comanda**:
Registro que reúne o consumo de uma pessoa ou atendimento até o encerramento. Pode ser de mesa, balcão ou retirada.
_Evitar_: Conta, ficha, mesa

**Pedido**:
Solicitação de preparo enviada para a cozinha dentro de uma comanda. Um pedido pode conter um ou mais itens de pedido.
_Evitar_: Comanda, venda

**Item de pedido**:
Uma quantidade de um item do cardápio dentro de um pedido, com preço e descrição preservados no momento da inclusão.
_Evitar_: Pedido, produto vendido

**Adicional**:
Item do cardápio que complementa um item de pedido, como borda recheada.
_Evitar_: Observação, produto principal

**Cliente responsável**:
Pessoa identificada na abertura de uma comanda ou no registro de uma reserva. Não constitui um cadastro permanente de clientes no MVP.
_Evitar_: Usuário

## Salão e reservas

**Mesa**:
Mesa física e ativa do salão, identificada por número e capacidade.
_Evitar_: Comanda

**Situação da mesa**:
Indicação atual de que uma mesa está livre, ocupada, reservada ou inativa, calculada a partir das comandas abertas e reservas vigentes.
_Evitar_: Status da mesa

**Reserva**:
Agendamento confirmado de uma mesa para um intervalo de horário e uma quantidade de pessoas.
_Evitar_: Ocupação

## Pessoas e acesso

**Funcionário**:
Pessoa cadastrada que pode acessar o sistema enquanto estiver ativa.
_Evitar_: Usuário, colaborador

**Função**:
Papel operacional de um funcionário — Administrador, Garçom, Caixa ou Cozinha — que concede permissões. Um funcionário pode acumular funções.
_Evitar_: Login, cargo único

## Cardápio e pagamento

**Item do cardápio**:
Produto ou adicional oferecido pela pizzaria, com preço atual e disponibilidade próprios.
_Evitar_: Item de pedido

**Pagamento**:
Registro do recebimento que encerra uma comanda, incluindo valor, forma e funcionário responsável.
_Evitar_: Pedido, comanda
