// Tela inicial: cumprimenta o funcionário, mostra um card para cada tela que ele pode abrir (CA01)
// e tem a função do funcionário e o botão Sair no canto superior direito.
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { PAGINAS, TELAS, caminhoDaTela, podeAcessar, rotuloFuncoes } from '/assets/js/navegacao.js';
import { mostrarToast } from '/assets/js/toast.js';

const usuario = await abrirTela('inicio');

document.querySelector('.header-title').textContent = `Olá, ${usuario.nome}!`;

const SVG = 'http://www.w3.org/2000/svg';

/** Ícone de sair: porta com seta para fora. */
function criarIconeSair() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9']) {
    const caminho = document.createElementNS(SVG, 'path');
    caminho.setAttribute('d', d);
    svg.append(caminho);
  }
  return svg;
}

const botaoSair = document.createElement('button');
botaoSair.type = 'button';
botaoSair.className = 'botao-sair';
botaoSair.title = 'Sair';
botaoSair.setAttribute('aria-label', 'Sair');
botaoSair.append(criarIconeSair());
// Função à esquerda do Sair; em tela estreita é ela que encolhe (com "..."), não o "Olá".
const funcao = document.createElement('span');
funcao.className = 'funcao-usuario';
funcao.textContent = rotuloFuncoes(usuario.funcoes);
funcao.title = funcao.textContent;

const direita = document.createElement('div');
direita.className = 'cabecalho-direita';
direita.append(funcao, botaoSair);
document.getElementById('cabecalho').append(direita);

botaoSair.addEventListener('click', async () => {
  botaoSair.disabled = true;
  try {
    await api('/autenticacao/logout', { metodo: 'POST' });
    location.replace(PAGINAS.login);
  } catch (e) {
    mostrarToast(e.message);
    botaoSair.disabled = false;
  }
});

const grade = document.getElementById('grade');

for (const [chave, tela] of Object.entries(TELAS)) {
  if (tela.menu === false || !podeAcessar(usuario, tela.funcoes)) continue;

  const card = document.createElement('a');
  card.className = 'card';
  card.href = caminhoDaTela(chave);

  const imagem = document.createElement('img');
  imagem.src = tela.imagem;
  imagem.alt = '';

  const titulo = document.createElement('h2');
  titulo.textContent = tela.titulo;

  card.append(imagem, titulo);
  grade.append(card);
}
