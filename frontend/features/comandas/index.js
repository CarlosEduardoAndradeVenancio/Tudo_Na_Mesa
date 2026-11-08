// Tela: comandas — comandas abertas (RN01/CA04: mesa e cliente; balcão no fim, a ordem vem do backend)
// e abertura de comanda de mesa (HU04) ou de balcão/retirada (HU10, só caixa).
// A mesa fica "ocupada" sozinha: vw_situacao_mesas olha as comandas abertas.
// Clicar numa comanda abre o detalhe em /features/pedidos/?comanda=<número>.

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarPolling } from '/assets/js/polling.js';
import { toast_erro, toast_sucesso } from '/assets/js/toast.js';

const usuario = await abrirTela('comandas'); // quem pode abrir: assets/js/navegacao.js
const podeAbrirBalcao = usuario.funcoes.some((f) => f === 'caixa' || f === 'administrador');

const ROTULO_SITUACAO = { livre: 'livre', reservada: 'reservada', ocupada: 'ocupada' };

const lista         = document.getElementById('lista-comandas');
const formBusca     = document.getElementById('form-busca');
const campoBusca    = document.getElementById('busca-comanda');
const dialogNova    = document.getElementById('dialog-nova');
const formNova      = document.getElementById('form-nova-comanda');
const grupoTipo     = document.getElementById('grupo-tipo');
const campoTipo     = document.getElementById('tipo-comanda');
const grupoMesa     = document.getElementById('grupo-mesa');
const campoMesa     = document.getElementById('mesa-comanda');
const campoCliente  = document.getElementById('cliente-comanda');
const mensagemNova  = document.getElementById('mensagem-form-comanda');
const botaoCriar    = document.getElementById('btn-criar-comanda');

let comandas = [];
let numeroBuscado = null;

const tresDigitos = (n) => String(n).padStart(3, '0');
const urlDetalhe = (id) => `/features/pedidos/?comanda=${id}`;

// --- Lista ---------------------------------------------------------

function criarCartao(comanda) {
  const cartao = document.createElement('a');
  cartao.className = 'card card-comanda';
  cartao.href = urlDetalhe(comanda.id_comanda);

  const titulo = document.createElement('h2');
  titulo.textContent = `Comanda ${tresDigitos(comanda.id_comanda)}`;

  const atendimento = document.createElement('p');
  atendimento.className = 'card-atendimento';
  atendimento.textContent = comanda.tipo === 'mesa' ? `Mesa ${tresDigitos(comanda.numero_mesa)}` : 'Balcão';

  const cliente = document.createElement('p');
  cliente.className = 'card-cliente';
  cliente.textContent = comanda.nome_cliente;

  cartao.append(titulo, atendimento, cliente);

  // CA09: identificação visual clara das comandas de balcão/retirada.
  if (comanda.tipo === 'retirada') {
    const selo = document.createElement('span');
    selo.className = 'selo selo-info';
    selo.textContent = 'Balcão / retirada';
    cartao.append(selo);
  }

  return cartao;
}

function mostrarComandas() {
  const visiveis = numeroBuscado === null
    ? comandas
    : comandas.filter((c) => c.id_comanda === numeroBuscado);

  if (visiveis.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia';
    vazio.textContent = numeroBuscado === null
      ? 'Nenhuma comanda aberta.'
      : `Nenhuma comanda aberta com o número ${numeroBuscado}.`;
    lista.replaceChildren(vazio);
    return;
  }

  lista.replaceChildren(...visiveis.map(criarCartao));
}

async function carregarComandas() {
  ({ comandas } = await api('/comandas?status=aberta'));
  mostrarComandas();
}

// --- Busca pelo número (gerado pelo sistema, por isso a busca é exata) ---

formBusca.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const valor = campoBusca.value.trim();
  numeroBuscado = valor === '' ? null : Number(valor);
  mostrarComandas();
});

campoBusca.addEventListener('input', () => {
  if (campoBusca.value.trim() === '' && numeroBuscado !== null) {
    numeroBuscado = null;
    mostrarComandas();
  }
});

// --- Nova comanda --------------------------------------------------

async function carregarMesas() {
  const { mesas } = await api('/mesas');
  const ativas = mesas.filter((m) => m.situacao !== 'inativa');

  const vazia = document.createElement('option');
  vazia.value = '';
  vazia.textContent = ativas.length ? 'Escolha a mesa' : 'Nenhuma mesa ativa';

  // RN04: mesa ocupada pode receber outra comanda (uma por pessoa); a situação só informa.
  const opcoes = ativas.map((mesa) => {
    const opcao = document.createElement('option');
    opcao.value = String(mesa.id_mesa);
    opcao.textContent = `Mesa ${tresDigitos(mesa.numero)} · ${ROTULO_SITUACAO[mesa.situacao]} · ${mesa.capacidade} lugares`;
    return opcao;
  });

  campoMesa.replaceChildren(vazia, ...opcoes);
}

function atualizarTipo() {
  const ehMesa = campoTipo.value === 'mesa';
  grupoMesa.hidden = !ehMesa;
  campoMesa.required = ehMesa;
}

async function abrirNovaComanda() {
  formNova.reset();
  mensagemNova.textContent = '';
  botaoCriar.disabled = false;
  try {
    await carregarMesas();
  } catch (e) {
    toast_erro(e.message);
    return;
  }
  atualizarTipo();
  dialogNova.showModal();
}

campoTipo.addEventListener('change', atualizarTipo);
document.getElementById('btn-nova-comanda').addEventListener('click', abrirNovaComanda);
document.getElementById('btn-cancelar-nova').addEventListener('click', () => dialogNova.close());

formNova.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mensagemNova.textContent = '';
  botaoCriar.disabled = true;

  const nome_cliente = campoCliente.value.trim();
  const ehMesa = campoTipo.value === 'mesa';

  try {
    const comanda = ehMesa
      ? await api('/comandas', { metodo: 'POST', corpo: { id_mesa: Number(campoMesa.value), nome_cliente } })
      : await api('/comandas/retirada', { metodo: 'POST', corpo: { nome_cliente } });

    toast_sucesso(`Comanda ${tresDigitos(comanda.id_comanda)} aberta.`);
    location.href = urlDetalhe(comanda.id_comanda); // "Criar e abrir", como no protótipo
  } catch (e) {
    mensagemNova.textContent = e.message;
    botaoCriar.disabled = false;
  }
});

// --- Início --------------------------------------------------------

if (podeAbrirBalcao) grupoTipo.hidden = false;

iniciarPolling(carregarComandas, 3000);
