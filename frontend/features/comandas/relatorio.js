// Relatório geral de comandas de um período (de/até, até 31 dias, ou um mês; padrão: hoje).
// Entram as comandas encerradas no período e as abertas: se o período chega até hoje, todas as
// abertas agora; senão, só as abertas no período que ainda não fecharam.
// Fechadas = comandas pagas no período: a soma das quantidades do resumo de GET /pagamentos?de=&ate=
// (só caixa). Encerrada = paga, com um pagamento por comanda (uq_pagamentos_comanda) gravado na mesma
// transação do encerramento, então contar pagamentos é contar comandas fechadas, sem baixar a lista.
// Faturamento = total desse resumo; ticket médio = faturamento ÷ fechadas.
// A tabela é o ranking dos itens dos pedidos do período (GET /pedidos/mais-pedidos): quantidade e
// valor vendido de cada item; sabores em ½ contam como fração (2 meias Calabresa = 1).
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarFiltroPeriodo } from '/assets/js/filtro-periodo.js';

await abrirTela('relatorio-comandas');

document.getElementById('btn-imprimir').addEventListener('click', () => window.print());

const formatarValor = (valor) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const formatarQuantidade = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

const msgErro = document.getElementById('msg-erro-periodo');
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

function linhaVazia(texto) {
  const linha = document.createElement('tr');
  const vazia = celula(texto);
  vazia.colSpan = 5;
  vazia.className = 'celula-vazia';
  linha.append(vazia);
  return linha;
}

/** Dia (AAAA-MM-DD) de uma data do backend (AAAA-MM-DDTHH:MM:SS) dentro do período, inclusive. */
const noPeriodo = (dataHora, de, ate) => {
  const dia = dataHora?.slice(0, 10);
  return dia !== undefined && dia >= de && dia <= ate;
};

async function carregar(de, ate, hoje) {
  const periodo = `de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`;
  const [{ comandas: abertasAgora }, { total: faturamento, resumo }, { itens }] = await Promise.all([
    api('/comandas'),
    api(`/pagamentos?${periodo}`),
    api(`/pedidos/mais-pedidos?${periodo}`),
  ]);

  // Período até hoje: todas as abertas agora. Período passado: só as abertas nele que ainda não fecharam.
  const abertas = ate === hoje ? abertasAgora : abertasAgora.filter((c) => noPeriodo(c.aberta_em, de, ate));
  const fechadas = resumo.reduce((soma, forma) => soma + forma.quantidade, 0);
  const ticketMedio = fechadas > 0 ? faturamento / fechadas : 0;

  document.getElementById('kpi-total').textContent = String(abertas.length + fechadas);
  document.getElementById('kpi-abertas').textContent = String(abertas.length);
  document.getElementById('kpi-fechadas').textContent = String(fechadas);
  document.getElementById('kpi-faturamento').textContent = formatarValor(faturamento);
  document.getElementById('kpi-ticket').textContent = formatarValor(ticketMedio);

  if (itens.length === 0) {
    corpoTabela.replaceChildren(linhaVazia('Nenhum item pedido no período.'));
    return;
  }

  corpoTabela.replaceChildren(...itens.map((item, indice) => {
    const linha = document.createElement('tr');
    linha.append(
      celula(`${indice + 1}º`, true),
      celula(item.nome, true),
      celula(item.categoria),
      celula(formatarQuantidade(item.quantidade)),
      celula(formatarValor(item.total)),
    );
    return linha;
  }));
}

// "hoje" vem do backend (fuso America/Sao_Paulo): GET /pagamentos sem período responde com o dia atual.
const { de: hoje } = await api('/pagamentos');
await carregar(hoje, hoje, hoje);

iniciarFiltroPeriodo(hoje, (de, ate) => {
  msgErro.hidden = true;
  carregar(de, ate, hoje).catch((e) => {
    msgErro.textContent = e.message; // ex.: "Consulte no máximo 31 dias por vez."
    msgErro.hidden = false;
  });
});
