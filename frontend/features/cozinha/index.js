// Tela da cozinha: fila de pedidos e mudança de status (HU06, RF06/CA06).
// O status só anda um passo para frente: pendente -> em_preparo -> pronto -> entregue.
// As 3 abas do protótipo cobrem os 4 status: "Finalizados" junta pronto e entregue (entregues só de hoje).
// A fila vem de GET /cozinha/fila (ordem de chegada) e se atualiza a cada 3 s (ADR 0006).
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarPolling } from '/assets/js/polling.js';
import { mostrarToast } from '/assets/js/toast.js';

await abrirTela('cozinha');

const container = document.getElementById('lista-pedidos');
const modeloLinha = document.getElementById('modelo-linha-pedido');

/** Aba do protótipo de cada status do sistema. */
const ABA_DO_STATUS = {
  pendente: 'nao-iniciado',
  em_preparo: 'em-andamento',
  pronto: 'finalizado',
  entregue: 'finalizado',
};

const NOMES_STATUS = {
  pendente: 'Não iniciado',
  em_preparo: 'Em andamento',
  pronto: 'Pronto',
  entregue: 'Entregue',
};

/** Botão de cada status: o próximo passo e o rótulo. Entregue não tem botão. */
const PROXIMO_PASSO = {
  pendente: { status: 'em_preparo', rotulo: 'Iniciar', cinza: true },
  em_preparo: { status: 'pronto', rotulo: 'Finalizar', cinza: false },
  pronto: { status: 'entregue', rotulo: 'Entregar', cinza: true },
};

let pedidos = [];
let filtroAtual = 'em-andamento';
const enviando = new Set(); // ids com PUT em andamento (evita clique duplo)

const doisDigitos = (n) => String(n).padStart(2, '0');

function textoMesa(pedido) {
  if (pedido.tipo === 'mesa') return String(pedido.numero_mesa).padStart(3, '0');
  return 'Retirada';
}

/** "2 Calabresa + borda de catupiry (sem cebola)" */
function textoItem(item) {
  let texto = `${item.quantidade} ${item.nome}`;
  if (item.adicionais.length > 0) texto += ` + ${item.adicionais.join(', ')}`;
  if (item.observacao) texto += ` (${item.observacao})`;
  return texto;
}

function linhaVazia(texto) {
  const linha = document.createElement('tr');
  const celula = document.createElement('td');
  const mensagem = document.createElement('p');
  celula.className = 'pedidos-vazios-celula';
  celula.colSpan = 4;
  mensagem.className = 'pedidos-vazios';
  mensagem.textContent = texto;
  celula.append(mensagem);
  linha.append(celula);
  return linha;
}

function mostrarPedidos() {
  const filtrados = pedidos.filter((pedido) => ABA_DO_STATUS[pedido.status] === filtroAtual);

  if (filtrados.length === 0) {
    container.replaceChildren(linhaVazia('Nenhum pedido nesta categoria.'));
    return;
  }

  container.replaceChildren(...filtrados.map((pedido) => {
    const linha = modeloLinha.content.firstElementChild.cloneNode(true);

    // Número global do pedido (id) e a comanda dele: "Pedido 2 - Comanda 12".
    linha.querySelector('.pedido-nome').textContent =
      `Pedido ${pedido.id_pedido} - Comanda ${doisDigitos(pedido.numero_comanda)}`;
    const listaItens = linha.querySelector('.pedido-itens');
    for (const item of pedido.itens) {
      const itemLista = document.createElement('li');
      itemLista.textContent = textoItem(item);
      listaItens.append(itemLista);
    }

    linha.querySelector('.pedido-mesa').textContent = textoMesa(pedido);
    linha.querySelector('.pedido-status').textContent = NOMES_STATUS[pedido.status];

    const botao = linha.querySelector('.pedido-finalizar');
    const passo = PROXIMO_PASSO[pedido.status];
    if (passo) {
      botao.textContent = passo.rotulo;
      botao.classList.toggle('pedido-iniciar', passo.cinza);
      botao.disabled = enviando.has(pedido.id_pedido);
      botao.addEventListener('click', () => mudarStatus(pedido, passo.status));
    } else {
      botao.hidden = true;
    }

    return linha;
  }));
}

async function mudarStatus(pedido, novoStatus) {
  if (enviando.has(pedido.id_pedido)) return;
  enviando.add(pedido.id_pedido);
  mostrarPedidos();

  try {
    await api(`/cozinha/pedidos/${pedido.id_pedido}/status`, { metodo: 'PUT', corpo: { status: novoStatus } });
  } catch (e) {
    // 409: outra tela já mudou o status; a fila recarregada mostra o estado real.
    mostrarToast(e.message);
  } finally {
    enviando.delete(pedido.id_pedido);
    await carregarFila().catch(() => {});
  }
}

async function carregarFila() {
  ({ pedidos } = await api('/cozinha/fila'));
  mostrarPedidos();
}

for (const botao of document.querySelectorAll('.cozinha-filtros button')) {
  botao.addEventListener('click', () => {
    filtroAtual = botao.dataset.filtro;
    for (const outro of document.querySelectorAll('.cozinha-filtros button')) {
      outro.classList.toggle('ativo', outro === botao);
    }
    mostrarPedidos();
  });
}

iniciarPolling(carregarFila, 3000);
