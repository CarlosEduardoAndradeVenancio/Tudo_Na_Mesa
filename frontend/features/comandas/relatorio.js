// Relatório geral de comandas do dia: as abertas agora e as encerradas hoje.
// Faturamento = soma dos pagamentos de hoje (GET /pagamentos, só caixa); ticket médio = faturamento
// dividido pelas comandas fechadas hoje. Tudo sai das rotas que já existem.
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';

await abrirTela('relatorio-comandas');

document.getElementById('btn-imprimir').addEventListener('click', () => window.print());

const formatarValor = (valor) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const [{ comandas: abertas }, { comandas: encerradas }, { data: hoje, total: faturamento }] = await Promise.all([
  api('/comandas'),
  api('/comandas?status=encerrada'),
  api('/pagamentos'),
]);

// "hoje" vem do backend (fuso America/Sao_Paulo), no mesmo formato AAAA-MM-DD de encerrada_em.
const fechadasHoje = encerradas.filter((c) => c.encerrada_em?.startsWith(hoje));
const comandas = [...abertas, ...fechadasHoje];
const ticketMedio = fechadasHoje.length > 0 ? faturamento / fechadasHoje.length : 0;

document.getElementById('kpi-total').textContent = String(comandas.length);
document.getElementById('kpi-abertas').textContent = String(abertas.length);
document.getElementById('kpi-fechadas').textContent = String(fechadasHoje.length);
document.getElementById('kpi-faturamento').textContent = formatarValor(faturamento);
document.getElementById('kpi-ticket').textContent = formatarValor(ticketMedio);

const corpoTabela = document.getElementById('tabela-relatorio-corpo');

function celula(texto, negrito = false) {
  const td = document.createElement('td');
  if (negrito) {
    const strong = document.createElement('strong');
    strong.textContent = texto;
    td.append(strong);
  } else {
    td.textContent = texto;
  }
  return td;
}

if (comandas.length === 0) {
  const linha = document.createElement('tr');
  const vazia = celula('Nenhuma comanda encontrada.');
  vazia.colSpan = 4;
  vazia.className = 'celula-vazia';
  linha.append(vazia);
  corpoTabela.append(linha);
} else {
  for (const comanda of comandas) {
    const linha = document.createElement('tr');
    linha.append(
      celula(`#${comanda.id_comanda}`, true),
      celula(comanda.tipo === 'mesa' ? `Mesa ${comanda.numero_mesa}` : 'Balcão / Retirada'),
      celula(comanda.nome_cliente),
      celula(comanda.status === 'aberta' ? 'ABERTA' : 'ENCERRADA'),
    );
    corpoTabela.append(linha);
  }
}
