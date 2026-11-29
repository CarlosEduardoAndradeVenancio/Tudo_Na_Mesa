// Detalhe da comanda (/features/pedidos/?comanda=<número>), aberto a partir de comandas.
// HU05: lista os pedidos e anota pedidos novos (categoria -> produto -> "+"), com observação e
// adicionais permitidos. Só pizzas podem ser em ½ (2 sabores, RN09).
// Os preços são copiados no servidor ao gravar (RN03); aqui é estimativa.
// HU07: editar (quantidade e cancelar item) e cancelar o pedido, sempre com motivo (CA05);
// ✏️ e ✕ só aparecem em pedido não iniciado ou em andamento de comanda aberta (RN06; o servidor confere).
// RF04/CA04: "Editar comanda" troca número, cliente e mesa (trocar a mesa é a transferência; a mesa
// nova segue a RN07). "Cancelar comanda" só vale sem pedido válido (aberta por engano ou sem consumo).
// O pagamento é feito na tela de pagamentos.
import { api } from '/assets/js/api.js';
import { pedirTexto } from '/assets/js/dialogo.js';
import { abrirTela } from '/assets/js/layout.js';
import { enviarComReserva } from '/assets/js/mesa-reservada.js';
import { iniciarPolling } from '/assets/js/polling.js';
import { mostrarToast } from '/assets/js/toast.js';

await abrirTela('pedidos');

const idComanda = new URLSearchParams(location.search).get('comanda');

const formatarValor = (valor) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const doisDigitos = (n) => String(n).padStart(2, '0');

// Mesmos nomes da cozinha; a classe dá a cor (amarelo na cozinha, verde pronto, vermelho cancelado).
const STATUS = {
  pendente: { texto: 'Não iniciado', classe: 'status-andamento' },
  em_preparo: { texto: 'Em andamento', classe: 'status-andamento' },
  pronto: { texto: 'Pronto', classe: 'status-finalizado' },
  entregue: { texto: 'Entregue', classe: 'status-finalizado' },
  cancelado: { texto: 'Cancelado', classe: 'status-cancelado' },
};
const STATUS_ALTERAVEIS = ['pendente', 'em_preparo']; // RN06

const corpoTabela = document.getElementById('tabela-pedidos-corpo');
const botaoNovoPedido = document.getElementById('btn-novo-pedido');
const botaoEditarComanda = document.getElementById('btn-editar-comanda');
const botaoCancelarComanda = document.getElementById('btn-cancelar-comanda');
const avisoComanda = document.getElementById('aviso-comanda');

let comandaAberta = false;
let comandaAtual = null;

// ===== Cabeçalho: "Comanda 004" e "Mesa 2 — Cliente: Ana" =====

const titulo = document.querySelector('#cabecalho .header-title');
const containerTitulo = document.createElement('div');
containerTitulo.className = 'header-title-container';
const subtitulo = document.createElement('p');
subtitulo.className = 'subtitulo-topo';
subtitulo.textContent = 'Carregando...';
titulo.replaceWith(containerTitulo);
containerTitulo.append(titulo, subtitulo);

function mostrarComanda(comanda) {
  comandaAtual = comanda;
  titulo.textContent = `Comanda ${String(comanda.numero).padStart(2, '0')}`;
  document.title = `${titulo.textContent} — TudoNaMesa`;
  const atendimento = comanda.tipo === 'mesa' ? `Mesa ${comanda.numero_mesa}` : 'Balcão / Retirada';
  subtitulo.textContent = `${atendimento} — Cliente: ${comanda.nome_cliente}`;
  subtitulo.title = subtitulo.textContent; // o nome longo aparece cortado com reticências
}

function comandaNaoEncontrada() {
  titulo.textContent = 'NÃO ENCONTRADA';
  subtitulo.textContent = 'Comanda não localizada.';
}

// ===== Tabela de pedidos =====

function textoItem(linha) {
  const adicionais = linha.adicionais.length > 0 ? ` + ${linha.adicionais.map((a) => a.nome).join(', ')}` : '';
  const observacao = linha.observacao ? ` (${linha.observacao})` : '';
  return `${linha.quantidade}x ${linha.nome}${adicionais}${observacao}`;
}

