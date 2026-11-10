// Formatação usada pela tela de pagamentos e pelo relatório de pagamentos.

export const NOMES_FORMAS = {
  pix: 'Pix',
  cartao_credito: 'Cartão de crédito',
  dinheiro: 'Dinheiro',
  cartao_debito: 'Cartão de débito',
};

/** "2026-11-09T22:49:47" → "09/11/2026" */
export function formatarData(dataHora) {
  return new Intl.DateTimeFormat('pt-BR').format(new Date(dataHora));
}

export function formatarValor(valor) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
}

/** 3 → "Comanda 03" */
export function nomeComanda(idComanda) {
  return `Comanda ${String(idComanda).padStart(2, '0')}`;
}

/** "Mesa 001" ou "Retirada" */
export function textoAtendimento(comanda) {
  return comanda.tipo === 'mesa' ? `Mesa ${String(comanda.numero_mesa).padStart(3, '0')}` : 'Retirada';
}
