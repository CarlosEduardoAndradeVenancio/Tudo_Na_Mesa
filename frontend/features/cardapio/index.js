// Tela de Cardápio — exemplo completo de tela de leitura: use como modelo para as demais.
// A fazer (HU02): formulários de cadastro, edição e inativação de itens e categorias (só administrador, CA02).
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';

await abrirTela('cardapio'); // qualquer funcionário logado pode consultar o cardápio

const { itens } = await api('/cardapio');
const conteudo = document.getElementById('conteudo');

// Agrupa os itens por categoria (a API já devolve na ordem certa)
const porCategoria = new Map();
for (const item of itens) {
  if (!porCategoria.has(item.categoria)) porCategoria.set(item.categoria, []);
  porCategoria.get(item.categoria).push(item);
}

const formatoReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

for (const [categoria, lista] of porCategoria) {
  const card = document.createElement('section');
  card.className = 'card categoria';

  const titulo = document.createElement('h2');
  titulo.textContent = categoria;

  const tabela = document.createElement('table');
  for (const item of lista) {
    const linha = tabela.insertRow();
    // Sempre textContent com dados da API: nunca innerHTML (evita XSS)
    linha.insertCell().textContent = item.nome;
    const descricao = linha.insertCell();
    descricao.className = 'descricao';
    descricao.textContent = item.descricao;
    const preco = linha.insertCell();
    preco.className = 'preco';
    preco.textContent = formatoReal.format(item.preco);
  }

  card.append(titulo, tabela);
  conteudo.append(card);
}
