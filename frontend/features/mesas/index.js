// Tela de mesas, como no protótipo (branch frontend, mesas/mesas.html): filtro de data, abas
// livres / reservas / ocupadas, card com o número (e cliente + horário nas reservas) e modal com o status.
// Adaptações às regras:
// - A situação vem do backend (vw_situacao_mesas): ocupada = comanda aberta. Por isso "Mesa ocupada"
//   abre uma comanda para o cliente (com o número físico da comanda), e a mesa só volta a livre
//   quando a conta é paga ou a comanda é cancelada (ADR 0004).
// - RN07: de 1 hora antes do início até o fim da reserva, a mesa só recebe as pessoas da reserva.
//   Ocupar a partir do status "Reserva" já é a reserva chegando; nos outros casos a tela pergunta.
// - Reservas (HU03): só caixa e administrador registram e excluem (RN05). Uma reserva pode ter várias
//   mesas (grupos grandes), e as pessoas cabem na soma das capacidades. Na data escolhida, mesa com
//   reserva aparece em "Reservas", com um card por reserva (duas reservas na mesma mesa = dois cards);
//   trocar o status de uma mesa reservada para livre exclui aquela reserva (desistência), como o
//   protótipo fazia. O garçom não vê a data: vê as mesas que a view marca agora como reservadas, com
//   cliente e horário das reservas de hoje, mas os cards são só consulta (sem modal): a mesa fica
//   ocupada quando ele abre a comanda.
// - O administrador também edita número, capacidade e ativa/inativa (HU13) e tem a aba "Mesas inativas".
// Atualiza sozinha a cada 3 s (ADR 0006).
import { api } from '/assets/js/api.js';
import { ativarDataBr, ativarHoraBr } from '/assets/js/data-br.js';
import { confirmar } from '/assets/js/dialogo.js';
import { abrirTela } from '/assets/js/layout.js';
import { enviarComReserva } from '/assets/js/mesa-reservada.js';
import { iniciarPolling } from '/assets/js/polling.js';
import { mostrarToast } from '/assets/js/toast.js';

const usuario = await abrirTela('mesas');
const ehAdministrador = usuario.funcoes.includes('administrador');
const podeReservar = ehAdministrador || usuario.funcoes.includes('caixa');

const container = document.getElementById('lista-mesas');
// Datas em dd/mm/aaaa e horas em 24 h, qualquer que seja o idioma do navegador (data-br.js).
const filtroData = ativarDataBr(document.getElementById('filtro-data'), {
  restaurar: true,
  aoMudar: () => carregarMesas().catch((e) => mostrarToast(e.message)),
});
filtroData.hidden = true;

let mesas = [];
let reservasPorMesa = new Map(); // id_mesa -> reservas da data escolhida
let filtroAtual = 'reservada';
let hoje = '';

const tresDigitos = (n) => String(n).padStart(3, '0');
const hora = (dataHora) => dataHora.slice(11, 16); // "2026-11-10T20:00:00" -> "20:00"
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** [{numero: 4}, {numero: 6}] -> "004 e 006". */
function listarMesas(mesasDaReserva) {
  const numeros = mesasDaReserva.map((m) => tresDigitos(m.numero));
  return numeros.length > 1 ? `${numeros.slice(0, -1).join(', ')} e ${numeros.at(-1)}` : numeros[0];
}

function mostrarErro(id, texto) {
  const p = document.getElementById(id);
  p.textContent = texto;
  p.hidden = !texto;
}

/**
 * Situação da mesa na data escolhida. Hoje: ocupada (comanda aberta) > reservada (reserva no dia) > livre.
 * Outro dia: reservada se tem reserva naquele dia, senão livre (ninguém ocupa a mesa no futuro).
 */
function situacaoNoDia(mesa) {
  if (mesa.situacao === 'inativa') return 'inativa';
  if (!podeReservar) return mesa.situacao;
  const ehHoje = filtroData.ultimoValido === hoje;
  if (ehHoje && mesa.situacao === 'ocupada') return 'ocupada';
  if (reservasPorMesa.has(mesa.id_mesa)) return 'reservada';
  return 'livre';
}

