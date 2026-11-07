// Tela: detalhe da comanda (/features/pedidos/?comanda=<número>), aberta a partir de comandas.
// Mostra os dados da comanda (HU04/HU10). A anotação de pedidos (HU05) e a edição/cancelamento
// com motivo (HU07) entram aqui, na seção "Pedidos".

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';

await abrirTela('pedidos'); // quem pode abrir: assets/js/navegacao.js

const tresDigitos = (n) => String(n).padStart(3, '0');
const formatoHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function mostrarErro(mensagem) {
  document.getElementById('comanda-erro-mensagem').textContent = mensagem;
  document.getElementById('comanda-erro').hidden = false;
}

function mostrarComanda(comanda) {
  document.querySelector('#cabecalho h1').textContent = `Comanda ${tresDigitos(comanda.id_comanda)}`;
  document.title = `Comanda ${tresDigitos(comanda.id_comanda)} — TudoNaMesa`;

  document.getElementById('comanda-atendimento').textContent = comanda.tipo === 'mesa'
    ? `Mesa ${tresDigitos(comanda.numero_mesa)}`
    : 'Balcão / retirada';
  document.getElementById('comanda-cliente').textContent = comanda.nome_cliente;
  document.getElementById('comanda-aberta-por').textContent = comanda.aberta_por;
  document.getElementById('comanda-aberta-em').textContent = formatoHora.format(new Date(comanda.aberta_em));
  document.getElementById('comanda-status').textContent = comanda.status === 'aberta' ? 'Aberta' : 'Encerrada';

  const listaPedidos = document.getElementById('lista-pedidos');
  if (comanda.pedidos.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia';
    vazio.textContent = 'Nenhum pedido nesta comanda ainda.';
    listaPedidos.replaceChildren(vazio);
  }

  document.getElementById('detalhe-comanda').hidden = false;
}

const id = new URLSearchParams(location.search).get('comanda');

if (!id || !/^[1-9][0-9]*$/.test(id)) {
  mostrarErro('Comanda não informada.');
} else {
  try {
    mostrarComanda(await api(`/comandas/${id}`));
  } catch (e) {
    mostrarErro(e.status === 404 ? `A comanda ${id} não existe.` : e.message);
  }
}
