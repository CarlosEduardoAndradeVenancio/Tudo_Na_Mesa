// Tela: cozinha — fila de pedidos e mudança de status (HU06, RF06/CA06).
// Os status só andam um passo para frente: pendente -> em_preparo -> pronto -> entregue.
// A fila vem de GET /cozinha/fila (ordem de chegada) e se atualiza a cada 3 s (ADR 0006).
// "Entregues" mostra só os pedidos entregues hoje.

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarPolling } from '/assets/js/polling.js';
import { toast_alerta, toast_erro, toast_sucesso } from '/assets/js/toast.js';

await abrirTela('cozinha'); // quem pode abrir: assets/js/navegacao.js

const lista = document.getElementById('lista-pedidos');
const filtros = document.getElementById('filtros-cozinha');

// Rótulos do RF06 (decisão 9 da especificação §7).
const STATUS = {
  pendente:   { nome: 'Pendente',   plural: 'Pendentes',  classe: 'selo-alerta' },
  em_preparo: { nome: 'Em preparo', plural: 'Em preparo', classe: 'selo-info' },
  pronto:     { nome: 'Pronto',     plural: 'Prontos',    classe: 'selo-sucesso' },
  entregue:   { nome: 'Entregue',   plural: 'Entregues',  classe: 'selo-neutro' },
};

const PROXIMO_PASSO = {
  pendente:   { status: 'em_preparo', rotulo: 'Iniciar preparo' },
  em_preparo: { status: 'pronto',     rotulo: 'Marcar como pronto' },
  pronto:     { status: 'entregue',   rotulo: 'Marcar como entregue' },
  entregue:   null,
};

let pedidos = [];
let filtroAtual = 'pendente';
let carregouUmaVez = false;
const enviando = new Set(); // ids com PUT em andamento (evita clique duplo)

const doisDigitos = (n) => String(n).padStart(2, '0');

function textoAtendimento(pedido) {
  return pedido.tipo === 'mesa' ? `Mesa ${pedido.numero_mesa}` : 'Balcão';
}

function textoHora(iso) {
  const data = new Date(iso);
  return `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

async function mudarStatus(pedido) {
  const passo = PROXIMO_PASSO[pedido.status];
  if (!passo || enviando.has(pedido.id_pedido)) return;

  enviando.add(pedido.id_pedido);
  mostrarPedidos();

  try {
    await api(`/cozinha/pedidos/${pedido.id_pedido}/status`, { metodo: 'PUT', corpo: { status: passo.status } });
    toast_sucesso(`Pedido ${doisDigitos(pedido.numero)} (${textoAtendimento(pedido)}) agora está ${STATUS[passo.status].nome.toLowerCase()}.`);
  } catch (e) {
    // 409: outra tela já mudou o status; a fila recarregada mostra o estado real.
    if (e.status === 409) toast_alerta(e.message);
    else toast_erro(e.message);
  } finally {
    enviando.delete(pedido.id_pedido);
    await carregarFila().catch(() => {});
  }
}

function criarItem(item) {
  const linha = document.createElement('li');
  linha.textContent = `${item.quantidade}× ${item.nome}`;

  if (item.adicionais.length > 0) {
    const adicionais = document.createElement('span');
    adicionais.className = 'item-adicionais';
    adicionais.textContent = `+ ${item.adicionais.join(', ')}`;
    linha.append(adicionais);
  }

  if (item.observacao) {
    const observacao = document.createElement('span');
    observacao.className = 'item-observacao';
    observacao.textContent = `Obs.: ${item.observacao}`;
    linha.append(observacao);
  }

  return linha;
}

function criarLinha(pedido) {
  const linha = document.createElement('tr');
  linha.className = 'pedido';

  const detalhes = document.createElement('td');
  detalhes.className = 'pedido-detalhes';
  detalhes.dataset.label = 'Pedido';

  const nome = document.createElement('h2');
  nome.className = 'pedido-nome';
  nome.textContent = `Pedido ${doisDigitos(pedido.numero)}`;

  if (pedido.alterado) {
    const alterado = document.createElement('span');
    alterado.className = 'selo selo-alerta pedido-alterado';
    alterado.textContent = 'Alterado';
    alterado.title = 'O garçom mudou quantidade ou cancelou item deste pedido';
    nome.append(' ', alterado);
  }

  const cliente = document.createElement('p');
  cliente.className = 'pedido-cliente';
  cliente.textContent = `${pedido.nome_cliente} · Comanda ${pedido.id_comanda}`;

  const hora = document.createElement('time');
  hora.className = 'pedido-hora';
  hora.dateTime = pedido.criado_em;
  hora.textContent = `Chegou às ${textoHora(pedido.criado_em)}`;
  cliente.append(hora);

  detalhes.append(nome, cliente);

  const atendimento = document.createElement('td');
  atendimento.className = 'pedido-atendimento';
  atendimento.dataset.label = 'Atendimento';
  atendimento.textContent = textoAtendimento(pedido);

  const itens = document.createElement('td');
  itens.className = 'pedido-itens';
  itens.dataset.label = 'Itens';

  const listaItens = document.createElement('ul');
  for (const item of pedido.itens) listaItens.append(criarItem(item));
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
    botao.disabled = enviando.has(pedido.id_pedido);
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

function linhaDeAviso(texto) {
  const linha = document.createElement('tr');
  const celula = document.createElement('td');
  celula.colSpan = 5;
  celula.className = 'lista-vazia';

  const mensagem = document.createElement('p');
  mensagem.textContent = texto;
  celula.append(mensagem);

  linha.append(celula);
  return linha;
}

function mostrarPedidos() {
  const filtrados = pedidos.filter((pedido) => pedido.status === filtroAtual);

  if (filtrados.length === 0) {
    lista.replaceChildren(linhaDeAviso('Nenhum pedido neste status.'));
    return;
  }

  lista.replaceChildren(...filtrados.map(criarLinha));
}

function desenharFiltros() {
  const botoes = Object.entries(STATUS).map(([chave, status]) => {
    const quantidade = pedidos.filter((pedido) => pedido.status === chave).length;

    const botao = document.createElement('button');
    botao.type = 'button';
    botao.dataset.filtro = chave;
    botao.textContent = `${status.plural} (${quantidade})`;
    botao.classList.toggle('ativo', chave === filtroAtual);
    botao.setAttribute('aria-pressed', String(chave === filtroAtual));

    botao.addEventListener('click', () => {
      filtroAtual = chave;
      desenharFiltros();
      mostrarPedidos();
    });

    return botao;
  });

  filtros.replaceChildren(...botoes);
}

async function carregarFila() {
  try {
    ({ pedidos } = await api('/cozinha/fila'));
    carregouUmaVez = true;
  } catch (e) {
    if (!carregouUmaVez) {
      lista.replaceChildren(linhaDeAviso(`Não foi possível carregar a fila: ${e.message}`));
      desenharFiltros();
    }
    throw e;
  }
  desenharFiltros();
  mostrarPedidos();
}

// ===== Início =====
desenharFiltros();
lista.replaceChildren(linhaDeAviso('Carregando pedidos…'));
iniciarPolling(carregarFila, 3000);