// ===== Lista =====

/** Card da mesa; na aba "Reservas", um card por reserva (`reserva`), para o texto caber no card. */
function criarCard(mesa, reserva = null) {
  const card = document.createElement('div');
  card.className = 'card';
  // O garçom só consulta: a mesa fica ocupada ao abrir a comanda (tela Comandas), sem modal aqui.
  if (podeReservar) {
    card.addEventListener('click', () => abrirModal(mesa, reserva));
  } else {
    card.classList.add('card-leitura');
  }

  const numero = document.createElement('h2');
  numero.textContent = tresDigitos(mesa.numero);
  card.append(numero);

  // Nas reservas: cliente em negrito e o horário embaixo, como no protótipo.
  if (reserva) {
    const cliente = document.createElement('p');
    const nome = document.createElement('strong');
    nome.textContent = reserva.nome_cliente;
    cliente.append(nome);
    const horario = document.createElement('p');
    horario.className = 'info-reserva';
    horario.textContent = `${hora(reserva.inicio_em)}h - ${hora(reserva.fim_em)}h`;
    card.append(cliente, horario);
    const outras = reserva.mesas.filter((outra) => outra.id_mesa !== mesa.id_mesa);
    if (outras.length) {
      const junto = document.createElement('p');
      junto.className = 'info-reserva';
      junto.textContent = `Junto com ${listarMesas(outras)}`;
      card.append(junto);
    }
  } else {
    // Nas outras abas, no lugar do cliente: a capacidade, no mesmo estilo ("4 lugares").
    const lugares = document.createElement('p');
    const texto = document.createElement('strong');
    texto.textContent = `${mesa.capacidade} ${mesa.capacidade === 1 ? 'lugar' : 'lugares'}`;
    lugares.append(texto);
    card.append(lugares);
  }
  return card;
}

function mostrarMesas() {
  container.replaceChildren(...mesas
    .filter((mesa) => situacaoNoDia(mesa) === filtroAtual)
    .flatMap((mesa) => {
      const reservas = filtroAtual === 'reservada' ? reservasPorMesa.get(mesa.id_mesa) ?? [] : [];
      // Mesa reservada pela view sem reserva na lista (não deve acontecer): mostra só o card da mesa.
      return reservas.length ? reservas.map((reserva) => criarCard(mesa, reserva)) : [criarCard(mesa)];
    }));
}

async function carregarMesas() {
  const [dadosMesas, dadosReservas] = await Promise.all([
    api('/mesas'),
    // O garçom não escolhe a data: sem "?data=", o backend devolve as reservas de hoje.
    api(`/reservas${podeReservar && filtroData.ultimoValido ? `?data=${filtroData.ultimoValido}` : ''}`),
  ]);
  mesas = dadosMesas.mesas;
  const porMesa = new Map();
  // Uma reserva com várias mesas aparece em cada uma delas.
  for (const reserva of dadosReservas.reservas) {
    for (const { id_mesa: idMesa } of reserva.mesas) {
      if (!porMesa.has(idMesa)) porMesa.set(idMesa, []);
      porMesa.get(idMesa).push(reserva);
    }
  }
  reservasPorMesa = porMesa;
  if (podeReservar && !hoje) {
    // Primeira carga: o backend responde com o dia de hoje (fuso America/Sao_Paulo).
    hoje = dadosReservas.data;
    filtroData.min = hoje;
    filtroData.definir(hoje);
  }
  mostrarMesas();
}

for (const botao of document.querySelectorAll('.filtros button[data-filtro]')) {
  botao.addEventListener('click', () => {
    filtroAtual = botao.dataset.filtro;
    for (const outro of document.querySelectorAll('.filtros button[data-filtro]')) {
      outro.classList.toggle('ativo', outro === botao);
    }
    mostrarMesas();
  });
}


// ===== Modal da mesa =====

