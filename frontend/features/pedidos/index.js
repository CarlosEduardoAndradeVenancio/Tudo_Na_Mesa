// Tela: detalhe da comanda (/features/pedidos/?comanda=<número>), aberta a partir de comandas.
// HU05: lista os pedidos (status, itens, adicionais, observação, valores) e anota pedidos novos.
// Os preços são copiados no servidor na hora de gravar (RN03); aqui o total é só estimativa.
// HU07: editar (quantidade, cancelar item) e cancelar o pedido, sempre com motivo (CA05);
// os botões só aparecem em pedido pendente ou em preparo de comanda aberta (RN06 — o servidor confere).
// HU08: "Fechar conta" (caixa e administrador) grava o pagamento e encerra a comanda.

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarPolling } from '/assets/js/polling.js';
import { toast_erro, toast_sucesso } from '/assets/js/toast.js';

const usuario = await abrirTela('pedidos'); // quem pode abrir: assets/js/navegacao.js
// Mesma regra da rota POST /comandas/{id}/pagamento (routes.php): caixa; o administrador sempre passa.
const podeFecharConta = ['caixa', 'administrador'].some((f) => usuario.funcoes.includes(f));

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

// RN06: só pedido pendente ou em preparo muda.
const STATUS_ALTERAVEIS = ['pendente', 'em_preparo'];
let comandaAberta = false;
let ultimosDados = null; // último GET /comandas/{id}/pedidos (o "Fechar conta" usa o total daqui)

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

  if (pedido.historico.length > 0) cartao.append(criarHistorico(pedido.historico));

  if (comandaAberta && STATUS_ALTERAVEIS.includes(pedido.status)) {
    const acoes = document.createElement('div');
    acoes.className = 'pedido-acoes';
    acoes.append(
      criarBotao('Editar', 'btn btn-secundario', `Editar o pedido ${doisDigitos(pedido.numero)}`, () => abrirEdicao(pedido)),
      criarBotao('Cancelar pedido', 'btn btn-secundario btn-perigo', `Cancelar o pedido ${doisDigitos(pedido.numero)}`, () => abrirCancelamento(pedido)),
    );
    cartao.append(acoes);
  }
  return cartao;
}

/** Histórico do pedido (CA05): quem alterou/cancelou, quando, motivo e o que mudou. */
function criarHistorico(historico) {
  const lista = document.createElement('ul');
  lista.className = 'pedido-historico';
  lista.setAttribute('aria-label', 'Histórico de alterações');

  for (const registro of historico) {
    const li = document.createElement('li');
    const acao = document.createElement('strong');
    acao.textContent = registro.acao === 'cancelamento' ? 'Cancelado' : 'Alterado';
    li.append(acao, ` por ${registro.funcionario} · ${formatoHora.format(new Date(registro.criado_em))} — ${registro.motivo}`);
    if (registro.detalhes) {
      const detalhes = document.createElement('span');
      detalhes.className = 'linha-detalhe';
      detalhes.textContent = registro.detalhes;
      li.append(detalhes);
    }
    lista.append(li);
  }
  return lista;
}

async function carregarPedidos() {
  const dados = await api(`/comandas/${idComanda}/pedidos`);
  comandaAberta = dados.status_comanda === 'aberta';
  ultimosDados = dados;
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
  document.getElementById('area-fechar-conta').hidden = !(podeFecharConta && comandaAberta && dados.total > 0);
  document.getElementById('comanda-status').textContent = comandaAberta ? 'Aberta' : 'Encerrada';
  if (!comandaAberta) await mostrarPagamento();
}

// --- HU08: pagamento -----------------------------------------------

const NOMES_FORMAS = {
  dinheiro: 'dinheiro',
  pix: 'PIX',
  cartao_credito: 'cartão de crédito',
  cartao_debito: 'cartão de débito',
};
let pagamentoMostrado = false;

