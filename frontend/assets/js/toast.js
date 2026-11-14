// Avisos rápidos no canto da tela (toast), no lugar de window.alert.
//   mostrarToast('Item inativado.', 'sucesso');
//   mostrarToast(e.message);              // 'erro' é o padrão
//   mostrarToast('Texto', 'aviso');
// Some sozinho (erro fica mais tempo); o × fecha antes. No máximo 3 na tela: o mais antigo sai.

const DURACAO = { erro: 6000, aviso: 5000, sucesso: 3500 };
const MAXIMO = 3;
const SVG = 'http://www.w3.org/2000/svg';

// Desenho de cada ícone (viewBox 24×24, traço).
const ICONES = {
  erro: ['M12 7v6', 'M12 16.5v.5'],
  aviso: ['M12 7v6', 'M12 16.5v.5'],
  sucesso: ['M7 12.5l3.2 3.2L17 9'],
};

let pilha = null;

function obterPilha() {
  if (pilha === null) {
    pilha = document.createElement('div');
    pilha.className = 'toasts';
    document.body.append(pilha);
  }
  return pilha;
}

function criarIcone(tipo) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('toast-icone');
  const circulo = document.createElementNS(SVG, 'circle');
  circulo.setAttribute('cx', '12');
  circulo.setAttribute('cy', '12');
  circulo.setAttribute('r', '10');
  svg.append(circulo);
  for (const d of ICONES[tipo]) {
    const caminho = document.createElementNS(SVG, 'path');
    caminho.setAttribute('d', d);
    svg.append(caminho);
  }
  return svg;
}

export function mostrarToast(mensagem, tipo = 'erro') {
  if (!ICONES[tipo]) tipo = 'erro';
  const container = obterPilha();

  const toast = document.createElement('div');
  toast.className = `toast toast-${tipo}`;
  // erro interrompe o leitor de tela; sucesso e aviso esperam a vez
  toast.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');

  const texto = document.createElement('p');
  texto.className = 'toast-texto';
  texto.textContent = mensagem;

  const fecharBotao = document.createElement('button');
  fecharBotao.type = 'button';
  fecharBotao.className = 'toast-fechar';
  fecharBotao.setAttribute('aria-label', 'Fechar aviso');
  fecharBotao.title = 'Fechar';
  fecharBotao.textContent = '×';

  toast.append(criarIcone(tipo), texto, fecharBotao);
  container.append(toast);

  while (container.children.length > MAXIMO) container.firstElementChild.remove();

  let cronometro = null;
  function remover() {
    clearTimeout(cronometro);
    toast.classList.remove('visivel');
    setTimeout(() => toast.remove(), 200);
  }
  function agendar() {
    cronometro = setTimeout(remover, DURACAO[tipo]);
  }

  fecharBotao.addEventListener('click', remover);
  // com o mouse em cima o aviso não some (dá tempo de ler)
  toast.addEventListener('mouseenter', () => clearTimeout(cronometro));
  toast.addEventListener('mouseleave', agendar);

  requestAnimationFrame(() => toast.classList.add('visivel'));
  agendar();
}
