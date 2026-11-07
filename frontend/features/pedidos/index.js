// Tela: detalhe da comanda (/features/pedidos/?comanda=<número>), aberta a partir de comandas.
// HU05: lista os pedidos (status, itens, adicionais, observação, valores) e anota pedidos novos.
// Os preços são copiados no servidor na hora de gravar (RN03); aqui o total é só estimativa.
// A fazer: HU07 (editar/cancelar com motivo, RN06).

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarPolling } from '/assets/js/polling.js';
import { toast_erro, toast_sucesso } from '/assets/js/toast.js';

await abrirTela('pedidos'); // quem pode abrir: assets/js/navegacao.js

const tresDigitos = (n) => String(n).padStart(3, '0');
const doisDigitos = (n) => String(n).padStart(2, '0');
const formatoHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const formatoReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// Nomes do RF06.
const STATUS_PEDIDO = {
  pendente:   { texto: 'Pendente',   classe: 'selo-neutro' },
  em_preparo: { texto: 'Em preparo', classe: 'selo-alerta' },
  pronto:     { texto: 'Pronto',     classe: 'selo-info' },
  entregue:   { texto: 'Entregue',   classe: 'selo-sucesso' },
  cancelado:  { texto: 'Cancelado',  classe: 'selo-perigo' },
};

const idComanda = new URLSearchParams(location.search).get('comanda');

// --- Erro e cabeçalho da comanda -----------------------------------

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

  document.getElementById('btn-novo-pedido').hidden = comanda.status !== 'aberta';
  document.getElementById('detalhe-comanda').hidden = false;
}

// --- Lista de pedidos ----------------------------------------------

function textoLinha(linha) {
  return `${linha.quantidade}× ${linha.nome}`;
}

function criarLinhaPedido(linha) {
  const li = document.createElement('li');
  if (linha.cancelado) li.className = 'cancelado';

  const principal = document.createElement('span');
  principal.textContent = textoLinha(linha);
  li.append(principal);

  if (linha.adicionais.length > 0) {
    const adicionais = document.createElement('span');
    adicionais.className = 'linha-detalhe';
    adicionais.textContent = `+ ${linha.adicionais.map((a) => a.nome).join(', ')}`;
    li.append(adicionais);
  }
  if (linha.observacao) {
    const obs = document.createElement('span');
    obs.className = 'linha-detalhe linha-observacao';
    obs.textContent = `Obs.: ${linha.observacao}`;
    li.append(obs);
  }
  return li;
}

function criarCartaoPedido(pedido) {
  const cartao = document.createElement('article');
  cartao.className = 'card card-pedido';

  const topo = document.createElement('div');
  topo.className = 'pedido-topo';

  const titulo = document.createElement('h3');
  titulo.textContent = `Pedido ${doisDigitos(pedido.numero)}`;

  const status = STATUS_PEDIDO[pedido.status] ?? { texto: pedido.status, classe: 'selo-neutro' };
  const selo = document.createElement('span');
  selo.className = `selo ${status.classe}`;
  selo.textContent = status.texto;

  const valor = document.createElement('span');
  valor.className = 'pedido-valor';
  valor.textContent = formatoReal.format(pedido.total);

  topo.append(titulo, selo, valor);

  const itens = document.createElement('ul');
  itens.className = 'pedido-itens';
  itens.append(...pedido.itens.map(criarLinhaPedido));

  const rodape = document.createElement('p');
  rodape.className = 'pedido-rodape';
  rodape.textContent = `Anotado por ${pedido.anotado_por} · ${formatoHora.format(new Date(pedido.criado_em))}`;

  cartao.append(topo, itens, rodape);
  return cartao;
}

async function carregarPedidos() {
  const dados = await api(`/comandas/${idComanda}/pedidos`);
  const lista = document.getElementById('lista-pedidos');

  if (dados.pedidos.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia';
    vazio.textContent = 'Nenhum pedido nesta comanda ainda.';
    lista.replaceChildren(vazio);
  } else {
    lista.replaceChildren(...dados.pedidos.map(criarCartaoPedido));
  }

  document.getElementById('total-comanda').textContent = formatoReal.format(dados.total);
  document.getElementById('btn-novo-pedido').hidden = dados.status_comanda !== 'aberta';
}

// --- Novo pedido: rascunho -----------------------------------------

