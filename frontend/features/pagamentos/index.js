// Tela de pagamentos (HU08): lista dos pagamentos de hoje, "Adicionar novo pagamento" (fecha a conta
// de uma comanda aberta) e detalhes de cada pagamento com os pedidos da comanda.
// Pagar grava o pagamento e encerra a comanda na mesma transação (POST /comandas/{id}/pagamento).
// A data é a do momento do pagamento (o sistema grava) e o valor é o total da comanda: os dois
// campos ficam só para leitura. O backend recusa (409) se o total mudou desde que a tela o leu.
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { formatarData, formatarValor, nomeComanda, NOMES_FORMAS, textoAtendimento } from '/features/pagamentos/comum.js';

await abrirTela('pagamentos');

const listaPagamentos = document.getElementById('lista-pagamentos');
const modeloLinhaPagamento = document.getElementById('modelo-linha-pagamento');
const modalPagamento = document.getElementById('modal-pagamento');
const formPagamento = document.getElementById('form-pagamento');
const detalhesPagamento = document.getElementById('detalhes-pagamento');
const botaoSalvarPagamento = document.getElementById('btn-salvar-pagamento');
const tituloModalPagamento = document.getElementById('modal-titulo');
const selectComanda = document.getElementById('comanda-pagamento');
const inputData = document.getElementById('data-pagamento');
const inputValor = document.getElementById('valor-pagamento');
const mensagem = document.getElementById('mensagem-pagamento');

let pagamentos = [];
let comandasDisponiveis = []; // comandas abertas com consumo: { id_comanda, ..., total }

function hoje() {
  const agora = new Date();
  const dois = (n) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

// ---------- Lista ----------

function renderizarPagamentos() {
  listaPagamentos.replaceChildren();

  if (pagamentos.length === 0) {
    const linhaVazia = document.createElement('tr');
    const celulaVazia = document.createElement('td');
    celulaVazia.className = 'pagamentos-vazios';
    celulaVazia.colSpan = 5;
    celulaVazia.textContent = 'Nenhum pagamento cadastrado.';
    linhaVazia.append(celulaVazia);
    listaPagamentos.append(linhaVazia);
    return;
  }

  for (const pagamento of pagamentos) {
    const linha = modeloLinhaPagamento.content.firstElementChild.cloneNode(true);
    linha.querySelector('.pagamento-id').textContent = nomeComanda(pagamento.numero);
    linha.querySelector('.pagamento-data').textContent = formatarData(pagamento.pago_em);
    linha.querySelector('.pagamento-valor').textContent = formatarValor(pagamento.valor_total);
    linha.querySelector('.pagamento-forma').textContent = NOMES_FORMAS[pagamento.forma_pagamento];

    const botaoVisualizar = linha.querySelector('.pagamento-visualizar');
    botaoVisualizar.setAttribute('aria-label', `Ver detalhes do pagamento ${pagamento.id_pagamento}`);
    botaoVisualizar.addEventListener('click', () => abrirDetalhesPagamento(pagamento));

    listaPagamentos.append(linha);
  }
}

async function carregarPagamentos() {
  ({ pagamentos } = await api('/pagamentos'));
  renderizarPagamentos();
}

// ---------- Modal: adicionar pagamento ----------

/**
 * Comandas abertas que já podem ser pagas, com o total de cada uma: precisa ter consumo e todos os
 * pedidos entregues (cancelados não contam). O backend confere de novo ao receber (409).
 */
async function carregarComandasDisponiveis() {
  const { comandas } = await api('/comandas');
  const detalhes = await Promise.all(comandas.map((c) => api(`/comandas/${c.id_comanda}/pedidos`)));
  comandasDisponiveis = comandas
    .map((comanda, i) => ({
      ...comanda,
      total: detalhes[i].total,
      entregue: detalhes[i].pedidos.every((p) => p.status === 'entregue' || p.status === 'cancelado'),
    }))
    .filter((comanda) => comanda.total > 0 && comanda.entregue);
}

function popularSelectComandas() {
  const primeira = document.createElement('option');
  primeira.value = '';
  primeira.textContent = comandasDisponiveis.length > 0
    ? 'Selecione uma comanda'
    : 'Nenhuma comanda com todos os pedidos entregues';
  selectComanda.replaceChildren(primeira);

  for (const comanda of comandasDisponiveis) {
    const option = document.createElement('option');
    option.value = String(comanda.id_comanda);
    option.textContent = `${nomeComanda(comanda.numero)} - ${textoAtendimento(comanda)} - `
      + `${comanda.nome_cliente} (${formatarValor(comanda.total)})`;
    selectComanda.append(option);
  }
}

// Atualiza o valor automaticamente quando uma comanda é selecionada
selectComanda.addEventListener('change', () => {
  const comanda = comandasDisponiveis.find((c) => String(c.id_comanda) === selectComanda.value);
  inputValor.value = comanda ? comanda.total.toFixed(2) : '';
});

async function abrirModalPagamento() {
  tituloModalPagamento.textContent = 'Adicionar pagamento';
  detalhesPagamento.hidden = true;
  formPagamento.hidden = false;
  botaoSalvarPagamento.hidden = false;
  formPagamento.reset();
  inputData.value = hoje();
  mensagem.textContent = '';
  modalPagamento.classList.add('aberto');
  modalPagamento.setAttribute('aria-hidden', 'false');

  try {
    await carregarComandasDisponiveis();
  } catch (e) {
    mensagem.textContent = e.message;
  }
  popularSelectComandas();
  selectComanda.focus();
}

formPagamento.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!formPagamento.reportValidity()) return;

  const comanda = comandasDisponiveis.find((c) => String(c.id_comanda) === selectComanda.value);
  if (!comanda) return;

  botaoSalvarPagamento.disabled = true;
  try {
    await api(`/comandas/${comanda.id_comanda}/pagamento`, {
      metodo: 'POST',
      corpo: { forma_pagamento: new FormData(formPagamento).get('forma'), valor_total: comanda.total },
    });
  } catch (e) {
    mensagem.textContent = e.message;
    return;
  } finally {
    botaoSalvarPagamento.disabled = false;
  }

  fecharModalPagamento();
  await carregarPagamentos();
});