/** Última alteração ou cancelamento: "Cancelado por Jorge: cliente desistiu". */
function textoHistorico(historico) {
  const ultimo = historico[historico.length - 1];
  const acao = ultimo.acao === 'cancelamento' ? 'Cancelado' : 'Alterado';
  return `${acao} por ${ultimo.funcionario}: ${ultimo.motivo}`;
}

function criarBotaoIcone(conteudo, classe, rotulo, aoClicar) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = `btn-icone ${classe}`;
  botao.title = rotulo;
  botao.setAttribute('aria-label', rotulo);
  botao.append(conteudo);
  botao.addEventListener('click', aoClicar);
  return botao;
}

/** Lápis em SVG, o mesmo do protótipo. */
function criarLapis() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const atributos = {
    width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  };
  for (const [nome, valor] of Object.entries(atributos)) svg.setAttribute(nome, valor);
  const caminho = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  caminho.setAttribute('d', 'M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z');
  svg.append(caminho);
  return svg;
}

function criarLinhaPedido(pedido) {
  const tr = document.createElement('tr');

  const celulaPedido = document.createElement('td');
  const nome = document.createElement('strong');
  nome.textContent = `Pedido ${doisDigitos(pedido.numero)}`;
  const lista = document.createElement('ul');
  lista.className = 'lista-itens-pedido';
  for (const linha of pedido.itens) {
    const li = document.createElement('li');
    li.textContent = textoItem(linha);
    if (linha.cancelado) li.className = 'cancelado';
    lista.append(li);
  }
  celulaPedido.append(nome, lista);
  if (pedido.historico.length > 0) {
    const historico = document.createElement('p');
    historico.className = 'pedido-historico';
    historico.textContent = textoHistorico(pedido.historico);
    celulaPedido.append(historico);
  }

  const status = STATUS[pedido.status];
  const celulaStatus = document.createElement('td');
  celulaStatus.className = status.classe;
  celulaStatus.textContent = status.texto;

  const celulaValor = document.createElement('td');
  celulaValor.textContent = formatarValor(pedido.total);
  if (pedido.status === 'cancelado') celulaValor.className = 'valor-cancelado'; // não entra no total da comanda

  const celulaAcoes = document.createElement('td');
  if (comandaAberta && STATUS_ALTERAVEIS.includes(pedido.status)) {
    const acoes = document.createElement('div');
    acoes.className = 'acoes-linha';
    acoes.append(
      criarBotaoIcone(criarLapis(), 'btn-editar', 'Editar pedido', () => abrirModalEditarPedido(pedido)),
      criarBotaoIcone('✕', 'btn-excluir', 'Cancelar pedido', () => cancelarPedido(pedido)),
    );
    celulaAcoes.append(acoes);
  }

  tr.append(celulaPedido, celulaStatus, celulaValor, celulaAcoes);
  return tr;
}

async function carregarPedidos() {
  const dados = await api(`/comandas/${idComanda}/pedidos`);
  comandaAberta = dados.status_comanda === 'aberta';
  botaoNovoPedido.hidden = !comandaAberta;
  botaoEditarComanda.hidden = !comandaAberta;
  botaoCancelarComanda.hidden = !comandaAberta;
  avisoComanda.hidden = comandaAberta;
  if (!comandaAberta) avisoComanda.textContent = textoComandaFechada(dados.status_comanda);

  if (dados.pedidos.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 4;
    td.className = 'vazio';
    td.textContent = 'Nenhum pedido registrado.';
    tr.append(td);
    corpoTabela.replaceChildren(tr);
    return;
  }
  corpoTabela.replaceChildren(...dados.pedidos.map(criarLinhaPedido));
}

// ===== Modais =====