const modalEditar = document.getElementById('modal-editar');
const formEditar = document.getElementById('form-editar');
const campoNumeroEditar = document.getElementById('editar-numero');
const campoCapacidadeEditar = document.getElementById('editar-capacidade');
const selectAtiva = document.getElementById('editar-ativa');
const grupoStatus = document.getElementById('grupo-status');
const selectStatus = document.getElementById('select-status');
const grupoCliente = document.getElementById('grupo-cliente');
const campoCliente = document.getElementById('input-cliente');
const grupoNumeroComanda = document.getElementById('grupo-numero-comanda');
const campoNumeroComanda = document.getElementById('input-numero-comanda');
const botaoSalvarEditar = document.getElementById('btn-salvar-editar');

let mesaSendoEditada = null;
let statusOriginal = 'livre';
let reservaAberta = null;

/** O select ganha a opção "Reserva" só quando a mesa está reservada (como no protótipo). */
function prepararOpcaoReserva(temReserva) {
  selectStatus.querySelector('option[value="reserva"]')?.remove();
  if (temReserva) {
    const opcao = document.createElement('option');
    opcao.value = 'reserva';
    opcao.textContent = 'Reserva';
    selectStatus.append(opcao);
  }
}

/** Reserva: mostra o responsável (só leitura). Ocupar: pede o nome do cliente da comanda. */
function verificarStatus() {
  const valor = selectStatus.value;
  const ocupar = valor === 'ocupada' && statusOriginal !== 'ocupada';
  grupoCliente.hidden = valor === 'reserva' ? !reservaAberta : !ocupar;
  campoCliente.readOnly = valor === 'reserva';
  campoCliente.value = reservaAberta?.nome_cliente ?? '';
  grupoNumeroComanda.hidden = !ocupar;
  campoNumeroComanda.required = ocupar;
}

/** `reserva`: a reserva do card clicado (aba "Reservas"); é ela que o status "Reserva" mostra e exclui. */
function abrirModal(mesa, reserva = null) {
  mesaSendoEditada = mesa;
  formEditar.reset();
  document.getElementById('modal-titulo').textContent = `Mesa ${tresDigitos(mesa.numero)}`;
  mostrarErro('msg-erro-editar', '');

  if (ehAdministrador) {
    campoNumeroEditar.value = mesa.numero;
    campoCapacidadeEditar.value = mesa.capacidade;
    selectAtiva.value = mesa.situacao === 'inativa' ? 'inativa' : 'ativa';
  }

  const situacao = situacaoNoDia(mesa);
  reservaAberta = situacao === 'reservada' ? reserva : null;
  statusOriginal = situacao === 'reservada' ? 'reserva' : situacao;

  grupoStatus.hidden = situacao === 'inativa';
  prepararOpcaoReserva(situacao === 'reservada');
  if (situacao !== 'inativa') selectStatus.value = statusOriginal;
  verificarStatus();

  modalEditar.classList.add('aberto');
}

function fecharModal() {
  modalEditar.classList.remove('aberto');
  mesaSendoEditada = null;
}

selectStatus.addEventListener('change', verificarStatus);

/** O que salvar no status: nada, ocupar (abrir comanda) ou excluir a reserva (desistência). Erro em texto. */
function acaoDoStatus(mesa) {
  if (mesa.situacao === 'inativa') return { acao: null };
  const novo = selectStatus.value;
  if (novo === statusOriginal) return { acao: null };

  if (novo === 'ocupada') {
    if (podeReservar && filtroData.ultimoValido !== hoje) return { erro: 'Só é possível ocupar a mesa no dia de hoje.' };
    const cliente = campoCliente.value.trim();
    if (!cliente) return { erro: 'Informe o nome do cliente para ocupar a mesa.' };
    const numero = Number(campoNumeroComanda.value);
    if (!Number.isInteger(numero) || numero < 1 || numero > 65535) {
      return { erro: 'Informe o número da comanda (de 1 a 65535).' };
    }
    // Ocupar a partir do status "Reserva" = as pessoas da reserva chegaram (RN07).
    return { acao: 'ocupar', cliente, numero, daReserva: statusOriginal === 'reserva' };
  }
  if (statusOriginal === 'ocupada') {
    return { erro: 'A mesa fica livre quando a conta das comandas abertas for paga.' };
  }
  if (statusOriginal === 'reserva' && novo === 'livre') {
    if (!reservaAberta) return { erro: 'Só o caixa pode excluir reservas.' };
    return { acao: 'excluir-reserva' };
  }
  return { acao: null };
}

