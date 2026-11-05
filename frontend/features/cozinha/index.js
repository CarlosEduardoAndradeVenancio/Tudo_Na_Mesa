// Tela: cozinha — fila de pedidos e mudança de status (HU06), com dados de exemplo.
// Os status seguem o RF06: pendente -> em_preparo -> pronto -> entregue (só para frente).
// A fila real, o polling e a gravação dos status ainda não existem no backend.

import { abrirTela } from '/assets/js/layout.js';
import { toast_sucesso } from '/assets/js/toast.js';
import { FILA_EXEMPLO } from './dados-exemplo.js';

await abrirTela('cozinha'); // quem pode abrir: assets/js/navegacao.js

const lista = document.getElementById('lista-pedidos');
const filtros = document.getElementById('filtros-cozinha');

// Rótulos e transições do RF06. Entregue é o fim da fila.
const STATUS = {
  pendente:   { nome: 'Pendente',   plural: 'Pendentes',   classe: 'selo-alerta' },
  em_preparo: { nome: 'Em preparo', plural: 'Em preparo',  classe: 'selo-info' },
  pronto:     { nome: 'Pronto',     plural: 'Prontos',     classe: 'selo-sucesso' },
  entregue:   { nome: 'Entregue',   plural: 'Entregues',   classe: 'selo-neutro' },
};

const PROXIMO_PASSO = {
  pendente:   { status: 'em_preparo', rotulo: 'Iniciar preparo' },
  em_preparo: { status: 'pronto',     rotulo: 'Marcar como pronto' },
  pronto:     { status: 'entregue',   rotulo: 'Marcar como entregue' },
  entregue:   null,
};

const pedidos = FILA_EXEMPLO.map((pedido) => ({ ...pedido, itens: [...pedido.itens] }));
let filtroAtual = 'pendente';

function textoAtendimento(pedido) {
  return pedido.tipo === 'mesa' ? `Mesa ${pedido.mesa}` : 'Balcão';
}

function mudarStatus(pedido) {
  const passo = PROXIMO_PASSO[pedido.status];
  if (!passo) return;

  pedido.status = passo.status;
  toast_sucesso(`Pedido ${pedido.numero} agora está ${STATUS[passo.status].nome.toLowerCase()} (dados de exemplo).`);
  desenharFiltros();
  mostrarPedidos();
}

function criarLinha(pedido) {
  const linha = document.createElement('tr');
  linha.className = 'pedido';

  const detalhes = document.createElement('td');
  detalhes.className = 'pedido-detalhes';
  detalhes.dataset.label = 'Pedido';

  const nome = document.createElement('h2');
  nome.className = 'pedido-nome';
  nome.textContent = `Pedido ${pedido.numero}`;

  const cliente = document.createElement('p');
  cliente.className = 'pedido-cliente';
  cliente.textContent = pedido.cliente;

  detalhes.append(nome, cliente);

  const atendimento = document.createElement('td');
  atendimento.className = 'pedido-atendimento';
  atendimento.dataset.label = 'Atendimento';
  atendimento.textContent = textoAtendimento(pedido);

  const itens = document.createElement('td');
  itens.className = 'pedido-itens';
  itens.dataset.label = 'Itens';

  const listaItens = document.createElement('ul');
  for (const item of pedido.itens) {
    const linhaItem = document.createElement('li');
    linhaItem.textContent = item;
    listaItens.append(linhaItem);
  }
  itens.append(listaItens);

  const status = document.createElement('td');
  status.className = 'pedido-status';
  status.dataset.label = 'Status';

  const selo = document.createElement('span');
  selo.className = `selo ${STATUS[pedido.status].classe}`;
  selo.textContent = STATUS[pedido.status].nome;
  status.append(selo);

  const acao = document.createElement('td');
  acao.className = 'pedido-acao';
  acao.dataset.label = 'Ação';

  const passo = PROXIMO_PASSO[pedido.status];
  if (passo) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'btn';
    botao.textContent = passo.rotulo;
    botao.addEventListener('click', () => mudarStatus(pedido));
    acao.append(botao);
  } else {
    const fim = document.createElement('span');
    fim.className = 'pedido-fim';
    fim.textContent = '—';
    acao.append(fim);
  }

  linha.append(detalhes, atendimento, itens, status, acao);
  return linha;
}

function mostrarPedidos() {
  lista.replaceChildren();

  const filtrados = pedidos.filter((pedido) => pedido.status === filtroAtual);

  if (filtrados.length === 0) {
    const linha = document.createElement('tr');
    const celula = document.createElement('td');
    celula.colSpan = 5;
    celula.className = 'lista-vazia';

    const mensagem = document.createElement('p');
    mensagem.textContent = 'Nenhum pedido neste status.';
    celula.append(mensagem);

    linha.append(celula);
    lista.append(linha);
    return;
  }

  for (const pedido of filtrados) lista.append(criarLinha(pedido));
}

function desenharFiltros() {
  filtros.replaceChildren();

  for (const [chave, status] of Object.entries(STATUS)) {
    const quantidade = pedidos.filter((pedido) => pedido.status === chave).length;

    const botao = document.createElement('button');
    botao.type = 'button';
    botao.dataset.filtro = chave;
    botao.textContent = `${status.plural} (${quantidade})`;
    botao.classList.toggle('ativo', chave === filtroAtual);

    botao.addEventListener('click', () => {
      filtroAtual = chave;
      desenharFiltros();
      mostrarPedidos();
    });

    filtros.append(botao);
  }
}

// ===== Início =====
desenharFiltros();
mostrarPedidos();
