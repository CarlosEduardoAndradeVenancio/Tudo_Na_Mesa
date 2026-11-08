// Tela de Cardápio — consulta para todos (cards por categoria) e gestão para o administrador (HU02).
// CA02: só o administrador vê os botões de criar, alterar e inativar (o backend também confere).
// O administrador carrega /cardapio/gestao (inclui inativos); os demais, /cardapio (só ativos).

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { toast_erro, toast_sucesso } from '/assets/js/toast.js';

const usuario = await abrirTela('cardapio'); // qualquer funcionário logado pode consultar
const ehAdministrador = usuario.funcoes.includes('administrador');

const lista   = document.getElementById('lista-itens');
const filtros = document.getElementById('filtros-cardapio');
const formatoReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

let itens = [];
let categorias = []; // [{ id_categoria, nome, ativa }]
let categoriaAtual = null; // id_categoria

// --- Carga ---------------------------------------------------------

/** Ordem alfabética, mas categorias só de adicionais (ex.: bordas) vão para o fim. */
function compararCategorias(a, b) {
  const soAdicionais = (c) => {
    const doGrupo = itens.filter((i) => i.id_categoria === c.id_categoria);
    return doGrupo.length > 0 && doGrupo.every((i) => i.tipo === 'adicional') ? 1 : 0;
  };
  return soAdicionais(a) - soAdicionais(b) || a.nome.localeCompare(b.nome, 'pt-BR');
}

async function carregar() {
  if (ehAdministrador) {
    ({ itens, categorias } = await api('/cardapio/gestao'));
  } else {
    ({ itens } = await api('/cardapio'));
    const vistas = new Map(itens.map((i) => [i.id_categoria, { id_categoria: i.id_categoria, nome: i.categoria, ativa: true }]));
    categorias = [...vistas.values()];
  }
  categorias.sort(compararCategorias);

  if (!categorias.some((c) => c.id_categoria === categoriaAtual)) {
    categoriaAtual = categorias[0]?.id_categoria ?? null;
  }
  mostrarFiltros();
  mostrarItens();
}

// --- Lista ---------------------------------------------------------

function criarIcone(classe) {
  const icone = document.createElement('i');
  icone.className = classe;
  icone.setAttribute('aria-hidden', 'true');
  return icone;
}

function criarBotaoIcone(classeIcone, classeBotao, rotulo, aoClicar) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = `btn btn-secundario btn-redondo ${classeBotao}`;
  botao.title = rotulo;
  botao.setAttribute('aria-label', rotulo);
  botao.append(criarIcone(classeIcone));
  botao.addEventListener('click', aoClicar);
  return botao;
}

function criarCartao(item) {
  const cartao = document.createElement('article');
  cartao.className = 'card card-item';
  if (item.ativo === false) cartao.classList.add('inativo');

  const titulo = document.createElement('h2');
  titulo.textContent = item.nome;

  const descricao = document.createElement('p');
  descricao.className = 'descricao';
  descricao.textContent = item.descricao;

  const preco = document.createElement('p');
  preco.className = 'preco';
  preco.textContent = formatoReal.format(item.preco);

  cartao.append(titulo, descricao, preco);

  const selos = document.createElement('div');
  selos.className = 'selos';
  if (item.tipo === 'adicional') {
    const selo = document.createElement('span');
    selo.className = 'selo selo-neutro';
    selo.textContent = 'Adicional';
    selos.append(selo);
  }
  if (item.ativo === false) {
    const selo = document.createElement('span');
    selo.className = 'selo selo-perigo';
    selo.textContent = 'Inativo';
    selos.append(selo);
  }
  if (selos.childElementCount > 0) cartao.append(selos);

  if (ehAdministrador) {
    const acoes = document.createElement('div');
    acoes.className = 'card-acoes';
    acoes.append(
      criarBotaoIcone('fas fa-edit', 'btn-alerta', `Editar ${item.nome}`, () => abrirEdicao(item)),
      item.ativo
        ? criarBotaoIcone('fas fa-ban', 'btn-perigo', `Inativar ${item.nome}`, () => alternarItem(item))
        : criarBotaoIcone('fas fa-check', 'btn-sucesso', `Reativar ${item.nome}`, () => alternarItem(item)),
    );
    cartao.append(acoes);
  }

  return cartao;
}