formEditar.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const mesa = mesaSendoEditada;
  if (mesa === null) return;
  mostrarErro('msg-erro-editar', '');

  const status = acaoDoStatus(mesa);
  if (status.erro) {
    mostrarErro('msg-erro-editar', status.erro);
    return;
  }
  if (status.acao === 'excluir-reserva' && !(await confirmar({
    titulo: 'Excluir reserva',
    mensagem: reservaAberta.mesas.length > 1
      ? `A reserva de ${reservaAberta.nome_cliente} (${hora(reservaAberta.inicio_em)}h - ${hora(reservaAberta.fim_em)}h) será excluída e as mesas ${listarMesas(reservaAberta.mesas)} ficam livres.`
      : `A reserva de ${reservaAberta.nome_cliente} (${hora(reservaAberta.inicio_em)}h - ${hora(reservaAberta.fim_em)}h) será excluída e a mesa fica livre.`,
    textoConfirmar: 'Excluir',
    textoCancelar: 'Voltar',
    perigo: true,
  }))) {
    return;
  }

  const mudouCadastro = ehAdministrador && (
    Number(campoNumeroEditar.value) !== mesa.numero
    || Number(campoCapacidadeEditar.value) !== mesa.capacidade
    || (selectAtiva.value === 'inativa') !== (mesa.situacao === 'inativa')
  );

  botaoSalvarEditar.disabled = true;
  try {
    if (mudouCadastro) {
      await api(`/mesas/${mesa.id_mesa}`, {
        metodo: 'PUT',
        corpo: {
          numero: campoNumeroEditar.value,
          capacidade: campoCapacidadeEditar.value,
          ativa: selectAtiva.value === 'ativa',
        },
      });
    }
    if (status.acao === 'ocupar') {
      const abrir = (daReserva) => api('/comandas', {
        metodo: 'POST',
        corpo: { numero: status.numero, id_mesa: mesa.id_mesa, nome_cliente: status.cliente, da_reserva: daReserva },
      });
      await (status.daReserva ? abrir(true) : enviarComReserva(abrir));
    }
    if (status.acao === 'excluir-reserva') {
      await api(`/reservas/${reservaAberta.id_reserva}`, { metodo: 'DELETE' });
    }
  } catch (e) {
    mostrarErro('msg-erro-editar', e.message); // ex.: mesa ocupada não pode ser inativada
    await carregarMesas().catch(() => {});
    return;
  } finally {
    botaoSalvarEditar.disabled = false;
  }

  fecharModal();
  await carregarMesas();
});

document.getElementById('btn-cancelar-editar').addEventListener('click', fecharModal);

// ===== Modal Nova Mesa (administrador) =====

const modalNovo = document.getElementById('modal-novo');
const formNovo = document.getElementById('form-novo');

function abrirModalNovo() {
  formNovo.reset();
  // Sugere o próximo número: maior já usado (inclusive mesas inativas, pois o número é único) + 1.
  document.getElementById('input-numero').value =
    mesas.reduce((maior, mesa) => Math.max(maior, mesa.numero), 0) + 1;
  mostrarErro('msg-erro-novo', '');
  modalNovo.classList.add('aberto');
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

  modalNovo.classList.remove('aberto');
  await carregarMesas();
});

document.getElementById('btn-cancelar-novo').addEventListener('click', () => modalNovo.classList.remove('aberto'));

// ===== Modal Nova Reserva (caixa e administrador) =====

const modalReserva = document.getElementById('modal-reserva');
const formReserva = document.getElementById('form-reserva');
const opcoesMesasReserva = document.getElementById('reserva-mesas');
const dicaCapacidade = document.getElementById('reserva-capacidade');
const dataReserva = ativarDataBr(document.getElementById('reserva-data'));
const entradaReserva = ativarHoraBr(document.getElementById('reserva-entrada'));
const saidaReserva = ativarHoraBr(document.getElementById('reserva-saida'));

