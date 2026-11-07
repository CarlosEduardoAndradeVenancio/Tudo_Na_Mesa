// Tela: mesas — visual dos protótipos com dados de exemplo.
// A situação da mesa é derivada no backend (vw_situacao_mesas); por isso esta tela
// NÃO edita status. O cadastro real faz parte da HU13 e ainda não está implementado.
// As reservas (HU03) também serão feitas por esta tela, só para o caixa, chamando /reservas.

import { abrirTela } from '/assets/js/layout.js';
import { toast_info } from '/assets/js/toast.js';
import { MESAS_EXEMPLO } from './dados-exemplo.js';

await abrirTela('mesas'); // quem pode abrir: assets/js/navegacao.js

const lista = document.getElementById('lista-mesas');
const filtros = document.getElementById('filtros-mesas');

let filtroAtual = 'reservada';

function criarCartao(mesa) {
  const cartao = document.createElement('article');
  cartao.className = 'card card-mesa';

  const numero = document.createElement('h2');
  numero.textContent = String(mesa.numero).padStart(3, '0');

  cartao.append(numero);

  if (mesa.situacao === 'reservada') {
    const cliente = document.createElement('p');
    cliente.textContent = mesa.cliente || 'Sem nome';
    cartao.append(cliente);
  }

  return cartao;
}

function mostrarMesas(situacao) {
  lista.replaceChildren();

  const filtradas = MESAS_EXEMPLO.filter((mesa) => mesa.situacao === situacao);

  if (filtradas.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia';
    vazio.textContent = 'Nenhuma mesa nesta situação.';
    lista.append(vazio);
    return;
  }

  for (const mesa of filtradas) lista.append(criarCartao(mesa));
}

for (const botao of filtros.querySelectorAll('button')) {
  botao.addEventListener('click', () => {
    filtroAtual = botao.dataset.filtro;
    for (const outro of filtros.querySelectorAll('button')) {
      outro.classList.toggle('ativo', outro === botao);
    }
    mostrarMesas(filtroAtual);
  });
}

document.getElementById('btn-nova-mesa').addEventListener('click', () => {
  toast_info('O cadastro de mesas faz parte da HU13 e ainda não está implementado.');
});

mostrarMesas(filtroAtual);
