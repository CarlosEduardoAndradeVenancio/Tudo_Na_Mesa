// Tela: mesas — situação das mesas (RF10) e cadastro/inativação pelo administrador (HU13).
// A situação vem pronta do backend (vw_situacao_mesas); a tela nunca a grava.
// Atualiza sozinha a cada 3 s (polling, ADR 0006).
// As reservas (HU03) também serão feitas por esta tela, só para o caixa, chamando /reservas.

import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarPolling } from '/assets/js/polling.js';
import { toast_erro, toast_sucesso } from '/assets/js/toast.js';

const usuario = await abrirTela('mesas'); // quem pode abrir: assets/js/navegacao.js
const ehAdministrador = usuario.funcoes.includes('administrador');

const ROTULOS_SITUACAO = {
  livre:     { texto: 'Livre',     classe: 'selo-sucesso' },
  reservada: { texto: 'Reservada', classe: 'selo-info' },
  ocupada:   { texto: 'Ocupada',   classe: 'selo-alerta' },
  inativa:   { texto: 'Inativa',   classe: 'selo-neutro' },
};

const MENSAGEM_VAZIA = {
  livre:     'Nenhuma mesa livre no momento.',
  reservada: 'Nenhuma mesa reservada no momento.',
  ocupada:   'Nenhuma mesa ocupada no momento.',
  inativa:   'Nenhuma mesa inativa.',
};

const lista   = document.getElementById('lista-mesas');
const filtros = document.getElementById('filtros-mesas');

const dialog       = document.getElementById('dialog-mesa');
const form         = document.getElementById('form-mesa');
const titulo       = document.getElementById('dialog-mesa-titulo');
const campoNumero  = document.getElementById('mesa-numero');
const campoCapac   = document.getElementById('mesa-capacidade');
const campoAtiva   = document.getElementById('mesa-ativa');
const grupoAtiva   = document.getElementById('grupo-ativa');
const erroMesa     = document.getElementById('erro-mesa');
const botaoSalvar  = document.getElementById('btn-salvar-mesa');

let mesas = [];
let filtroAtual = 'livre';
let mesaEmEdicao = null; // null = cadastro

function criarCartao(mesa) {
  const cartao = document.createElement('article');
  cartao.className = 'card card-mesa';

  const numero = document.createElement('h2');
  numero.textContent = String(mesa.numero).padStart(3, '0');

  const capacidade = document.createElement('p');
  capacidade.className = 'card-capacidade';
  capacidade.textContent = `${mesa.capacidade} ${mesa.capacidade === 1 ? 'lugar' : 'lugares'}`;

  const rotulo = ROTULOS_SITUACAO[mesa.situacao] ?? { texto: mesa.situacao, classe: 'selo-neutro' };
  const selo = document.createElement('span');
  selo.className = `selo ${rotulo.classe}`;
  selo.textContent = rotulo.texto;

  cartao.append(numero, capacidade, selo);

  if (ehAdministrador) {
    const editar = document.createElement('button');
    editar.type = 'button';
    editar.className = 'btn btn-secundario btn-redondo btn-editar-mesa';
    editar.title = 'Editar ou inativar a mesa';
    editar.setAttribute('aria-label', `Editar a mesa ${mesa.numero}`);
    const icone = document.createElement('i');
    icone.className = 'fas fa-edit';
    icone.setAttribute('aria-hidden', 'true');
    editar.append(icone);
    editar.addEventListener('click', () => abrirEdicao(mesa));
    cartao.append(editar);
  }

  return cartao;
}

function mostrarMesas() {
  const filtradas = mesas.filter((mesa) => mesa.situacao === filtroAtual);

  if (filtradas.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'lista-vazia';
    vazio.textContent = MENSAGEM_VAZIA[filtroAtual];
    lista.replaceChildren(vazio);
    return;
  }

  lista.replaceChildren(...filtradas.map(criarCartao));
}

async function carregarMesas() {
  ({ mesas } = await api('/mesas'));
  mostrarMesas();
}

for (const botao of filtros.querySelectorAll('button')) {
  botao.addEventListener('click', () => {
    filtroAtual = botao.dataset.filtro;
    for (const outro of filtros.querySelectorAll('button')) {
      outro.classList.toggle('ativo', outro === botao);
    }
    mostrarMesas();
  });
}

// --- Cadastro e edição (HU13, só administrador; o backend também confere) ---

function abrirCadastro() {
  mesaEmEdicao = null;
  form.reset();
  titulo.textContent = 'Nova mesa';
  botaoSalvar.textContent = 'Cadastrar mesa';
  grupoAtiva.hidden = true;
  erroMesa.textContent = '';
  dialog.showModal();
}

function abrirEdicao(mesa) {
  mesaEmEdicao = mesa;
  titulo.textContent = `Editar mesa ${mesa.numero}`;
  botaoSalvar.textContent = 'Salvar alterações';
  campoNumero.value = mesa.numero;
  campoCapac.value = mesa.capacidade;
  campoAtiva.checked = mesa.situacao !== 'inativa';
  grupoAtiva.hidden = false;
  erroMesa.textContent = '';
  dialog.showModal();
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erroMesa.textContent = '';
  botaoSalvar.disabled = true;

  const corpo = {
    numero: Number(campoNumero.value),
    capacidade: Number(campoCapac.value),
  };

  try {
    if (mesaEmEdicao === null) {
      await api('/mesas', { metodo: 'POST', corpo });
      toast_sucesso(`Mesa ${corpo.numero} cadastrada.`);
    } else {
      corpo.ativa = campoAtiva.checked;
      await api(`/mesas/${mesaEmEdicao.id_mesa}`, { metodo: 'PUT', corpo });
      toast_sucesso(`Mesa ${corpo.numero} atualizada.`);
    }
    dialog.close();
    await carregarMesas();
  } catch (e) {
    erroMesa.textContent = e.message;
    toast_erro(e.message);
  } finally {
    botaoSalvar.disabled = false;
  }
});

document.getElementById('btn-cancelar-mesa').addEventListener('click', () => dialog.close());

if (ehAdministrador) {
  const botaoNova = document.getElementById('btn-nova-mesa');
  botaoNova.hidden = false;
  botaoNova.addEventListener('click', abrirCadastro);
  filtros.querySelector('[data-filtro="inativa"]').hidden = false;
}

iniciarPolling(carregarMesas, 3000);
