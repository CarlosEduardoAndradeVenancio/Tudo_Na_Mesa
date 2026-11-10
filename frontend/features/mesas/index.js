// Tela de mesas: situação das mesas (RF10) e cadastro/edição/inativação pelo administrador (HU13).
// A situação vem pronta do backend (vw_situacao_mesas: ocupada = comanda aberta); a tela nunca a grava.
// Garçom e caixa só consultam: o modal da mesa mostra o status sem salvar.
// As reservas (HU03) ainda não têm backend: o filtro "Reservas" mostra as mesas que a view já
// calcula como reservadas, e o filtro por data e o "+ Nova Reserva" do protótipo entram com a HU03.
// Atualiza sozinha a cada 3 s (ADR 0006).
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarPolling } from '/assets/js/polling.js';

const usuario = await abrirTela('mesas');
const ehAdministrador = usuario.funcoes.includes('administrador');

const SITUACOES = {
  livre: 'Mesa livre',
  ocupada: 'Mesa ocupada',
  reservada: 'Reserva',
  inativa: 'Mesa inativa',
};

const container = document.getElementById('lista-mesas');
const modalEditar = document.getElementById('modal-editar');
const formEditar = document.getElementById('form-editar');
const selectStatus = document.getElementById('select-status');
const campoNumeroEditar = document.getElementById('editar-numero');
const campoCapacidadeEditar = document.getElementById('editar-capacidade');
const botaoCancelarEditar = document.getElementById('btn-cancelar-editar');
const botaoSalvarEditar = document.getElementById('btn-salvar-editar');
const modalNovo = document.getElementById('modal-novo');
const formNovo = document.getElementById('form-novo');

let mesas = [];
let filtroAtual = 'reservada';
let mesaSendoEditada = null;

const tresDigitos = (n) => String(n).padStart(3, '0');

function mostrarErro(id, texto) {
  const p = document.getElementById(id);
  p.textContent = texto;
  p.hidden = !texto;
}

// ===== Lista =====

function mostrarMesas() {
  container.replaceChildren(...mesas
    .filter((mesa) => mesa.situacao === filtroAtual)
    .map((mesa) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.addEventListener('click', () => abrirModal(mesa));

      const titulo = document.createElement('h2');
      titulo.textContent = tresDigitos(mesa.numero);
      card.append(titulo);
      return card;
    }));
}

async function carregarMesas() {
  ({ mesas } = await api('/mesas'));
  mostrarMesas();
}

for (const botao of document.querySelectorAll('.filtros button')) {
  botao.addEventListener('click', () => {
    filtroAtual = botao.dataset.filtro;
    for (const outro of document.querySelectorAll('.filtros button')) {
      outro.classList.toggle('ativo', outro === botao);
    }
    mostrarMesas();
  });
}

// ===== Modal da mesa =====

function preencherStatus(opcoes, valor) {
  selectStatus.replaceChildren(...opcoes.map(([chave, texto]) => {
    const opcao = document.createElement('option');
    opcao.value = chave;
    opcao.textContent = texto;
    return opcao;
  }));
  selectStatus.value = valor;
}

function abrirModal(mesa) {
  mesaSendoEditada = mesa;
  document.getElementById('modal-titulo').textContent = `Mesa ${tresDigitos(mesa.numero)}`;
  mostrarErro('msg-erro-editar', '');

  if (ehAdministrador) {
    // O administrador edita a mesa e a ativa/inativa (HU13); livre/ocupada não se escolhe.
    campoNumeroEditar.value = mesa.numero;
    campoCapacidadeEditar.value = mesa.capacidade;
    preencherStatus([['ativa', 'Ativa'], ['inativa', 'Inativa']], mesa.situacao === 'inativa' ? 'inativa' : 'ativa');
  } else {
    preencherStatus(Object.entries(SITUACOES), mesa.situacao);
  }

  modalEditar.classList.add('aberto');
}

function fecharModal() {
  modalEditar.classList.remove('aberto');
  mesaSendoEditada = null;
}

formEditar.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!ehAdministrador || mesaSendoEditada === null) return;

  try {
    await api(`/mesas/${mesaSendoEditada.id_mesa}`, {
      metodo: 'PUT',
      corpo: {
        numero: campoNumeroEditar.value,
        capacidade: campoCapacidadeEditar.value,
        ativa: selectStatus.value === 'ativa',
      },
    });
  } catch (e) {
    mostrarErro('msg-erro-editar', e.message); // ex.: mesa ocupada não pode ser inativada
    return;
  }

  fecharModal();
  await carregarMesas();
});

botaoCancelarEditar.addEventListener('click', fecharModal);

// ===== Modal Nova Mesa (administrador) =====

function abrirModalNovo() {
  formNovo.reset();
  mostrarErro('msg-erro-novo', '');
  modalNovo.classList.add('aberto');
}

function fecharModalNovo() {
  modalNovo.classList.remove('aberto');
}

formNovo.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const numero = parseInt(document.getElementById('input-numero').value, 10);
  if (Number.isNaN(numero) || numero < 1) {
    mostrarErro('msg-erro-novo', 'Informe um número de mesa válido, maior que zero.');
    return;
  }

  try {
    await api('/mesas', {
      metodo: 'POST',
      corpo: { numero, capacidade: document.getElementById('input-capacidade').value },
    });
  } catch (e) {
    mostrarErro('msg-erro-novo', e.message); // ex.: "Já existe uma mesa com o número 3."
    return;
  }

  fecharModalNovo();
  await carregarMesas();
});

document.getElementById('btn-cancelar-novo').addEventListener('click', fecharModalNovo);

// Clique fora do modal fecha (como no protótipo)
for (const overlay of document.querySelectorAll('.modal-overlay')) {
  overlay.addEventListener('click', (evento) => {
    if (evento.target === evento.currentTarget) overlay.classList.remove('aberto');
  });
}

// ===== Início =====

if (ehAdministrador) {
  document.getElementById('btn-nova-mesa').hidden = false;
  document.getElementById('btn-nova-mesa').addEventListener('click', abrirModalNovo);
  document.getElementById('filtro-inativas').hidden = false;
} else {
  // Garçom e caixa só consultam: sem campos de edição, status travado e só "Fechar".
  for (const grupo of document.querySelectorAll('.so-administrador')) grupo.hidden = true;
  selectStatus.disabled = true;
  botaoSalvarEditar.hidden = true;
  botaoCancelarEditar.textContent = 'Fechar';
}

iniciarPolling(carregarMesas, 3000);