function mensagemVazia(texto) {
  const vazio = document.createElement('p');
  vazio.className = 'lista-vazia';
  vazio.textContent = texto;
  return vazio;
}

function mostrarItens() {
  if (categoriaAtual === null) {
    lista.replaceChildren(mensagemVazia('Nenhum item cadastrado no cardápio.'));
    return;
  }

  const filtrados = itens.filter((item) => item.id_categoria === categoriaAtual);
  lista.replaceChildren(
    ...(filtrados.length ? filtrados.map(criarCartao) : [mensagemVazia('Nenhum item nesta categoria.')])
  );
}

function mostrarFiltros() {
  filtros.replaceChildren();

  for (const categoria of categorias) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = categoria.ativa ? categoria.nome : `${categoria.nome} (inativa)`;
    botao.classList.toggle('ativo', categoria.id_categoria === categoriaAtual);
    botao.addEventListener('click', () => {
      categoriaAtual = categoria.id_categoria;
      for (const outro of filtros.querySelectorAll('button')) {
        outro.classList.toggle('ativo', outro === botao);
      }
      mostrarItens();
    });
    filtros.append(botao);
  }
}

// --- Confirmação ---------------------------------------------------

function confirmar(titulo, mensagem) {
  const dialog = document.getElementById('dialog-confirmacao');
  const sim = document.getElementById('btn-confirmacao-confirmar');
  const nao = document.getElementById('btn-confirmacao-cancelar');
  document.getElementById('dialog-confirmacao-titulo').textContent = titulo;
  document.getElementById('dialog-confirmacao-mensagem').textContent = mensagem;

  return new Promise((resolve) => {
    let resposta = false;
    const aoSim = () => { resposta = true; dialog.close(); };
    const aoNao = () => dialog.close();
    sim.addEventListener('click', aoSim);
    nao.addEventListener('click', aoNao);
    dialog.addEventListener('close', () => {
      sim.removeEventListener('click', aoSim);
      nao.removeEventListener('click', aoNao);
      resolve(resposta); // Esc também cai aqui, como cancelamento
    }, { once: true });
    dialog.showModal();
  });
}

async function alternarItem(item) {
  const acao = item.ativo ? 'inativar' : 'reativar';
  const ok = await confirmar(
    `Confirmar: ${acao}`,
    item.ativo
      ? `Inativar "${item.nome}"? Ele deixa de aparecer no cardápio, mas os pedidos antigos continuam com ele.`
      : `Reativar "${item.nome}"? Ele volta a aparecer no cardápio.`
  );
  if (!ok) return;

  try {
    await api(`/cardapio/itens/${item.id_item}`, { metodo: 'PUT', corpo: { ativo: !item.ativo } });
    toast_sucesso(`Item "${item.nome}" ${item.ativo ? 'inativado' : 'reativado'}.`);
    await carregar();
  } catch (e) {
    toast_erro(e.message);
  }
}

// --- Modal de item -------------------------------------------------

const dialogItem      = document.getElementById('dialog-item');
const formItem        = document.getElementById('form-item');
const tituloItem      = document.getElementById('dialog-item-titulo');
const campoNome       = document.getElementById('item-nome');
const campoPreco      = document.getElementById('item-preco');
const campoCategoria  = document.getElementById('item-categoria');
const campoTipo       = document.getElementById('item-tipo');
const campoDescricao  = document.getElementById('item-descricao');
const campoAtivo      = document.getElementById('item-ativo');
const grupoAtivo      = document.getElementById('grupo-item-ativo');
const grupoAdicionais = document.getElementById('grupo-adicionais');
const listaAdicionais = document.getElementById('lista-adicionais');
const erroItem        = document.getElementById('erro-item');
const botaoSalvarItem = document.getElementById('btn-salvar-item');

let itemEmEdicao = null; // null = cadastro