const dialog         = document.getElementById('dialog-pedido');
const etapaRascunho  = document.getElementById('etapa-rascunho');
const etapaCatalogo  = document.getElementById('etapa-catalogo');
const listaRascunho  = document.getElementById('rascunho');
const totalRascunho  = document.getElementById('total-rascunho');
const erroPedido     = document.getElementById('erro-pedido');
const botaoEnviar    = document.getElementById('btn-enviar-pedido');

let cardapio = [];          // itens ativos do GET /cardapio
let porId = new Map();      // id_item -> item do cardápio
let rascunho = [];          // [{ chave, item, quantidade, adicionais: Set<id>, observacao }]
let proximaChave = 1;
let categoriaCatalogo = null;

function precoLinha(linha) {
  const somaAdicionais = [...linha.adicionais].reduce((soma, id) => soma + (porId.get(id)?.preco ?? 0), 0);
  return linha.quantidade * (linha.item.preco + somaAdicionais);
}

function criarBotao(texto, classe, rotulo, aoClicar) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = classe;
  botao.textContent = texto;
  botao.setAttribute('aria-label', rotulo);
  botao.title = rotulo;
  botao.addEventListener('click', aoClicar);
  return botao;
}

function criarLinhaRascunho(linha) {
  const li = document.createElement('li');
  li.className = 'linha-rascunho';

  const topo = document.createElement('div');
  topo.className = 'linha-rascunho-topo';

  const nome = document.createElement('span');
  nome.className = 'linha-rascunho-nome';
  nome.textContent = linha.item.nome;

  const quantidade = document.createElement('div');
  quantidade.className = 'quantidade';
  const valorQtd = document.createElement('span');
  valorQtd.textContent = String(linha.quantidade);
  quantidade.append(
    criarBotao('−', 'btn btn-secundario btn-redondo btn-qtd', `Diminuir ${linha.item.nome}`, () => {
      if (linha.quantidade > 1) { linha.quantidade--; mostrarRascunho(); }
    }),
    valorQtd,
    criarBotao('+', 'btn btn-secundario btn-redondo btn-qtd', `Aumentar ${linha.item.nome}`, () => {
      if (linha.quantidade < 99) { linha.quantidade++; mostrarRascunho(); }
    }),
  );

  const subtotal = document.createElement('span');
  subtotal.className = 'linha-rascunho-valor';
  subtotal.textContent = formatoReal.format(precoLinha(linha));

  const remover = criarBotao('×', 'btn btn-secundario btn-redondo btn-perigo btn-qtd', `Remover ${linha.item.nome}`, () => {
    rascunho = rascunho.filter((l) => l !== linha);
    mostrarRascunho();
  });

  topo.append(nome, quantidade, subtotal, remover);
  li.append(topo);

  // Adicionais permitidos para este produto (ex.: bordas na pizza).
  const permitidos = linha.item.adicionais.map((id) => porId.get(id)).filter(Boolean);
  if (permitidos.length > 0) {
    const grupo = document.createElement('div');
    grupo.className = 'linha-adicionais';
    for (const adicional of permitidos) {
      const rotulo = document.createElement('label');
      const caixa = document.createElement('input');
      caixa.type = 'checkbox';
      caixa.checked = linha.adicionais.has(adicional.id_item);
      caixa.addEventListener('change', () => {
        if (caixa.checked) linha.adicionais.add(adicional.id_item);
        else linha.adicionais.delete(adicional.id_item);
        subtotal.textContent = formatoReal.format(precoLinha(linha));
        atualizarTotalRascunho();
      });
      rotulo.append(caixa, ` ${adicional.nome} (+${formatoReal.format(adicional.preco)})`);
      grupo.append(rotulo);
    }
    li.append(grupo);
  }

  const obs = document.createElement('input');
  obs.className = 'linha-observacao-campo';
  obs.maxLength = 255;
  obs.placeholder = 'Observação (ex.: sem cebola)';
  obs.value = linha.observacao;
  obs.setAttribute('aria-label', `Observação de ${linha.item.nome}`);
  obs.addEventListener('input', () => { linha.observacao = obs.value; });
  li.append(obs);

  return li;
}

function atualizarTotalRascunho() {
  totalRascunho.textContent = formatoReal.format(rascunho.reduce((soma, l) => soma + precoLinha(l), 0));
}