const modalPedido = document.getElementById('modal-novo-pedido');
const modalCategorias = document.getElementById('modal-categorias');
const modalProdutos = document.getElementById('modal-produtos');
const tituloModalPedido = document.getElementById('modal-titulo-pedido');
const botaoAdicionarItem = document.getElementById('btn-adicionar-item');
const listaItensModal = document.getElementById('lista-itens-pedido-atual');
const grupoMotivo = document.getElementById('grupo-motivo');
const campoMotivo = document.getElementById('input-motivo');
const msgErro = document.getElementById('msg-erro-pedido');
const botaoSalvar = document.getElementById('btn-salvar-pedido');

const abrir = (modal) => modal.classList.add('aberto');
const fechar = (modal) => modal.classList.remove('aberto');

function mostrarErro(texto) {
  msgErro.textContent = texto;
  msgErro.hidden = !texto;
}

let cardapio = []; // itens ativos do GET /cardapio
let porId = new Map();
// Pedido novo: [{ item, sabores: [itens] (vazio = inteiro), quantidade, observacao, adicionais: Set<id> }]
// Edição: [{ id_pedido_item, texto, preco, original, quantidade, cancelar }]
let itensPedidoAtual = [];
let pedidoEmEdicao = null; // null = criando novo

const FRACAO = { 2: '½' };

/** "½ Calabresa / ½ Mussarela" ou o nome do item inteiro. */
function nomeLinhaNova(linha) {
  if (linha.sabores.length === 0) return linha.item.nome;
  return linha.sabores.map((sabor) => `${FRACAO[linha.sabores.length]} ${sabor.nome}`).join(' / ');
}

/**
 * Preço de uma unidade: o do item ou, fracionada, a soma de preço ÷ nº de sabores, arredondada no
 * centavo (a mesma conta de pedidos_preco_fracionado no servidor, que é quem grava o valor).
 */
function precoBaseLinha(linha) {
  if (linha.sabores.length === 0) return linha.item.preco;
  const quantos = linha.sabores.length;
  const centavos = linha.sabores.reduce((soma, sabor) => soma + Math.round(sabor.preco * 100), 0);
  return Math.floor((2 * centavos + quantos) / (2 * quantos)) / 100;
}

/** Adicionais que servem para a linha: no fracionado, só os permitidos em todos os sabores. */
function adicionaisPermitidos(linha) {
  const produtos = linha.sabores.length > 0 ? linha.sabores : [linha.item];
  return produtos[0].adicionais
    .filter((id) => produtos.every((produto) => produto.adicionais.includes(id)))
    .map((id) => porId.get(id))
    .filter(Boolean);
}

function precoLinhaNova(linha) {
  const adicionais = [...linha.adicionais].reduce((soma, id) => soma + (porId.get(id)?.preco ?? 0), 0);
  return linha.quantidade * (precoBaseLinha(linha) + adicionais);
}

const QUANTIDADE_MAXIMA = 99; // PEDIDOS_MAX_QUANTIDADE no servidor

/** Botões − e + da quantidade de uma linha do modal (pedido novo e edição). */
function criarBotoesQuantidade(linha) {
  const botao = (texto, titulo, desabilitado, passo) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-remover-item';
    b.textContent = texto;
    b.title = titulo;
    b.disabled = desabilitado;
    b.addEventListener('click', () => {
      linha.quantidade += passo;
      atualizarListaItensModal();
    });
    return b;
  };
  return [
    botao('−', 'Diminuir a quantidade', linha.quantidade <= 1, -1),
    botao('+', 'Aumentar a quantidade', linha.quantidade >= QUANTIDADE_MAXIMA, 1),
  ];
}

