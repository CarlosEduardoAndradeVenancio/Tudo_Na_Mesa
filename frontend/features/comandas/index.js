// Tela de comandas: comandas abertas em cards (RN01/CA04: pelo número da comanda), busca pelo número e
// abertura de comanda de mesa (HU04) ou de balcão/retirada (HU10, só caixa).
// Ao escolher "Mesa", o número já vem com a mesa livre de menor número e a lista das livres aparece
// embaixo; dá para trocar por outra (mesa ocupada também aceita outra comanda, uma por pessoa).
// O número físico é informado ao abrir e pode ser reutilizado após o pagamento ou o cancelamento.
// A mesa fica "ocupada" sozinha (vw_situacao_mesas). Mesa com reserva em até 1 hora só recebe as
// pessoas da reserva (RN07): a tela pergunta e reenvia (mesa-reservada.js).
// Clicar numa comanda abre o detalhe em /features/pedidos/?comanda=<número>.
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { enviarComReserva } from '/assets/js/mesa-reservada.js';
import { iniciarPolling } from '/assets/js/polling.js';

const usuario = await abrirTela('comandas');
const ehCaixa = usuario.funcoes.some((f) => f === 'caixa' || f === 'administrador');

const listaComandas = document.getElementById('lista-comandas');
const campoBusca = document.getElementById('busca-comanda');
const modalNova = document.getElementById('modal-nova');
const formNova = document.getElementById('form-nova-comanda');
const tipoNova = document.getElementById('tipo-comanda');
const grupoMesaNova = document.getElementById('grupo-mesa-nova');
const campoMesaNova = document.getElementById('mesa-comanda');
const campoCliente = document.getElementById('cliente-comanda');
const campoNumeroComanda = document.getElementById('numero-comanda');
const mensagemNova = document.getElementById('mensagem-form-comanda');
const dicaMesasLivres = document.getElementById('mesas-livres');

// Só o caixa abre comanda de balcão/retirada e vê o relatório (que usa os pagamentos do dia).
if (ehCaixa) {
  const botaoRelatorio = document.getElementById('btn-relatorio');
  botaoRelatorio.hidden = false;
  botaoRelatorio.addEventListener('click', () => { location.href = '/features/comandas/relatorio.html'; });
} else {
  document.getElementById('opcao-retirada').remove();
}

let comandas = [];
let numeroBuscado = null; // null = mostra todas

// ===== Listagem =====

function textoAtendimento(comanda) {
  return comanda.tipo === 'mesa' ? `Mesa ${comanda.numero_mesa}` : 'Balcão / Retirada';
}

function criarCartao(comanda) {
  const cartao = document.createElement('article');
  cartao.className = 'card';

  const titulo = document.createElement('h2');
  titulo.textContent = `Comanda ${comanda.numero}`;

  const atendimento = document.createElement('p');
  atendimento.textContent = textoAtendimento(comanda);

  const cliente = document.createElement('p');
  cliente.textContent = `Cliente: ${comanda.nome_cliente}`;

  const situacao = document.createElement('p');
  situacao.textContent = 'Status: Aberta';

  cartao.append(titulo, atendimento, cliente, situacao);
  cartao.addEventListener('click', () => {
    location.href = `/features/pedidos/?comanda=${comanda.id_comanda}`;
  });
  return cartao;
}

/** A ordem (número da comanda, do menor para o maior — RN01) vem do backend. */
function mostrarComandas() {
  listaComandas.replaceChildren();

  if (comandas.length === 0) {
    listaComandas.textContent = 'Nenhuma comanda cadastrada.';
    return;
  }

  const filtradas = numeroBuscado === null
    ? comandas
    : comandas.filter((comanda) => comanda.numero === numeroBuscado);

  if (filtradas.length === 0) {
    listaComandas.textContent = 'Nenhuma comanda encontrada.';
    return;
  }

  listaComandas.append(...filtradas.map(criarCartao));
}

async function carregarComandas() {
  ({ comandas } = await api('/comandas'));
  mostrarComandas();
}