// ---------- Modal: detalhes ----------

/** "2x Calabresa + Borda de catupiry — R$ 112,00" (itens cancelados não entram). */
function textoItem(item) {
  const adicionais = item.adicionais.length > 0 ? ` + ${item.adicionais.map((a) => a.nome).join(', ')}` : '';
  return `${item.quantidade}x ${item.nome}${adicionais} — ${formatarValor(item.total)}`;
}

async function abrirDetalhesPagamento(pagamento) {
  tituloModalPagamento.textContent = `Pagamento ${pagamento.id_pagamento}`;
  formPagamento.hidden = true;
  botaoSalvarPagamento.hidden = true;
  detalhesPagamento.hidden = false;
  detalhesPagamento.replaceChildren();

  const dadosDetalhes = [
    ['Comanda', nomeComanda(pagamento.numero)],
    ['Data', formatarData(pagamento.pago_em)],
    ['Valor', formatarValor(pagamento.valor_total)],
    ['Forma de pagamento', NOMES_FORMAS[pagamento.forma_pagamento]],
    ['Aberta por', pagamento.aberta_por],
    ['Pagamento recebido por', pagamento.recebido_por],
  ];

  for (const [rotulo, valor] of dadosDetalhes) {
    const paragrafo = document.createElement('p');
    const destaque = document.createElement('strong');
    destaque.textContent = `${rotulo}: `;
    paragrafo.append(destaque, document.createTextNode(valor));
    detalhesPagamento.append(paragrafo);
  }

  const tituloPedidos = document.createElement('h3');
  tituloPedidos.textContent = 'Histórico de Pedidos da Comanda';
  tituloPedidos.className = 'titulo-pedidos-comanda';

  const listaPedidos = document.createElement('ul');
  listaPedidos.className = 'lista-pedidos-comanda';
  detalhesPagamento.append(tituloPedidos, listaPedidos);

  modalPagamento.classList.add('aberto');
  modalPagamento.setAttribute('aria-hidden', 'false');
  document.getElementById('btn-fechar-pagamento').focus();

  let itens = [];
  try {
    const { pedidos } = await api(`/comandas/${pagamento.id_comanda}/pedidos`);
    itens = pedidos
      .filter((pedido) => pedido.status !== 'cancelado') // os itens de pedido cancelado continuam com cancelado = false
      .flatMap((pedido) => pedido.itens)
      .filter((item) => !item.cancelado);
  } catch (e) {
    const erro = document.createElement('li');
    erro.textContent = e.message;
    listaPedidos.append(erro);
    return;
  }

  if (itens.length === 0) {
    const itemLista = document.createElement('li');
    itemLista.textContent = 'Nenhum pedido registrado nesta comanda.';
    listaPedidos.append(itemLista);
    return;
  }

  for (const item of itens) {
    const itemLista = document.createElement('li');
    itemLista.textContent = textoItem(item);
    listaPedidos.append(itemLista);
  }
}

// ---------- Fechar ----------

function fecharModalPagamento() {
  modalPagamento.classList.remove('aberto');
  modalPagamento.setAttribute('aria-hidden', 'true');
}

document.getElementById('btn-adicionar-pagamento').addEventListener('click', abrirModalPagamento);
document.getElementById('btn-relatorio').addEventListener('click', () => {
  location.href = '/features/pagamentos/relatorio.html';
});
document.getElementById('btn-fechar-pagamento').addEventListener('click', fecharModalPagamento);

modalPagamento.addEventListener('click', (evento) => {
  if (evento.target === modalPagamento) fecharModalPagamento();
});

document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && modalPagamento.classList.contains('aberto')) {
    fecharModalPagamento();
  }
});

await carregarPagamentos();