/** Comanda encerrada: mostra quanto, como, quando e quem recebeu (uma vez só). */
async function mostrarPagamento() {
  if (pagamentoMostrado) return;
  pagamentoMostrado = true;
  try {
    const pagamento = await api(`/comandas/${idComanda}/pagamento`);
    const aviso = document.getElementById('pagamento-feito');
    aviso.textContent = `Paga com ${NOMES_FORMAS[pagamento.forma_pagamento]}: ${formatoReal.format(pagamento.valor_total)}`
      + ` · recebido por ${pagamento.recebido_por} em ${formatoHora.format(new Date(pagamento.pago_em))}`;
    aviso.hidden = false;
  } catch (e) {
    if (e.status !== 404) pagamentoMostrado = false; // tenta de novo no próximo ciclo
  }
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

// --- HU07: editar pedido --------------------------------------------

const dialogEditar   = document.getElementById('dialog-editar');
const linhasEdicao   = document.getElementById('linhas-edicao');
const motivoEdicao   = document.getElementById('motivo-edicao');
const erroEditar     = document.getElementById('erro-editar');
const botaoSalvar    = document.getElementById('btn-salvar-edicao');

let pedidoEmEdicao = null;
let edicao = [];   // [{ id_pedido_item, nome, original, quantidade, cancelar }] só itens não cancelados

function mostrarEdicao() {
  linhasEdicao.replaceChildren(...edicao.map((linha) => {
    const li = document.createElement('li');
    li.className = `linha-rascunho linha-edicao${linha.cancelar ? ' cancelada' : ''}`;

    const topo = document.createElement('div');
    topo.className = 'linha-rascunho-topo';

    const nome = document.createElement('span');
    nome.className = 'linha-rascunho-nome';
    nome.textContent = linha.nome;

    const quantidade = document.createElement('div');
    quantidade.className = 'quantidade';
    const valorQtd = document.createElement('span');
    valorQtd.textContent = String(linha.quantidade);
    const menos = criarBotao('−', 'btn btn-secundario btn-redondo btn-qtd', `Diminuir ${linha.nome}`, () => {
      if (linha.quantidade > 1) { linha.quantidade--; mostrarEdicao(); }
    });
    const mais = criarBotao('+', 'btn btn-secundario btn-redondo btn-qtd', `Aumentar ${linha.nome}`, () => {
      if (linha.quantidade < 99) { linha.quantidade++; mostrarEdicao(); }
    });
    menos.disabled = linha.cancelar;
    mais.disabled = linha.cancelar;
    quantidade.append(menos, valorQtd, mais);

    topo.append(nome, quantidade);

    const rotulo = document.createElement('label');
    rotulo.className = 'linha-edicao-cancelar';
    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    caixa.checked = linha.cancelar;
    caixa.addEventListener('change', () => { linha.cancelar = caixa.checked; mostrarEdicao(); });
    rotulo.append(caixa, 'Cancelar este item');

    li.append(topo, rotulo);
    return li;
  }));
}

function abrirEdicao(pedido) {
  pedidoEmEdicao = pedido;
  edicao = pedido.itens
    .filter((linha) => !linha.cancelado)
    .map((linha) => ({
      id_pedido_item: linha.id_pedido_item,
      nome: linha.nome,
      original: linha.quantidade,
      quantidade: linha.quantidade,
      cancelar: false,
    }));
  document.getElementById('dialog-editar-titulo').textContent = `Editar pedido ${doisDigitos(pedido.numero)}`;
  motivoEdicao.value = '';
  erroEditar.textContent = '';
  mostrarEdicao();
  dialogEditar.showModal();
}

document.getElementById('form-editar').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erroEditar.textContent = '';

  const itens = edicao
    .filter((linha) => linha.cancelar || linha.quantidade !== linha.original)
    .map((linha) => (linha.cancelar
      ? { id_pedido_item: linha.id_pedido_item, cancelado: true }
      : { id_pedido_item: linha.id_pedido_item, quantidade: linha.quantidade }));

  if (itens.length === 0) {
    erroEditar.textContent = 'Nada foi alterado no pedido.';
    return;
  }
  if (edicao.every((linha) => linha.cancelar)) {
    erroEditar.textContent = 'Todos os itens seriam cancelados. Para isso, use "Cancelar pedido".';
    return;
  }
  const motivo = motivoEdicao.value.trim();
  if (motivo === '') {
    erroEditar.textContent = 'Informe o motivo da alteração.';
    motivoEdicao.focus();
    return;
  }

  botaoSalvar.disabled = true;
  try {
    await api(`/pedidos/${pedidoEmEdicao.id_pedido}`, { metodo: 'PUT', corpo: { motivo, itens } });
    dialogEditar.close();
    toast_sucesso(`Pedido ${doisDigitos(pedidoEmEdicao.numero)} alterado.`);
    await carregarPedidos();
  } catch (e) {
    erroEditar.textContent = e.message; // ex.: a cozinha marcou como pronto no meio do caminho (RN06)
    toast_erro(e.message);
    carregarPedidos().catch(() => {});
  } finally {
    botaoSalvar.disabled = false;
  }
});

// --- HU07: cancelar pedido -------------------------------------------

const dialogCancelar       = document.getElementById('dialog-cancelar');
const motivoCancelamento   = document.getElementById('motivo-cancelamento');
const erroCancelar         = document.getElementById('erro-cancelar');
const botaoConfirmarCancel = document.getElementById('btn-confirmar-cancelamento');
let pedidoACancelar = null;

function abrirCancelamento(pedido) {
  pedidoACancelar = pedido;
  document.getElementById('dialog-cancelar-titulo').textContent = `Cancelar pedido ${doisDigitos(pedido.numero)}`;
  document.getElementById('texto-cancelar').textContent =
    `O pedido de ${formatoReal.format(pedido.total)} sai da fila da cozinha e deixa de contar no total da comanda.`;
  motivoCancelamento.value = '';
  erroCancelar.textContent = '';
  dialogCancelar.showModal();
}

