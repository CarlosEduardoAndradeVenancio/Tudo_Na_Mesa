// Relatório de pagamentos de um período (de/até, até 31 dias, ou um mês): faturamento, ticket médio,
// comandas quitadas e divisão por forma de pagamento (CA15), com filtro por forma.
// GET /pagamentos?de=&ate=&forma= devolve a lista, o total e o resumo por forma (somados no SQL).
// Começa em hoje e não aceita dia futuro.
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarFiltroPeriodo } from '/assets/js/filtro-periodo.js';
import { formatarValor, NOMES_FORMAS } from '/features/pagamentos/comum.js';

await abrirTela('relatorio-pagamentos');

document.getElementById('btn-imprimir').addEventListener('click', () => window.print());

const tabela = document.getElementById('tabela-distribuicao-pagamento');
const msgErro = document.getElementById('msg-erro-periodo');
const filtroForma = document.getElementById('filtro-forma');
let periodo = null; // { de, ate } do último período válido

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

function linhaVazia(texto) {
  const linha = document.createElement('tr');
  const vazia = celula(texto);
  vazia.colSpan = 4;
  vazia.className = 'celula-vazia';
  linha.append(vazia);
  return linha;
}

function mostrarRelatorio({ total, resumo, pagamentos }) {
  // O total vem do backend (somado em centavos); a tela só divide para o ticket médio.
  const totalComandas = pagamentos.length;
  const ticketMedio = totalComandas > 0 ? total / totalComandas : 0;

  document.getElementById('kpi-faturamento').textContent = formatarValor(total);
  document.getElementById('kpi-ticket-medio').textContent = formatarValor(ticketMedio);
  document.getElementById('kpi-comandas').textContent = String(totalComandas);

  if (totalComandas === 0) {
    tabela.replaceChildren(linhaVazia('Nenhum registro encontrado para o período selecionado.')); // CA15
    return;
  }

  tabela.replaceChildren(...resumo.map((forma) => {
    const percentual = total > 0 ? (forma.total / total) * 100 : 0;
    const linha = document.createElement('tr');
    linha.append(
      celula(NOMES_FORMAS[forma.forma_pagamento], true),
      celula(String(forma.quantidade)),
      celula(formatarValor(forma.total)),
      celula(`${percentual.toFixed(1).replace('.', ',')}%`),
    );
    return linha;
  }));
}

async function carregar(de, ate) {
  periodo = { de, ate };
  msgErro.hidden = true;
  const forma = filtroForma.value ? `&forma=${encodeURIComponent(filtroForma.value)}` : '';
  try {
    mostrarRelatorio(await api(`/pagamentos?de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}${forma}`));
  } catch (e) {
    msgErro.textContent = e.message; // ex.: "Consulte no máximo 31 dias por vez."
    msgErro.hidden = false;
  }
}

// Sem período, o backend responde com o dia de hoje (fuso America/Sao_Paulo).
const hoje = await api('/pagamentos');
periodo = { de: hoje.de, ate: hoje.ate };
mostrarRelatorio(hoje);
iniciarFiltroPeriodo(hoje.de, carregar);
filtroForma.addEventListener('change', () => carregar(periodo.de, periodo.ate));
