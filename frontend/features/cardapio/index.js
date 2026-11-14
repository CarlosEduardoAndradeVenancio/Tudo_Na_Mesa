// Tela de cardápio: consulta para todos (cards por categoria) e gestão para o administrador (HU02).
// CA02: só o administrador vê o "+ Novo item" e abre o modal ao clicar no card (o backend também confere).
// O administrador carrega /cardapio/gestao (inclui desativados); os demais, /cardapio (só ativos).
import { api } from '/assets/js/api.js';
import { confirmar } from '/assets/js/dialogo.js';
import { abrirTela } from '/assets/js/layout.js';
import { mostrarToast } from '/assets/js/toast.js';

const usuario = await abrirTela('cardapio');
const ehAdministrador = usuario.funcoes.includes('administrador');

const filtros = document.getElementById('filtros');
const lista = document.getElementById('lista-itens');
const modal = document.getElementById('modal-editar');
const form = document.getElementById('form-item');
const tituloModal = document.getElementById('modal-titulo');
const campoNome = document.getElementById('input-nome');
const campoDescricao = document.getElementById('input-descricao');
const campoPreco = document.getElementById('input-preco');
const grupoCategoria = document.getElementById('grupo-categoria');
const grupoAdicionais = document.getElementById('grupo-adicionais');
const msgErro = document.getElementById('msg-erro');
const botaoAtividade = document.getElementById('btn-atividade');

let itens = [];
let categorias = []; // [{ id_categoria, nome }]
let filtroAtual = null; // id_categoria
let itemSendoEditado = null; // null = cadastrando um novo item

function formatarPreco(valor) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * No protótipo "Adicionais" é só mais uma categoria; aqui todo item tem tipo produto ou adicional.
 * O tipo sai da categoria: quem está na categoria "Adicionais" é adicional, o resto é produto.
 */
function tipoDaCategoria(idCategoria) {
  const categoria = categorias.find((c) => c.id_categoria === idCategoria);
  const nome = (categoria?.nome ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return nome === 'adicionais' ? 'adicional' : 'produto';
}

// ---------- Carga ----------

async function carregar() {
  if (ehAdministrador) {
    ({ itens, categorias } = await api('/cardapio/gestao'));
  } else {
    ({ itens } = await api('/cardapio'));
    const vistas = new Map(itens.map((i) => [i.id_categoria, { id_categoria: i.id_categoria, nome: i.categoria }]));
    categorias = [...vistas.values()];
  }
  // Ordem de cadastro (Pizzas primeiro, Adicionais no fim), como os filtros do protótipo.
  categorias.sort((a, b) => a.id_categoria - b.id_categoria);

  if (!categorias.some((c) => c.id_categoria === filtroAtual)) {
    filtroAtual = categorias[0]?.id_categoria ?? null;
  }
  mostrarFiltros();
  mostrarItens();
}

// ---------- Lista ----------

function mostrarFiltros() {
  filtros.replaceChildren();
  for (const categoria of categorias) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = categoria.nome;
    botao.dataset.categoria = String(categoria.id_categoria);
    botao.classList.toggle('ativo', categoria.id_categoria === filtroAtual);
    botao.addEventListener('click', () => mudarFiltro(categoria.id_categoria));
    filtros.append(botao);
  }
}

function mudarFiltro(idCategoria) {
  filtroAtual = idCategoria;
  for (const botao of filtros.querySelectorAll('button')) {
    botao.classList.toggle('ativo', Number(botao.dataset.categoria) === idCategoria);
  }
  mostrarItens();
}

