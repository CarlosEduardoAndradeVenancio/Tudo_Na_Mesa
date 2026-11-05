// Tela inicial (menu principal dos protótipos): mostra só as telas que o funcionário pode abrir (CA01).
import { abrirTela } from '/assets/js/layout.js';
import { TELAS, caminhoDaTela, podeAcessar } from '/assets/js/navegacao.js';

const usuario = await abrirTela('inicio');

// O protótipo cumprimenta pelo nome no lugar do título fixo.
const tituloCabecalho = document.querySelector('.header-title');
if (tituloCabecalho) tituloCabecalho.textContent = `Olá, ${usuario.nome}!`;

const grade = document.createElement('nav');
grade.className = 'grade';
grade.setAttribute('aria-label', 'Telas do sistema');

for (const [chave, tela] of Object.entries(TELAS)) {
  if (tela.menu === false || !podeAcessar(usuario, tela.funcoes)) continue;

  const atalho = document.createElement('a');
  atalho.className = 'card atalho';
  atalho.href = caminhoDaTela(chave);

  if (tela.imagem) {
    const imagem = document.createElement('img');
    imagem.className = 'atalho-icone';
    imagem.src = tela.imagem;
    imagem.alt = '';
    atalho.append(imagem);
  } else if (tela.icone) {
    const icone = document.createElement('i');
    icone.className = `${tela.icone} atalho-icone`;
    icone.setAttribute('aria-hidden', 'true');
    atalho.append(icone);
  }

  const titulo = document.createElement('h2');
  titulo.textContent = tela.titulo;

  const descricao = document.createElement('p');
  descricao.textContent = tela.descricao;

  atalho.append(titulo, descricao);
  grade.append(atalho);
}

document.getElementById('conteudo').append(grade);