function preencherCategorias(selecionada) {
  campoCategoria.replaceChildren();
  for (const categoria of categorias) {
    // Categoria inativa só aparece se já for a do item (para não trocar sem querer).
    if (!categoria.ativa && categoria.id_categoria !== selecionada) continue;
    const opcao = document.createElement('option');
    opcao.value = String(categoria.id_categoria);
    opcao.textContent = categoria.ativa ? categoria.nome : `${categoria.nome} (inativa)`;
    campoCategoria.append(opcao);
  }
  if (selecionada !== null) campoCategoria.value = String(selecionada);
}

function preencherAdicionais(marcados) {
  const opcoes = itens.filter((i) => i.tipo === 'adicional' && (i.ativo || marcados.includes(i.id_item)));
  listaAdicionais.replaceChildren();

  if (opcoes.length === 0) {
    listaAdicionais.append(mensagemVazia('Nenhum adicional cadastrado. Cadastre itens do tipo adicional primeiro.'));
    return;
  }

  for (const adicional of opcoes) {
    const rotulo = document.createElement('label');
    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    caixa.name = 'adicionais';
    caixa.value = String(adicional.id_item);
    caixa.checked = marcados.includes(adicional.id_item);
    rotulo.append(caixa, ` ${adicional.nome} (${formatoReal.format(adicional.preco)})`);
    listaAdicionais.append(rotulo);
  }
}

function atualizarVisibilidadeAdicionais() {
  grupoAdicionais.hidden = campoTipo.value !== 'produto';
}

function abrirCadastro() {
  if (!categorias.some((c) => c.ativa)) {
    toast_erro('Cadastre uma categoria ativa antes de adicionar itens.');
    return;
  }
  itemEmEdicao = null;
  formItem.reset();
  tituloItem.textContent = 'Novo item';
  botaoSalvarItem.textContent = 'Adicionar';
  preencherCategorias(categorias.find((c) => c.id_categoria === categoriaAtual && c.ativa)?.id_categoria ?? null);
  preencherAdicionais([]);
  grupoAtivo.hidden = true;
  atualizarVisibilidadeAdicionais();
  erroItem.textContent = '';
  dialogItem.showModal();
}

function abrirEdicao(item) {
  itemEmEdicao = item;
  tituloItem.textContent = 'Editar item';
  botaoSalvarItem.textContent = 'Salvar alterações';
  campoNome.value = item.nome;
  campoPreco.value = item.preco.toFixed(2).replace('.', ',');
  preencherCategorias(item.id_categoria);
  campoTipo.value = item.tipo;
  campoDescricao.value = item.descricao;
  campoAtivo.checked = item.ativo;
  grupoAtivo.hidden = false;
  preencherAdicionais(item.adicionais ?? []);
  atualizarVisibilidadeAdicionais();
  erroItem.textContent = '';
  dialogItem.showModal();
}

campoTipo.addEventListener('change', atualizarVisibilidadeAdicionais);
document.getElementById('btn-cancelar-item').addEventListener('click', () => dialogItem.close());

formItem.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erroItem.textContent = '';
  botaoSalvarItem.disabled = true;

  const corpo = {
    nome: campoNome.value.trim(),
    preco: campoPreco.value.trim(), // "39,90": o backend aceita vírgula e não passa por float
    id_categoria: Number(campoCategoria.value),
    tipo: campoTipo.value,
    descricao: campoDescricao.value.trim(),
  };
  const adicionais = corpo.tipo === 'produto'
    ? [...listaAdicionais.querySelectorAll('input:checked')].map((c) => Number(c.value))
    : [];

  try {
    let idItem;
    if (itemEmEdicao === null) {
      ({ id_item: idItem } = await api('/cardapio/itens', { metodo: 'POST', corpo }));
    } else {
      idItem = itemEmEdicao.id_item;
      // Ao virar adicional, os vínculos saem antes; o backend recusa trocar o tipo com vínculos.
      if (corpo.tipo !== itemEmEdicao.tipo && (itemEmEdicao.adicionais ?? []).length > 0) {
        await api(`/cardapio/itens/${idItem}/adicionais`, { metodo: 'PUT', corpo: { adicionais: [] } });
      }
      await api(`/cardapio/itens/${idItem}`, { metodo: 'PUT', corpo: { ...corpo, ativo: campoAtivo.checked } });
    }

    const mudouAdicionais = corpo.tipo === 'produto' &&
      JSON.stringify(adicionais) !== JSON.stringify(itemEmEdicao?.adicionais ?? []);
    if (mudouAdicionais) {
      await api(`/cardapio/itens/${idItem}/adicionais`, { metodo: 'PUT', corpo: { adicionais } });
    }

    dialogItem.close();
    toast_sucesso(itemEmEdicao === null ? `Item "${corpo.nome}" adicionado.` : `Item "${corpo.nome}" atualizado.`);
    categoriaAtual = corpo.id_categoria;
    await carregar();
  } catch (e) {
    erroItem.textContent = e.message;
    toast_erro(e.message);
    if (itemEmEdicao === null) await carregar(); // o item pode ter sido criado antes de falhar nos adicionais
  } finally {
    botaoSalvarItem.disabled = false;
  }
});