function mostrarItens() {
  lista.replaceChildren();

  const filtrados = itens
    .filter((item) => item.id_categoria === filtroAtual)
    // ativados primeiro, desativados no final da lista
    .sort((a, b) => Number(a.ativo === false) - Number(b.ativo === false));

  if (filtrados.length === 0) {
    const vazio = document.createElement('p');
    vazio.textContent = 'Nenhum item nesta categoria.';
    lista.append(vazio);
    return;
  }

  for (const item of filtrados) {
    const desativado = item.ativo === false;

    const card = document.createElement('div');
    card.className = 'card';
    if (desativado) card.classList.add('item-desativado');
    if (ehAdministrador) card.addEventListener('click', () => abrirModalEditar(item));

    const titulo = document.createElement('h2');
    titulo.textContent = item.nome;

    const descricao = document.createElement('p');
    descricao.textContent = item.descricao;

    const preco = document.createElement('p');
    preco.textContent = formatarPreco(item.preco);

    const selo = document.createElement('span');
    selo.className = `selo-status ${desativado ? 'selo-desativado' : 'selo-ativado'}`;
    selo.textContent = desativado ? 'Desativado' : 'Ativado';

    card.append(titulo, descricao, preco, selo);
    lista.append(card);
  }
}

// ---------- Modal ----------

function mostrarErro(texto) {
  msgErro.textContent = texto;
  msgErro.hidden = !texto;
}

function criarOpcao(tipo, nome, valor, id, texto, marcado) {
  const input = document.createElement('input');
  input.type = tipo;
  input.name = nome;
  input.value = valor;
  input.id = id;
  input.checked = marcado;

  const rotulo = document.createElement('label');
  rotulo.htmlFor = id;
  rotulo.textContent = texto;
  return [input, rotulo];
}

/** Um rádio por categoria do banco (no protótipo eram fixas). */
function preencherCategorias(selecionada) {
  grupoCategoria.replaceChildren(grupoCategoria.firstElementChild);
  for (const categoria of categorias) {
    const id = `radio-categoria-${categoria.id_categoria}`;
    const [radio, rotulo] = criarOpcao('radio', 'categoria', categoria.id_categoria, id, categoria.nome,
      categoria.id_categoria === selecionada);
    radio.addEventListener('change', atualizarAdicionais);
    grupoCategoria.append(radio, rotulo);
  }
}

function categoriaMarcada() {
  const radio = grupoCategoria.querySelector('input:checked');
  return radio ? Number(radio.value) : null;
}

/** Caixas com os adicionais ativos (e os já vinculados, mesmo desativados). */
function preencherAdicionais(marcados) {
  grupoAdicionais.replaceChildren(grupoAdicionais.firstElementChild);
  const opcoes = itens.filter((i) => i.tipo === 'adicional' && (i.ativo !== false || marcados.includes(i.id_item)));
  for (const adicional of opcoes) {
    const id = `caixa-adicional-${adicional.id_item}`;
    grupoAdicionais.append(...criarOpcao('checkbox', 'adicionais', adicional.id_item, id,
      `${adicional.nome} (${formatarPreco(adicional.preco)})`, marcados.includes(adicional.id_item)));
  }
  atualizarAdicionais();
}

/** Só produto aceita adicionais: a lista some quando a categoria escolhida é a de adicionais. */
function atualizarAdicionais() {
  const temOpcoes = grupoAdicionais.querySelector('input') !== null;
  grupoAdicionais.hidden = !temOpcoes || tipoDaCategoria(categoriaMarcada()) !== 'produto';
}

function limparFormulario(categoria, adicionais) {
  form.reset();
  preencherCategorias(categoria);
  preencherAdicionais(adicionais);
  mostrarErro('');
}

function abrirModalNovo() {
  itemSendoEditado = null;
  // Já deixa marcada a categoria do filtro que está aberto
  limparFormulario(filtroAtual, []);

  tituloModal.textContent = 'Novo Item';
  botaoAtividade.hidden = true;
  modal.classList.add('aberto');
}

