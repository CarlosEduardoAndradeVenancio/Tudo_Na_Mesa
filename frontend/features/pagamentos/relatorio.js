// Relatório de pagamentos: faturamento, ticket médio, comandas quitadas e divisão por forma de
// pagamento, calculados na tela a partir dos pagamentos de hoje (GET /pagamentos).
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { formatarValor, NOMES_FORMAS } from '/features/pagamentos/comum.js';

await abrirTela('relatorio-pagamentos');

document.getElementById('btn-imprimir').addEventListener('click', () => window.print());

const { total, pagamentos } = await api('/pagamentos');

// O total vem do backend (somado em centavos); a tela só divide para o ticket médio.
const totalComandas = pagamentos.length;
const ticketMedio = totalComandas > 0 ? total / totalComandas : 0;

document.getElementById('kpi-faturamento').textContent = formatarValor(total);
document.getElementById('kpi-ticket-medio').textContent = formatarValor(ticketMedio);
document.getElementById('kpi-comandas').textContent = String(totalComandas);

// Agrupando por forma de pagamento
const formas = new Map();
for (const pagamento of pagamentos) {
  const dados = formas.get(pagamento.forma_pagamento) ?? { quantidade: 0, total: 0 };
  dados.quantidade += 1;
  dados.total += pagamento.valor_total;
  formas.set(pagamento.forma_pagamento, dados);
}

const tabela = document.getElementById('tabela-distribuicao-pagamento');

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

if (totalComandas === 0) {
  const linha = document.createElement('tr');
  const vazia = celula('Nenhum dado disponível para o relatório.');
  vazia.colSpan = 4;
  vazia.className = 'celula-vazia';
  linha.append(vazia);
  tabela.append(linha);
} else {
  for (const [forma, dados] of formas) {
    const percentual = total > 0 ? (dados.total / total) * 100 : 0;
    const linha = document.createElement('tr');
    linha.append(
      celula(NOMES_FORMAS[forma], true),
      celula(String(dados.quantidade)),
      celula(formatarValor(dados.total)),
      celula(`${percentual.toFixed(1).replace('.', ',')}%`),
    );
    tabela.append(linha);
  }
}