function criarLinhaNova(linha, indice) {
  const div = document.createElement('div');
  div.className = 'item-modal-linha';

  const topo = document.createElement('div');
  topo.className = 'item-modal-topo';

  const info = document.createElement('div');
  info.className = 'item-info';
  const nome = document.createElement('span');
  nome.className = 'item-nome';
  const nomeLinha = nomeLinhaNova(linha);
  nome.textContent = linha.quantidade > 1 ? `${linha.quantidade}x ${nomeLinha}` : nomeLinha;
  const obs = document.createElement('input');
  obs.className = 'item-obs';
  obs.maxLength = 255;
  obs.placeholder = 'Nenhuma observação';
  obs.value = linha.observacao;
  obs.setAttribute('aria-label', `Observação de ${nomeLinha}`);
  obs.addEventListener('input', () => { linha.observacao = obs.value; });
  info.append(nome, obs);

  const direita = document.createElement('div');
  direita.className = 'item-acoes-direita';
  const preco = document.createElement('span');
  preco.className = 'item-preco';
  preco.textContent = formatarValor(precoLinhaNova(linha));
  const remover = document.createElement('button');
  remover.type = 'button';
  remover.className = 'btn-remover-item';
  remover.textContent = 'X';
  remover.title = `Remover ${nomeLinha}`;
  remover.addEventListener('click', () => {
    itensPedidoAtual.splice(indice, 1);
    atualizarListaItensModal();
  });
  // − e + mudam a quantidade sem voltar ao cardápio; X tira o item do pedido.
  direita.append(...criarBotoesQuantidade(linha), preco, remover);

  topo.append(info, direita);
  div.append(topo);

  // Adicionais permitidos para este produto (ex.: bordas na pizza).
  const permitidos = adicionaisPermitidos(linha);
  if (permitidos.length > 0) {
    const grupo = document.createElement('div');
    grupo.className = 'item-adicionais';
    for (const adicional of permitidos) {
      const rotulo = document.createElement('label');
      const caixa = document.createElement('input');
      caixa.type = 'checkbox';
      caixa.checked = linha.adicionais.has(adicional.id_item);
      caixa.addEventListener('change', () => {
        if (caixa.checked) linha.adicionais.add(adicional.id_item);
        else linha.adicionais.delete(adicional.id_item);
        preco.textContent = formatarValor(precoLinhaNova(linha));
      });
      rotulo.append(caixa, ` ${adicional.nome} (+${formatarValor(adicional.preco)})`);
      grupo.append(rotulo);
    }
    div.append(grupo);
  }
  return div;
}

function criarLinhaEdicao(linha) {
  const div = document.createElement('div');
  div.className = 'item-modal-linha';

  const topo = document.createElement('div');
  topo.className = 'item-modal-topo';

  const info = document.createElement('div');
  info.className = 'item-info';
  const nome = document.createElement('span');
  nome.className = 'item-nome';
  nome.textContent = `${linha.quantidade}x ${linha.texto}`;
  const obs = document.createElement('span');
  obs.className = 'item-obs';
  obs.textContent = linha.observacao || 'Nenhuma observação';
  info.append(nome, obs);

  const direita = document.createElement('div');
  direita.className = 'item-acoes-direita';

  const preco = document.createElement('span');
  preco.className = 'item-preco';
  preco.textContent = formatarValor(linha.quantidade * linha.precoUnitario);

  // X cancela o item (nada é apagado; ele fica riscado no pedido).
  const remover = document.createElement('button');
  remover.type = 'button';
  remover.className = 'btn-remover-item';
  remover.textContent = 'X';
  remover.title = 'Cancelar este item';
  remover.addEventListener('click', () => {
    linha.cancelar = true;
    atualizarListaItensModal();
  });

  direita.append(...criarBotoesQuantidade(linha), preco, remover);
  topo.append(info, direita);
  div.append(topo);
  return div;
}

function atualizarListaItensModal() {
  const visiveis = pedidoEmEdicao === null ? itensPedidoAtual : itensPedidoAtual.filter((l) => !l.cancelar);

  if (visiveis.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia-modal';
    vazio.textContent = 'Nenhum item adicionado ainda.';
    listaItensModal.replaceChildren(vazio);
    return;
  }

  listaItensModal.replaceChildren(...(pedidoEmEdicao === null
    ? itensPedidoAtual.map(criarLinhaNova)
    : visiveis.map(criarLinhaEdicao)));
}

async function carregarCardapio() {
  ({ itens: cardapio } = await api('/cardapio'));
  porId = new Map(cardapio.map((item) => [item.id_item, item]));
}