function abrirModalEditar(item) {
  itemSendoEditado = item;
  limparFormulario(item.id_categoria, item.adicionais ?? []);

  tituloModal.textContent = 'Editar Item';
  campoNome.value = item.nome;
  campoDescricao.value = item.descricao;
  campoPreco.value = item.preco;

  // Ativado: botão vermelho Inativar; desativado: botão laranja Reativar.
  const ativo = item.ativo !== false;
  botaoAtividade.hidden = false;
  botaoAtividade.textContent = ativo ? 'Inativar' : 'Reativar';
  botaoAtividade.classList.toggle('btn-excluir', ativo);
  botaoAtividade.classList.toggle('btn-salvar', !ativo);
  modal.classList.add('aberto');
}

function fecharModal() {
  modal.classList.remove('aberto');
  itemSendoEditado = null;
}

async function salvarItem() {
  const nome = campoNome.value.trim();
  const descricao = campoDescricao.value.trim();
  const preco = campoPreco.value; // texto: o backend valida e não passa por float
  const idCategoria = categoriaMarcada();
  const tipo = tipoDaCategoria(idCategoria);
  const adicionais = tipo === 'produto'
    ? [...grupoAdicionais.querySelectorAll('input:checked')].map((c) => Number(c.value))
    : [];

  if (!nome) {
    mostrarErro('Informe o nome do item.');
    return;
  }
  if (preco === '' || Number(preco) < 0) {
    mostrarErro('Informe um preço válido.');
    return;
  }

  const corpo = { nome, descricao, preco, id_categoria: idCategoria, tipo };
  const editado = itemSendoEditado;

  try {
    let idItem;
    if (editado === null) {
      // O cadastro sempre cria ativado.
      ({ id_item: idItem } = await api('/cardapio/itens', { metodo: 'POST', corpo }));
    } else {
      idItem = editado.id_item;
      // Ao virar adicional, os vínculos saem antes: o backend recusa trocar o tipo com vínculos.
      if (tipo !== editado.tipo && (editado.adicionais ?? []).length > 0) {
        await api(`/cardapio/itens/${idItem}/adicionais`, { metodo: 'PUT', corpo: { adicionais: [] } });
      }
      // Sem "ativo": salvar mantém a situação; quem muda é o botão Inativar/Reativar.
      await api(`/cardapio/itens/${idItem}`, { metodo: 'PUT', corpo });
    }

    const anteriores = editado?.adicionais ?? [];
    if (tipo === 'produto' && JSON.stringify(adicionais) !== JSON.stringify(anteriores)) {
      await api(`/cardapio/itens/${idItem}/adicionais`, { metodo: 'PUT', corpo: { adicionais } });
    }
  } catch (e) {
    mostrarErro(e.message);
    if (editado === null) await carregar(); // o item pode ter sido criado antes de falhar nos adicionais
    return;
  }

  fecharModal();
  // Se o item foi para outra categoria, abre a aba dele para o usuário ver onde foi parar
  filtroAtual = idCategoria;
  await carregar();
}

async function alternarAtividade() {
  const item = itemSendoEditado;
  if (item === null) return;

  const ativo = item.ativo !== false;
  const confirmou = await confirmar({
    titulo: ativo ? 'Inativar item' : 'Reativar item',
    mensagem: ativo
      ? `"${item.nome}" sai do cardápio e não pode mais ser pedido.`
      : `"${item.nome}" volta para o cardápio.`,
    textoConfirmar: ativo ? 'Inativar' : 'Reativar',
    perigo: ativo,
    aoConfirmar: () => api(`/cardapio/itens/${item.id_item}`, { metodo: 'PUT', corpo: { ativo: !ativo } }),
  });
  if (!confirmou) return;

  fecharModal();
  mostrarToast(ativo ? 'Item inativado.' : 'Item reativado.', 'sucesso');
  await carregar();
}

if (ehAdministrador) {
  document.getElementById('acoes').hidden = false;
  document.getElementById('btn-novo').addEventListener('click', abrirModalNovo);
  document.getElementById('btn-cancelar').addEventListener('click', fecharModal);
  botaoAtividade.addEventListener('click', alternarAtividade);
  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    salvarItem();
  });
}

await carregar();