function mostrarRascunho() {
  if (rascunho.length === 0) {
    const vazio = document.createElement('li');
    vazio.className = 'lista-vazia';
    vazio.textContent = 'Nenhum item ainda. Use "+ Adicionar item".';
    listaRascunho.replaceChildren(vazio);
  } else {
    listaRascunho.replaceChildren(...rascunho.map(criarLinhaRascunho));
  }
  atualizarTotalRascunho();
  botaoEnviar.disabled = rascunho.length === 0;
}

function mostrarEtapa(etapa) {
  etapaRascunho.hidden = etapa !== 'rascunho';
  etapaCatalogo.hidden = etapa !== 'catalogo';
}

async function abrirNovoPedido() {
  try {
    ({ itens: cardapio } = await api('/cardapio'));
  } catch (e) {
    toast_erro(e.message);
    return;
  }
  porId = new Map(cardapio.map((item) => [item.id_item, item]));
  rascunho = [];
  erroPedido.textContent = '';
  mostrarRascunho();
  mostrarEtapa('rascunho');
  dialog.showModal();
}

// --- Novo pedido: catálogo -----------------------------------------

function mostrarCatalogo() {
  const produtos = cardapio.filter((item) => item.tipo === 'produto');
  const categorias = [...new Map(produtos.map((p) => [p.id_categoria, p.categoria])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  if (!categorias.some(([id]) => id === categoriaCatalogo)) categoriaCatalogo = categorias[0]?.[0] ?? null;

  const abas = document.getElementById('abas-catalogo');
  abas.replaceChildren(...categorias.map(([id, nome]) => {
    const aba = criarBotao(nome, '', `Categoria ${nome}`, () => { categoriaCatalogo = id; mostrarCatalogo(); });
    aba.classList.toggle('ativo', id === categoriaCatalogo);
    return aba;
  }));

  const lista = document.getElementById('catalogo');
  const daCategoria = produtos.filter((p) => p.id_categoria === categoriaCatalogo);
  if (daCategoria.length === 0) {
    const vazio = document.createElement('li');
    vazio.className = 'lista-vazia';
    vazio.textContent = 'Nenhum produto disponível no cardápio.';
    lista.replaceChildren(vazio);
    return;
  }

  lista.replaceChildren(...daCategoria.map((produto) => {
    const li = document.createElement('li');
    const texto = document.createElement('span');
    texto.textContent = produto.nome;
    const preco = document.createElement('span');
    preco.className = 'catalogo-preco';
    preco.textContent = formatoReal.format(produto.preco);
    const adicionar = criarBotao('+', 'btn btn-redondo btn-qtd', `Adicionar ${produto.nome}`, () => {
      rascunho.push({ chave: proximaChave++, item: produto, quantidade: 1, adicionais: new Set(), observacao: '' });
      mostrarRascunho();
      mostrarEtapa('rascunho');
    });
    li.append(texto, preco, adicionar);
    return li;
  }));
}

document.getElementById('btn-abrir-catalogo').addEventListener('click', () => {
  mostrarCatalogo();
  mostrarEtapa('catalogo');
});
document.getElementById('btn-voltar-rascunho').addEventListener('click', () => mostrarEtapa('rascunho'));
document.getElementById('btn-cancelar-pedido').addEventListener('click', () => dialog.close());
document.getElementById('btn-novo-pedido').addEventListener('click', abrirNovoPedido);

botaoEnviar.addEventListener('click', async () => {
  erroPedido.textContent = '';
  botaoEnviar.disabled = true;

  const corpo = {
    itens: rascunho.map((linha) => ({
      id_item: linha.item.id_item,
      quantidade: linha.quantidade,
      observacao: linha.observacao.trim() || null,
      adicionais: [...linha.adicionais],
    })),
  };

  try {
    await api(`/comandas/${idComanda}/pedidos`, { metodo: 'POST', corpo });
    dialog.close();
    toast_sucesso('Pedido anotado e enviado para a cozinha.');
    await carregarPedidos();
  } catch (e) {
    erroPedido.textContent = e.message;
    toast_erro(e.message);
  } finally {
    botaoEnviar.disabled = rascunho.length === 0;
  }
});

// --- Início --------------------------------------------------------

if (!idComanda || !/^[1-9][0-9]*$/.test(idComanda)) {
  mostrarErro('Comanda não informada.');
} else {
  try {
    mostrarComanda(await api(`/comandas/${idComanda}`));
    iniciarPolling(carregarPedidos, 3000); // a cozinha muda o status (HU06)
  } catch (e) {
    mostrarErro(e.status === 404 ? `A comanda ${idComanda} não existe.` : e.message);
  }
}