async function abrirModalNovoPedido() {
  try {
    await carregarCardapio();
  } catch (e) {
    mostrarToast(e.message);
    return;
  }
  pedidoEmEdicao = null;
  tituloModalPedido.textContent = 'Novo Pedido';
  botaoSalvar.textContent = 'Adicionar';
  botaoAdicionarItem.hidden = false;
  grupoMotivo.hidden = true;
  itensPedidoAtual = [];
  mostrarErro('');
  atualizarListaItensModal();
  abrir(modalPedido);
}

function abrirModalEditarPedido(pedido) {
  pedidoEmEdicao = pedido;
  tituloModalPedido.textContent = `Editar Pedido ${doisDigitos(pedido.numero)}`;
  botaoSalvar.textContent = 'Salvar Alterações';
  // Na edição só muda quantidade ou cancela item; item novo vai num pedido novo.
  botaoAdicionarItem.hidden = true;
  grupoMotivo.hidden = false;
  campoMotivo.value = '';
  itensPedidoAtual = pedido.itens
    .filter((linha) => !linha.cancelado)
    .map((linha) => ({
      id_pedido_item: linha.id_pedido_item,
      texto: linha.adicionais.length > 0
        ? `${linha.nome} + ${linha.adicionais.map((a) => a.nome).join(', ')}`
        : linha.nome,
      observacao: linha.observacao,
      precoUnitario: linha.total / linha.quantidade,
      original: linha.quantidade,
      quantidade: linha.quantidade,
      cancelar: false,
    }));
  mostrarErro('');
  atualizarListaItensModal();
  abrir(modalPedido);
}

// ----- Categorias e produtos -----

/** Ícone pelo nome da categoria (os quatro do protótipo); as demais usam o ícone do cardápio. */
function iconeDaCategoria(nome) {
  const texto = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (texto.includes('pizza')) return '/assets/img/pizza.png';
  if (texto.includes('esfirra')) return '/assets/img/esfirra.png';
  if (texto.includes('alcool')) return '/assets/img/martini.png';
  if (texto.includes('bebida')) return '/assets/img/soda-can.png';
  return '/assets/img/menu.png';
}

function abrirModalCategorias() {
  // Só categorias com produto: adicional não é pedido sozinho.
  const categorias = new Map();
  for (const item of cardapio) {
    if (item.tipo === 'produto') categorias.set(item.id_categoria, item.categoria);
  }

  const grid = document.getElementById('grid-categorias');
  grid.replaceChildren(...[...categorias.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([id, nome]) => {
      const card = document.createElement('div');
      card.className = 'card-categoria';
      const spanImagem = document.createElement('span');
      const imagem = document.createElement('img');
      imagem.src = iconeDaCategoria(nome);
      imagem.alt = '';
      spanImagem.append(imagem);
      const spanNome = document.createElement('span');
      spanNome.textContent = nome;
      card.append(spanImagem, spanNome);
      card.addEventListener('click', () => selecionarCategoria(id, nome));
      return card;
    }));

  fechar(modalProdutos);
  fechar(modalPedido);
  abrir(modalCategorias);
}

function voltarParaNovoPedido() {
  fechar(modalCategorias);
  abrir(modalPedido);
}

// ----- ½: com a fração marcada, cada "+" escolhe um sabor; o último fecha o item -----

const botoesFracao = document.getElementById('botoes-fracao');
const progressoFracao = document.getElementById('progresso-fracao');
const listaProdutos = document.getElementById('lista-produtos-conteudo');
let saboresPorItem = 1;   // 1 = item inteiro, 2 = ½
let saboresEscolhidos = []; // itens do cardápio, na ordem do clique (pode repetir)

function atualizarFracao() {
  for (const botao of botoesFracao.querySelectorAll('.btn-fracao')) {
    const marcado = Number(botao.dataset.sabores) === saboresPorItem;
    botao.classList.toggle('ativo', marcado);
    botao.setAttribute('aria-pressed', String(marcado));
  }

  listaProdutos.classList.toggle('modo-fracao', saboresPorItem > 1);
  progressoFracao.hidden = saboresPorItem === 1;
  if (saboresPorItem > 1) {
    const escolhidos = saboresEscolhidos.map((sabor) => sabor.nome).join(', ');
    progressoFracao.textContent = `${FRACAO[saboresPorItem]}: escolha ${saboresPorItem} sabores `
      + `(${saboresEscolhidos.length} de ${saboresPorItem})${escolhidos ? ` — ${escolhidos}` : ''}`;
  }
}