function buscarComanda() {
  const valor = campoBusca.value.trim();
  numeroBuscado = valor === '' ? null : Number(valor);
  mostrarComandas();
}

document.getElementById('btn-buscar').addEventListener('click', buscarComanda);
campoBusca.addEventListener('keydown', (evento) => {
  if (evento.key === 'Enter') buscarComanda();
});

// ===== Modal: nova comanda =====

function atualizarCampoMesa() {
  const ehMesa = tipoNova.value === 'mesa';
  grupoMesaNova.hidden = !ehMesa;
  campoMesaNova.required = ehMesa;
  campoMesaNova.value = '';
  dicaMesasLivres.textContent = '';
  if (ehMesa) sugerirMesaLivre();
}

/**
 * Preenche a mesa livre de menor número (como o "+ Nova Mesa" sugere o próximo número) e lista as
 * livres. Reservada (a partir de 1 hora antes da reserva, RN07), ocupada e inativa ficam de fora. Se o usuário já
 * digitou algo enquanto a lista carregava, só a dica é atualizada.
 */
async function sugerirMesaLivre() {
  let mesas;
  try {
    ({ mesas } = await api('/mesas'));
  } catch {
    return; // sem sugestão; o campo continua digitável
  }
  if (tipoNova.value !== 'mesa') return;

  const livres = mesas.filter((mesa) => mesa.situacao === 'livre').map((mesa) => mesa.numero);
  if (livres.length === 0) {
    dicaMesasLivres.textContent = 'Nenhuma mesa livre no momento.';
    return;
  }
  if (campoMesaNova.value === '') campoMesaNova.value = livres[0];
  dicaMesasLivres.textContent = `Mesas livres: ${livres.join(', ')}`;
}

function abrirModalNovaComanda() {
  formNova.reset();
  mensagemNova.textContent = '';
  atualizarCampoMesa();
  modalNova.classList.add('aberto');
}

function fecharModalNova() {
  modalNova.classList.remove('aberto');
}

/** O usuário digita o NÚMERO da mesa; a API quer o id. Null se não há mesa ativa com esse número. */
async function idDaMesa(numero) {
  const { mesas } = await api('/mesas');
  return mesas.find((mesa) => mesa.numero === numero)?.id_mesa ?? null;
}

formNova.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mensagemNova.textContent = '';

  const tipo = tipoNova.value;
  const cliente = campoCliente.value.trim();
  const numeroComanda = Number(campoNumeroComanda.value);
  const numeroMesa = Number(campoMesaNova.value);

  if (!Number.isInteger(numeroComanda) || numeroComanda < 1 || numeroComanda > 65535
      || !tipo || !cliente || (tipo === 'mesa' && (!Number.isInteger(numeroMesa) || numeroMesa < 1))) {
    mensagemNova.textContent = 'Preencha os campos obrigatórios com valores válidos.';
    return;
  }

  try {
    if (tipo === 'mesa') {
      const idMesa = await idDaMesa(numeroMesa);
      if (idMesa === null) {
        mensagemNova.textContent = `A mesa ${numeroMesa} não existe ou está inativa.`;
        return;
      }
      await enviarComReserva((daReserva) => api('/comandas', {
        metodo: 'POST',
        corpo: { numero: numeroComanda, id_mesa: idMesa, nome_cliente: cliente, da_reserva: daReserva },
      }));
    } else {
      await api('/comandas/retirada', { metodo: 'POST', corpo: { numero: numeroComanda, nome_cliente: cliente } });
    }
  } catch (e) {
    mensagemNova.textContent = e.message;
    return;
  }

  fecharModalNova();
  await carregarComandas();
});

tipoNova.addEventListener('change', atualizarCampoMesa);
document.getElementById('btn-nova-comanda').addEventListener('click', abrirModalNovaComanda);
document.getElementById('btn-cancelar-nova').addEventListener('click', fecharModalNova);
modalNova.addEventListener('click', (evento) => {
  if (evento.target === modalNova) fecharModalNova();
});

// ===== Início =====
iniciarPolling(carregarComandas, 3000);
