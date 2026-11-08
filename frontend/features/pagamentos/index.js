// Tela: pagamentos — lista dos pagamentos de um dia (padrão: hoje) e o total recebido.
// HU08: o recebimento em si é feito no detalhe da comanda ("Fechar conta"); o "Adicionar novo
// pagamento" leva às comandas abertas. O olho abre a comanda paga com seus pedidos.
// A fazer: HU11 (histórico com filtros e comandas encerradas).

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { toast_erro } from '/assets/js/toast.js';

await abrirTela('pagamentos'); // quem pode abrir: assets/js/navegacao.js

const campoData = document.getElementById('data');
const lista = document.getElementById('lista-pagamentos');

const formatoReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const doisDigitos = (n) => String(n).padStart(2, '0');
const tresDigitos = (n) => String(n).padStart(3, '0');

const NOMES_FORMAS = {
  dinheiro: 'Dinheiro',
  pix: 'PIX',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
};

function hoje() {
  const agora = new Date();
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
}

function celula(texto, rotulo, classe = '') {
  const td = document.createElement('td');
  td.textContent = texto;
  if (rotulo) td.dataset.label = rotulo;
  if (classe) td.className = classe;
  return td;
}

function criarLinha(pagamento) {
  const tr = document.createElement('tr');
  tr.className = 'pagamento';

  const pagoEm = new Date(pagamento.pago_em);
  const atendimento = pagamento.tipo === 'mesa'
    ? `Mesa ${tresDigitos(pagamento.numero_mesa)} · ${pagamento.nome_cliente}`
    : `Balcão · ${pagamento.nome_cliente}`;

  const ver = document.createElement('td');
  ver.className = 'ver';
  const link = document.createElement('a');
  link.href = `/features/pedidos/?comanda=${pagamento.id_comanda}`;
  link.title = `Ver a comanda ${tresDigitos(pagamento.id_comanda)}`;
  link.setAttribute('aria-label', link.title);
  const olho = document.createElement('i');
  olho.className = 'fas fa-eye';
  olho.setAttribute('aria-hidden', 'true');
  link.append(olho);
  ver.append(link);

  tr.append(
    celula(`Comanda ${tresDigitos(pagamento.id_comanda)}`, ''),
    celula(atendimento, 'Atendimento'),
    celula(`${doisDigitos(pagoEm.getHours())}:${doisDigitos(pagoEm.getMinutes())}`, 'Hora'),
    celula(NOMES_FORMAS[pagamento.forma_pagamento] ?? pagamento.forma_pagamento, 'Forma'),
    celula(formatoReal.format(pagamento.valor_total), 'Valor', 'valor'),
    celula(pagamento.recebido_por, 'Recebido por'),
    ver,
  );
  return tr;
}

function linhaDeAviso(texto) {
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 7;
  td.className = 'lista-vazia';
  td.textContent = texto;
  tr.append(td);
  return tr;
}

async function carregar() {
  lista.replaceChildren(linhaDeAviso('Carregando pagamentos…'));
  try {
    const dados = await api(`/pagamentos?data=${encodeURIComponent(campoData.value)}`);
    document.getElementById('total-dia').textContent = formatoReal.format(dados.total);
    const quantidade = dados.pagamentos.length;
    document.getElementById('quantidade-dia').textContent =
      quantidade === 1 ? '(1 pagamento)' : `(${quantidade} pagamentos)`;

    lista.replaceChildren(...(quantidade === 0
      ? [linhaDeAviso('Nenhum pagamento neste dia.')]
      : dados.pagamentos.map(criarLinha)));
  } catch (e) {
    lista.replaceChildren(linhaDeAviso(`Não foi possível carregar os pagamentos: ${e.message}`));
    toast_erro(e.message);
  }
}

campoData.value = hoje();
campoData.max = hoje();
campoData.addEventListener('change', () => {
  if (campoData.value) carregar();
});

await carregar();