function marcarFracao(quantos) {
  saboresPorItem = saboresPorItem === quantos ? 1 : quantos; // clicar de novo desmarca
  saboresEscolhidos = [];
  atualizarFracao();
}

for (const botao of botoesFracao.querySelectorAll('.btn-fracao')) {
  botao.addEventListener('click', () => marcarFracao(Number(botao.dataset.sabores)));
}

function selecionarCategoria(idCategoria, nome) {
  fechar(modalCategorias);
  document.getElementById('titulo-categoria-modal').textContent = nome;

  const produtos = cardapio.filter((item) => item.tipo === 'produto' && item.id_categoria === idCategoria);
  listaProdutos.replaceChildren(...produtos.map((produto) => {
    const div = document.createElement('div');
    div.className = 'produto-linha';
    const nomeProduto = document.createElement('span');
    nomeProduto.className = 'produto-nome';
    nomeProduto.textContent = `${produto.nome} (${formatarValor(produto.preco)})`;
    const mais = document.createElement('button');
    mais.type = 'button';
    mais.className = 'btn-adicionar-plus';
    mais.textContent = '+';
    mais.title = `Adicionar ${produto.nome}`;
    mais.addEventListener('click', (evento) => {
      evento.stopPropagation(); // senão o clique também conta na linha
      escolherProduto(produto);
    });
    // Com ½ marcado, clicar em qualquer ponto da linha já escolhe o sabor.
    div.addEventListener('click', () => {
      if (saboresPorItem > 1) escolherProduto(produto);
    });
    div.append(nomeProduto, mais);
    return div;
  }));

  botoesFracao.hidden = !produtos.some((produto) => produto.aceita_fracao);
  saboresPorItem = 1;
  saboresEscolhidos = [];
  atualizarFracao();
  abrir(modalProdutos);
}

function escolherProduto(produto) {
  if (saboresPorItem === 1) {
    adicionarItemAoPedido(produto, []);
    return;
  }
  saboresEscolhidos.push(produto);
  if (saboresEscolhidos.length < saboresPorItem) {
    atualizarFracao();
    return;
  }
  const sabores = saboresEscolhidos;
  saboresEscolhidos = [];
  adicionarItemAoPedido(sabores[0], sabores);
}

/** "+" de novo no mesmo produto (ou nos mesmos sabores) soma 1 na linha que já está no pedido. */
function adicionarItemAoPedido(produto, sabores) {
  const chave = (linha) => (linha.sabores.length > 0
    ? linha.sabores.map((sabor) => sabor.id_item).join(',')
    : `inteiro:${linha.item.id_item}`);
  const nova = { item: produto, sabores, quantidade: 1, observacao: '', adicionais: new Set() };
  const existente = itensPedidoAtual.find((linha) => chave(linha) === chave(nova));
  if (existente) {
    if (existente.quantidade < QUANTIDADE_MAXIMA) existente.quantidade++;
  } else {
    itensPedidoAtual.push(nova);
  }
  fechar(modalProdutos);
  abrir(modalPedido);
  atualizarListaItensModal();
}

// ----- Salvar (novo ou edição) -----

async function salvarPedido() {
  mostrarErro('');

  if (pedidoEmEdicao === null) {
    if (itensPedidoAtual.length === 0) {
      mostrarErro('Adicione pelo menos um item ao pedido.');
      return;
    }
    const corpo = {
      itens: itensPedidoAtual.map((linha) => ({
        ...(linha.sabores.length > 0
          ? { sabores: linha.sabores.map((sabor) => sabor.id_item) }
          : { id_item: linha.item.id_item }),
        quantidade: linha.quantidade,
        observacao: linha.observacao.trim() || null,
        adicionais: [...linha.adicionais],
      })),
    };
    await enviar(() => api(`/comandas/${idComanda}/pedidos`, { metodo: 'POST', corpo }));
    return;
  }

  const itens = itensPedidoAtual
    .filter((linha) => linha.cancelar || linha.quantidade !== linha.original)
    .map((linha) => (linha.cancelar
      ? { id_pedido_item: linha.id_pedido_item, cancelado: true }
      : { id_pedido_item: linha.id_pedido_item, quantidade: linha.quantidade }));
  const motivo = campoMotivo.value.trim();
  // As mensagens de "nada alterado", "todos cancelados" e "sem motivo" vêm do backend.
  await enviar(() => api(`/pedidos/${pedidoEmEdicao.id_pedido}`, { metodo: 'PUT', corpo: { motivo, itens } }));
}