function abrirModalReserva() {
  formReserva.reset();
  mostrarErro('msg-erro-reserva', '');

  // Uma caixa por mesa ativa; várias podem ser marcadas (grupo grande).
  opcoesMesasReserva.replaceChildren(...mesas
    .filter((mesa) => mesa.situacao !== 'inativa')
    .sort((a, b) => a.numero - b.numero)
    .flatMap((mesa) => {
      const caixa = document.createElement('input');
      caixa.type = 'checkbox';
      caixa.id = `reserva-mesa-${mesa.id_mesa}`;
      caixa.value = mesa.id_mesa;
      caixa.dataset.capacidade = mesa.capacidade;
      const rotulo = document.createElement('label');
      rotulo.htmlFor = caixa.id;
      const numero = document.createElement('strong');
      numero.textContent = tresDigitos(mesa.numero);
      const lugares = document.createElement('span');
      lugares.textContent = plural(mesa.capacidade, 'lugar', 'lugares');
      rotulo.append(numero, lugares);
      return [caixa, rotulo];
    }));
  atualizarCapacidade();

  dataReserva.min = hoje;
  dataReserva.definir(filtroData.ultimoValido || hoje);
  entradaReserva.definir('19:00'); // valores iniciais do protótipo
  saidaReserva.definir('21:00');
  modalReserva.classList.add('aberto');
}

const mesasMarcadas = () => [...opcoesMesasReserva.querySelectorAll('input:checked')];

/** Mostra quantas mesas estão marcadas e quantos lugares elas somam. */
function atualizarCapacidade() {
  const marcadas = mesasMarcadas();
  const lugares = marcadas.reduce((soma, caixa) => soma + Number(caixa.dataset.capacidade), 0);
  dicaCapacidade.textContent = marcadas.length
    ? `${plural(marcadas.length, 'mesa escolhida', 'mesas escolhidas')}: ${plural(lugares, 'lugar', 'lugares')} no total.`
    : 'Escolha uma ou mais mesas.';
}

opcoesMesasReserva.addEventListener('change', atualizarCapacidade);

formReserva.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarErro('msg-erro-reserva', '');

  const idsMesas = mesasMarcadas().map((caixa) => Number(caixa.value));
  if (!idsMesas.length) {
    mostrarErro('msg-erro-reserva', 'Escolha ao menos uma mesa para a reserva.');
    return;
  }

  const data = dataReserva.valor;
  const entrada = entradaReserva.valor;
  const saida = saidaReserva.valor;
  if (!data) {
    mostrarErro('msg-erro-reserva', 'Informe a data no formato dd/mm/aaaa, a partir de hoje.');
    return;
  }
  if (!entrada || !saida) {
    mostrarErro('msg-erro-reserva', 'Informe os horários no formato hh:mm (ex.: 19:00).');
    return;
  }

  const corpo = {
    id_mesas: idsMesas,
    nome_cliente: document.getElementById('reserva-responsavel').value.trim(),
    inicio_em: `${data}T${entrada}`,
    fim_em: `${data}T${saida}`,
    quantidade_pessoas: Number(document.getElementById('reserva-pessoas').value),
  };

  try {
    await api('/reservas', { metodo: 'POST', corpo });
  } catch (e) {
    mostrarErro('msg-erro-reserva', e.message); // ex.: conflito de horário (RN05) ou mesas pequenas
    return;
  }

  modalReserva.classList.remove('aberto');
  // Como no protótipo: depois de salvar, mostra o dia da reserva.
  filtroData.definir(data);
  await carregarMesas();
});

document.getElementById('btn-cancelar-reserva').addEventListener('click', () => modalReserva.classList.remove('aberto'));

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
  for (const grupo of document.querySelectorAll('.so-administrador')) grupo.hidden = true;
}

if (podeReservar) {
  filtroData.hidden = false;
  document.getElementById('btn-nova-reserva').hidden = false;
  document.getElementById('btn-nova-reserva').addEventListener('click', abrirModalReserva);
}

iniciarPolling(carregarMesas, 3000);
