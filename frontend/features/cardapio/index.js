// Tela de Cardápio — leitura dos itens ativos, no visual dos protótipos.
// O cadastro/edição/inativação de itens e categorias é a HU02 e ainda não está implementado.

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { toast_info } from '/assets/js/toast.js';

await abrirTela('cardapio'); // qualquer funcionário logado pode consultar o cardápio

const { itens } = await api('/cardapio');

const lista = document.getElementById('lista-itens');
const filtros = document.getElementById('filtros-cardapio');
const formatoReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

const categorias = [...new Set(itens.map((item) => item.categoria))];
let categoriaAtual = categorias[0] ?? null;

function criarCartao(item) {
  const cartao = document.createElement('article');
  cartao.className = 'card card-item';

  const titulo = document.createElement('h2');
  titulo.textContent = item.nome;

  const descricao = document.createElement('p');
  descricao.className = 'descricao';
  descricao.textContent = item.descricao;

  const preco = document.createElement('p');
  preco.className = 'preco';
  preco.textContent = formatoReal.format(item.preco);

  cartao.append(titulo, descricao, preco);

  if (item.tipo === 'adicional') {
    const selo = document.createElement('span');
    selo.className = 'selo selo-neutro';
    selo.textContent = 'Adicional';
    cartao.append(selo);
  }

  return cartao;
}

function mostrarItens(categoria) {
  lista.replaceChildren();

  const filtrados = itens.filter((item) => item.categoria === categoria);

  if (filtrados.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia';
    vazio.textContent = 'Nenhum item nesta categoria.';
    lista.append(vazio);
    return;
  }

  for (const item of filtrados) lista.append(criarCartao(item));
}

function mostrarFiltros() {
  filtros.replaceChildren();

  for (const categoria of categorias) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = categoria;
    botao.classList.toggle('ativo', categoria === categoriaAtual);
    botao.addEventListener('click', () => {
      categoriaAtual = categoria;
      for (const outro of filtros.querySelectorAll('button')) {
        outro.classList.toggle('ativo', outro === botao);
      }
      mostrarItens(categoriaAtual);
    });
    filtros.append(botao);
  }
}

if (categorias.length === 0) {
  const vazio = document.createElement('p');
  vazio.className = 'lista-vazia';
  vazio.textContent = 'Nenhum item cadastrado no cardápio.';
  lista.append(vazio);
} else {
  mostrarFiltros();
  mostrarItens(categoriaAtual);
}

document.getElementById('btn-novo-item').addEventListener('click', () => {
  toast_info('O cadastro de itens do cardápio faz parte da HU02 e ainda não está implementado.');
});