async function enviar(requisicao) {
  botaoSalvar.disabled = true;
  try {
    await requisicao();
  } catch (e) {
    mostrarErro(e.message);
    carregarPedidos().catch(() => {}); // ex.: a cozinha mudou o status no meio do caminho (RN06)
    return;
  } finally {
    botaoSalvar.disabled = false;
  }
  fechar(modalPedido);
  await carregarPedidos();
}

/** ✕: nada é apagado; o pedido é cancelado com motivo obrigatório (CA05). */
async function cancelarPedido(pedido) {
  const motivo = await pedirTexto({
    titulo: `Cancelar Pedido ${doisDigitos(pedido.numero)}`,
    mensagem: 'O pedido sai da cozinha e não entra na conta. Nada é apagado: o cancelamento fica no histórico.',
    rotulo: 'Motivo do cancelamento',
    placeholder: 'Ex.: cliente desistiu',
    maxLength: 255,
    mensagemObrigatorio: 'Informe o motivo do cancelamento.',
    textoConfirmar: 'Cancelar pedido',
    textoCancelar: 'Voltar',
    perigo: true,
    // erro (ex.: a cozinha já finalizou o pedido) aparece no próprio diálogo
    aoConfirmar: (texto) => api(`/pedidos/${pedido.id_pedido}/cancelar`, { metodo: 'POST', corpo: { motivo: texto } }),
  });
  if (motivo !== null) mostrarToast(`Pedido ${doisDigitos(pedido.numero)} cancelado.`, 'sucesso');
  await carregarPedidos().catch(() => {});
}

// ===== Editar e cancelar a comanda =====

const modalEditarComanda = document.getElementById('modal-editar-comanda');
const formEditarComanda = document.getElementById('form-editar-comanda');
const campoNumeroComanda = document.getElementById('editar-numero-comanda');
const grupoMesaComanda = document.getElementById('grupo-editar-mesa');
const campoMesaComanda = document.getElementById('editar-mesa-comanda');
const campoClienteComanda = document.getElementById('editar-cliente-comanda');
const msgErroComanda = document.getElementById('msg-erro-comanda');
const botaoSalvarComanda = document.getElementById('btn-salvar-comanda');

/** Aviso no lugar dos botões quando a comanda já foi paga ou cancelada. */
function textoComandaFechada(status) {
  if (status !== 'cancelada') return 'Comanda paga e encerrada.';
  if (!comandaAtual?.motivo_cancelamento) return 'Comanda cancelada.';
  return `Comanda cancelada por ${comandaAtual.cancelada_por}: ${comandaAtual.motivo_cancelamento}`;
}

function erroComanda(texto) {
  msgErroComanda.textContent = texto;
  msgErroComanda.hidden = !texto;
}

function abrirModalEditarComanda() {
  erroComanda('');
  const ehMesa = comandaAtual.tipo === 'mesa';
  campoNumeroComanda.value = comandaAtual.numero;
  campoClienteComanda.value = comandaAtual.nome_cliente;
  grupoMesaComanda.hidden = !ehMesa;
  campoMesaComanda.required = ehMesa;
  campoMesaComanda.value = ehMesa ? comandaAtual.numero_mesa : '';
  modalEditarComanda.classList.add('aberto');
}

