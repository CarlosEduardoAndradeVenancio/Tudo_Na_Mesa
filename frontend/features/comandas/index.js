// Tela: comandas — visual dos protótipos com dados de exemplo.
// A abertura real da comanda é a HU04 (mesa + cliente) e a de balcão é a HU10; os pedidos são a HU05.
// Enquanto a API não existe, a lista e a criação vivem só na memória desta página.

import { abrirTela } from '/assets/js/layout.js';
import { toast_sucesso, toast_info } from '/assets/js/toast.js';
import { COMANDAS_EXEMPLO, MESAS_DISPONIVEIS } from './dados-exemplo.js';

await abrirTela('comandas'); // quem pode abrir: assets/js/navegacao.js

const lista         = document.getElementById('lista-comandas');
const formBusca     = document.getElementById('form-busca');
const campoBusca    = document.getElementById('busca-comanda');
const botaoNova     = document.getElementById('btn-nova-comanda');
const dialogNova    = document.getElementById('dialog-nova');
const formNova      = document.getElementById('form-nova-comanda');
const tipoNova      = document.getElementById('tipo-comanda');
const grupoMesa     = document.getElementById('grupo-mesa');
const campoMesa     = document.getElementById('mesa-comanda');
const campoCliente  = document.getElementById('cliente-comanda');
const numeroGerado  = document.getElementById('numero-gerado');
const mensagemNova  = document.getElementById('mensagem-form-comanda');
const botaoCancelar = document.getElementById('btn-cancelar-nova');

let comandas = COMANDAS_EXEMPLO.map((comanda) => ({ ...comanda }));
let numeroBuscado = null;

function proximoNumero() {
  return Math.max(100, ...comandas.map((comanda) => comanda.numero)) + 1;
}

// RN01/CA04: mesa primeiro e, dentro dela, o nome do cliente; balcão no fim.
function ordenar(listaDeComandas) {
  return [...listaDeComandas].sort((a, b) => {
    const mesaA = a.mesa ?? Number.MAX_SAFE_INTEGER;
    const mesaB = b.mesa ?? Number.MAX_SAFE_INTEGER;
    if (mesaA !== mesaB) return mesaA - mesaB;
    return a.cliente.localeCompare(b.cliente, 'pt-BR');
  });
}

function textoAtendimento(comanda) {
  return comanda.tipo === 'mesa' ? `Mesa ${comanda.mesa}` : 'Balcão';
}

function criarCartao(comanda) {
  const cartao = document.createElement('article');
  cartao.className = 'card card-comanda';

  const titulo = document.createElement('h2');
  titulo.textContent = `Comanda ${comanda.numero}`;

  const atendimento = document.createElement('p');
  atendimento.className = 'card-atendimento';
  atendimento.textContent = textoAtendimento(comanda);

  const cliente = document.createElement('p');
  cliente.className = 'card-cliente';
  cliente.textContent = comanda.cliente;

  const selo = document.createElement('span');
  selo.className = 'selo selo-sucesso';
  selo.textContent = 'Aberta';

  const acoes = document.createElement('div');
  acoes.className = 'card-acoes';

  const verPedidos = document.createElement('button');
  verPedidos.type = 'button';
  verPedidos.className = 'btn btn-secundario';
  verPedidos.textContent = 'Ver pedidos';
  verPedidos.addEventListener('click', () => {
    toast_info('Os pedidos da comanda fazem parte da HU05 e ainda não estão implementados.');
  });

  acoes.append(verPedidos);
  cartao.append(titulo, atendimento, cliente, selo, acoes);
  return cartao;
}

function mostrarComandas(listaDeComandas) {
  lista.replaceChildren();

  if (listaDeComandas.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia';
    vazio.textContent = numeroBuscado === null
      ? 'Nenhuma comanda aberta.'
      : `Nenhuma comanda encontrada com o número ${numeroBuscado}.`;
    lista.append(vazio);
    return;
  }

  for (const comanda of ordenar(listaDeComandas)) {
    lista.append(criarCartao(comanda));
  }
}

// ===== Busca pelo número (o número é gerado pelo sistema, por isso a busca é exata) =====
formBusca.addEventListener('submit', (evento) => {
  evento.preventDefault();

  const valor = campoBusca.value.trim();
  if (valor === '') {
    numeroBuscado = null;
    mostrarComandas(comandas);
    return;
  }

  numeroBuscado = Number(valor);
  mostrarComandas(comandas.filter((comanda) => comanda.numero === numeroBuscado));
});

campoBusca.addEventListener('input', () => {
  if (campoBusca.value.trim() === '' && numeroBuscado !== null) {
    numeroBuscado = null;
    mostrarComandas(comandas);
  }
});

// ===== Nova comanda =====
function atualizarGrupoMesa() {
  const ehMesa = tipoNova.value === 'mesa';
  grupoMesa.hidden = !ehMesa;
  campoMesa.required = ehMesa;
  if (!ehMesa) campoMesa.value = '';
}

function abrirNovaComanda() {
  formNova.reset();
  mensagemNova.textContent = '';
  numeroGerado.textContent = `A comanda receberá o número ${proximoNumero()} automaticamente.`;
  atualizarGrupoMesa();
  dialogNova.showModal();
  campoCliente.focus();
}

tipoNova.addEventListener('change', atualizarGrupoMesa);

botaoNova.addEventListener('click', abrirNovaComanda);

botaoCancelar.addEventListener('click', () => {
  dialogNova.close();
  formNova.reset();
  mensagemNova.textContent = '';
});

formNova.addEventListener('submit', (evento) => {
  evento.preventDefault();
  mensagemNova.textContent = '';

  const tipo = tipoNova.value;
  const cliente = campoCliente.value.trim();
  const mesa = tipo === 'mesa' ? Number(campoMesa.value) : null;

  if (!cliente) {
    mensagemNova.textContent = 'Informe o nome do cliente.';
    return;
  }

  if (tipo === 'mesa' && (!Number.isInteger(mesa) || mesa < 1)) {
    mensagemNova.textContent = 'Selecione a mesa da comanda.';
    return;
  }

  const numero = proximoNumero();
  comandas.push({ numero, tipo, mesa, cliente, situacao: 'aberta' });

  dialogNova.close();
  formNova.reset();
  mensagemNova.textContent = '';
  campoBusca.value = '';
  numeroBuscado = null;
  mostrarComandas(comandas);

  toast_sucesso(`Comanda ${numero} criada com dados de exemplo — a gravação real entra com a HU04.`);
});

// ===== Início =====
for (const numero of MESAS_DISPONIVEIS) {
  const opcao = document.createElement('option');
  opcao.value = String(numero);
  opcao.textContent = `Mesa ${numero}`;
  campoMesa.append(opcao);
}

atualizarGrupoMesa();
mostrarComandas(comandas);
