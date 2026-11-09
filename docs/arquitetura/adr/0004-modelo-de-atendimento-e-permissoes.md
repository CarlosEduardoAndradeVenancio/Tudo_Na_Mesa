# 0004 — Situação derivada das mesas e funções acumuláveis

**Status:** aceita

**Contexto:** o MR original guardava `status_ocupacao` na mesa e uma única `funcao` no funcionário. Uma mesa pode ter várias comandas (RN04), ser transferida (RF13) e ter reservas em horários diferentes; um status gravado precisaria ser atualizado em todos esses pontos e acabaria divergindo. Já a RN02 diz que um funcionário pode ter mais de uma função.

**Decisão:**
- A mesa **não grava** sua situação: a view `vw_situacao_mesas` calcula *inativa*, *ocupada* (há comanda aberta), *reservada* (há reserva cobrindo o horário atual) ou *livre*, nessa ordem de prioridade.
- As funções ficam na tabela `funcionario_funcoes`, e as permissões de um funcionário são a soma delas. O administrador acessa tudo.

**Alternativas consideradas:** status gravado na mesa e atualizado pelo PHP (exige lembrar de atualizar em abrir, pagar, cancelar e transferir); um login por função (contraria a RN02).

**Consequências:** a situação nunca fica desatualizada e a transferência de comanda não precisa "liberar" a mesa antiga. A consulta da situação é um pouco mais cara, mas é irrelevante no volume de uma pizzaria.

**Atualização (2026-11-09):** o commit `4226a8e` acrescentou a coluna `mesas.ocupada`, e a view passou a ler *ocupada* dela, o que contraria esta decisão. Nenhum código grava a coluna ainda. Manter esta ADR (remover a coluna) ou substituí-la por uma nova está pendente no D5 de [Decisões para revisar](../decisoes-para-revisar.md).