/** O funcionário digita o NÚMERO da mesa; a API quer o id. Null se não há mesa ativa com esse número. */
async function idDaMesa(numero) {
  const { mesas } = await api('/mesas');
  return mesas.find((mesa) => mesa.numero === numero && mesa.situacao !== 'inativa')?.id_mesa ?? null;
}

formEditarComanda.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erroComanda('');
  const numero = Number(campoNumeroComanda.value);
  const cliente = campoClienteComanda.value.trim();
  if (!Number.isInteger(numero) || numero < 1 || numero > 65535 || !cliente) {
    erroComanda('Preencha os campos obrigatórios com valores válidos.');
    return;
  }

  botaoSalvarComanda.disabled = true;
  try {
    let idMesa = null;
    if (comandaAtual.tipo === 'mesa') {
      const numeroMesa = Number(campoMesaComanda.value);
      idMesa = numeroMesa === comandaAtual.numero_mesa ? comandaAtual.id_mesa : await idDaMesa(numeroMesa);
      if (idMesa === null) {
        erroComanda(`A mesa ${campoMesaComanda.value} não existe ou está inativa.`);
        return;
      }
    }
    // Trocar de mesa passa pela RN07 (mesa reservada em até 1 hora): a tela pergunta e reenvia.
    const comanda = await enviarComReserva((daReserva) => api(`/comandas/${idComanda}`, {
      metodo: 'PUT',
      corpo: { numero, nome_cliente: cliente, id_mesa: idMesa, da_reserva: daReserva },
    }));
    mostrarComanda(comanda);
    modalEditarComanda.classList.remove('aberto');
    mostrarToast('Comanda atualizada.', 'sucesso');
  } catch (e) {
    erroComanda(e.message);
  } finally {
    botaoSalvarComanda.disabled = false;
  }
});

/** Só comanda sem pedido válido é cancelada; nada é apagado e o motivo fica registrado. */
async function cancelarComanda() {
  const motivo = await pedirTexto({
    titulo: `Cancelar ${titulo.textContent}`,
    mensagem: 'Use quando a comanda foi aberta por engano ou o cliente saiu sem consumir. '
      + 'Os pedidos precisam estar cancelados. A mesa é liberada e nada é apagado.',
    rotulo: 'Motivo do cancelamento',
    placeholder: 'Ex.: aberta por engano',
    maxLength: 255,
    mensagemObrigatorio: 'Informe o motivo do cancelamento.',
    textoConfirmar: 'Cancelar comanda',
    textoCancelar: 'Voltar',
    perigo: true,
    aoConfirmar: async (texto) => {
      mostrarComanda(await api(`/comandas/${idComanda}/cancelar`, { metodo: 'POST', corpo: { motivo: texto } }));
    },
  });
  if (motivo !== null) mostrarToast('Comanda cancelada.', 'sucesso');
  await carregarPedidos().catch(() => {});
}

botaoEditarComanda.addEventListener('click', abrirModalEditarComanda);
botaoCancelarComanda.addEventListener('click', cancelarComanda);
document.getElementById('btn-fechar-editar-comanda').addEventListener('click', () => {
  modalEditarComanda.classList.remove('aberto');
});

botaoNovoPedido.addEventListener('click', abrirModalNovoPedido);
botaoAdicionarItem.addEventListener('click', abrirModalCategorias);
botaoSalvar.addEventListener('click', salvarPedido);
document.getElementById('btn-cancelar-pedido').addEventListener('click', () => fechar(modalPedido));
document.getElementById('btn-voltar-categorias').addEventListener('click', voltarParaNovoPedido);
document.getElementById('btn-cancelar-categorias').addEventListener('click', voltarParaNovoPedido);
document.getElementById('btn-voltar-produtos').addEventListener('click', abrirModalCategorias);

// ===== Início =====

if (!idComanda || !/^[1-9][0-9]*$/.test(idComanda)) {
  comandaNaoEncontrada();
} else {
  try {
    mostrarComanda(await api(`/comandas/${idComanda}`));
    iniciarPolling(carregarPedidos, 3000); // a cozinha muda o status (HU06)
  } catch (e) {
    if (e.status === 404) comandaNaoEncontrada();
    else subtitulo.textContent = e.message;
  }
}