document.getElementById('form-cancelar').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erroCancelar.textContent = '';

  const motivo = motivoCancelamento.value.trim();
  if (motivo === '') {
    erroCancelar.textContent = 'Informe o motivo do cancelamento.';
    motivoCancelamento.focus();
    return;
  }

  botaoConfirmarCancel.disabled = true;
  try {
    await api(`/pedidos/${pedidoACancelar.id_pedido}/cancelar`, { metodo: 'POST', corpo: { motivo } });
    dialogCancelar.close();
    toast_sucesso(`Pedido ${doisDigitos(pedidoACancelar.numero)} cancelado.`);
    await carregarPedidos();
  } catch (e) {
    erroCancelar.textContent = e.message;
    toast_erro(e.message);
    carregarPedidos().catch(() => {});
  } finally {
    botaoConfirmarCancel.disabled = false;
  }
});

// --- HU08: fechar conta ----------------------------------------------

const dialogPagamento   = document.getElementById('dialog-pagamento');
const formPagamento     = document.getElementById('form-pagamento');
const erroPagamento     = document.getElementById('erro-pagamento');
const areaDinheiro      = document.getElementById('area-dinheiro');
const campoRecebido     = document.getElementById('valor-recebido');
const textoTroco        = document.getElementById('troco');
const botaoConfirmarPag = document.getElementById('btn-confirmar-pagamento');
let totalConferido = 0; // o total mostrado no diálogo é o que vai para o servidor conferir

function formaEscolhida() {
  return formPagamento.querySelector('input[name="forma"]:checked')?.value ?? null;
}

/** Troco só na tela (não é gravado): valor recebido − total. */
function atualizarTroco() {
  // "1.200,50" e "1200,50" (vírgula decimal) ou "1200.50" (ponto decimal).
  const bruto = campoRecebido.value.trim();
  const texto = bruto.includes(',') ? bruto.replace(/\./g, '').replace(',', '.') : bruto;
  const recebido = Number(texto);
  if (texto === '' || !Number.isFinite(recebido)) {
    textoTroco.textContent = '';
    return;
  }
  const troco = Math.round(recebido * 100) - Math.round(totalConferido * 100);
  textoTroco.textContent = troco >= 0
    ? `Troco: ${formatoReal.format(troco / 100)}`
    : `Faltam ${formatoReal.format(-troco / 100)}`;
}

function abrirPagamento() {
  if (!ultimosDados) return;
  totalConferido = ultimosDados.total;
  document.getElementById('pagamento-total').textContent = formatoReal.format(totalConferido);

  const naoEntregues = ultimosDados.pedidos.filter((p) => ['pendente', 'em_preparo', 'pronto'].includes(p.status)).length;
  const aviso = document.getElementById('aviso-pendentes');
  aviso.hidden = naoEntregues === 0;
  aviso.textContent = naoEntregues === 1
    ? 'Atenção: 1 pedido ainda não foi entregue.'
    : `Atenção: ${naoEntregues} pedidos ainda não foram entregues.`;

  formPagamento.reset();
  areaDinheiro.hidden = true;
  textoTroco.textContent = '';
  erroPagamento.textContent = '';
  dialogPagamento.showModal();
}

document.getElementById('btn-fechar-conta').addEventListener('click', abrirPagamento);

formPagamento.addEventListener('change', (evento) => {
  if (evento.target.name === 'forma') {
    areaDinheiro.hidden = formaEscolhida() !== 'dinheiro';
    erroPagamento.textContent = '';
  }
});
campoRecebido.addEventListener('input', atualizarTroco);

formPagamento.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erroPagamento.textContent = '';

  const forma = formaEscolhida();
  if (!forma) {
    erroPagamento.textContent = 'Escolha a forma de pagamento.';
    return;
  }

  botaoConfirmarPag.disabled = true;
  try {
    await api(`/comandas/${idComanda}/pagamento`, {
      metodo: 'POST',
      corpo: { forma_pagamento: forma, valor_total: totalConferido.toFixed(2) },
    });
    dialogPagamento.close();
    toast_sucesso(`Comanda ${tresDigitos(idComanda)} paga e encerrada.`);
    await carregarPedidos();
  } catch (e) {
    erroPagamento.textContent = e.message;
    toast_erro(e.message);
    if (e.status === 409) {
      // O total mudou (ou outra tela já fechou a conta): recarrega e mostra o valor novo.
      await carregarPedidos().catch(() => {});
      if (comandaAberta && ultimosDados) {
        totalConferido = ultimosDados.total;
        document.getElementById('pagamento-total').textContent = formatoReal.format(totalConferido);
        atualizarTroco();
      } else {
        dialogPagamento.close();
      }
    }
  } finally {
    botaoConfirmarPag.disabled = false;
  }
});

for (const botao of document.querySelectorAll('[data-fechar]')) {
  botao.addEventListener('click', () => botao.closest('dialog').close());
}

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