// --- Modal de categorias -------------------------------------------

const dialogCategorias = document.getElementById('dialog-categorias');
const listaCategorias  = document.getElementById('lista-categorias');
const formCategoria    = document.getElementById('form-categoria');
const campoNovaCat     = document.getElementById('categoria-nova');
const erroCategoria    = document.getElementById('erro-categoria');

function mostrarCategoriasNoModal() {
  listaCategorias.replaceChildren();

  for (const categoria of categorias) {
    const linha = document.createElement('li');
    linha.classList.toggle('inativa', !categoria.ativa);

    const campo = document.createElement('input');
    campo.value = categoria.nome;
    campo.maxLength = 50;
    campo.setAttribute('aria-label', `Nome da categoria ${categoria.nome}`);

    const salvar = criarBotaoIcone('fas fa-save', 'btn-alerta', `Salvar o nome de ${categoria.nome}`, () =>
      salvarCategoria(categoria, { nome: campo.value.trim() }));

    const alternar = categoria.ativa
      ? criarBotaoIcone('fas fa-ban', 'btn-perigo', `Inativar ${categoria.nome}`, () =>
          salvarCategoria(categoria, { ativa: false }))
      : criarBotaoIcone('fas fa-check', 'btn-sucesso', `Reativar ${categoria.nome}`, () =>
          salvarCategoria(categoria, { ativa: true }));

    linha.append(campo, salvar, alternar);
    listaCategorias.append(linha);
  }
}

async function salvarCategoria(categoria, corpo) {
  erroCategoria.textContent = '';
  try {
    await api(`/cardapio/categorias/${categoria.id_categoria}`, { metodo: 'PUT', corpo });
    toast_sucesso(corpo.ativa === false
      ? `Categoria "${categoria.nome}" inativada: os itens dela saem do cardápio.`
      : `Categoria "${corpo.nome ?? categoria.nome}" atualizada.`);
    await carregar();
    mostrarCategoriasNoModal();
  } catch (e) {
    erroCategoria.textContent = e.message;
  }
}

formCategoria.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erroCategoria.textContent = '';
  const nome = campoNovaCat.value.trim();
  try {
    const nova = await api('/cardapio/categorias', { metodo: 'POST', corpo: { nome } });
    formCategoria.reset();
    toast_sucesso(`Categoria "${nome}" adicionada.`);
    categoriaAtual = nova.id_categoria;
    await carregar();
    mostrarCategoriasNoModal();
  } catch (e) {
    erroCategoria.textContent = e.message;
  }
});

document.getElementById('btn-fechar-categorias').addEventListener('click', () => dialogCategorias.close());

// --- Início --------------------------------------------------------

if (ehAdministrador) {
  document.getElementById('acoes-gestao').hidden = false;
  document.getElementById('btn-novo-item').addEventListener('click', abrirCadastro);
  document.getElementById('btn-categorias').addEventListener('click', () => {
    erroCategoria.textContent = '';
    mostrarCategoriasNoModal();
    dialogCategorias.showModal();
  });
}

await carregar();
