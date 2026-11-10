// Tela inicial: cumprimenta o funcionário e mostra um card para cada tela que ele pode abrir (CA01).
import { abrirTela } from '/assets/js/layout.js';
import { TELAS, caminhoDaTela, podeAcessar } from '/assets/js/navegacao.js';

const usuario = await abrirTela('inicio');

document.querySelector('.header-title').textContent = `Olá, ${usuario.nome}!`;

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
