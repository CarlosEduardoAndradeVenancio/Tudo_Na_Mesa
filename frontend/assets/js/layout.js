// Montagem comum das telas: proteção + título + cabeçalho (voltar e título), como na branch frontend.
// toast.js e barra-modal.js ainda são importados aqui só por causa das telas não portadas
// (que usam legado.css); saem quando todas forem portadas.

import '/assets/js/barra-modal.js';
import { exigirLogin } from '/assets/js/guard.js';
import { PAGINAS, TELAS } from '/assets/js/navegacao.js';
import '/assets/js/toast.js';

/**
 * Primeira linha de toda tela em /features/<chave>/index.js:
 *   const usuario = await abrirTela('comandas');
 * Confere login e permissão (definida em navegacao.js) e monta o cabeçalho.
 */
export async function abrirTela(chave) {
  const tela = TELAS[chave];
  const usuario = await exigirLogin(tela.funcoes);
  document.title = `${tela.titulo} — TudoNaMesa`;
  montarCabecalho(tela, chave);
  return usuario;
}

const SVG = 'http://www.w3.org/2000/svg';

/** Seta "voltar" em SVG, a mesma do protótipo. */
function criarSeta() {
  const svg = document.createElementNS(SVG, 'svg');
  const atributos = {
    width: '1.2rem', height: '1.2rem', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '2.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  };
  for (const [nome, valor] of Object.entries(atributos)) svg.setAttribute(nome, valor);

  const caminho = document.createElementNS(SVG, 'path');
  caminho.setAttribute('d', 'M15 18l-6-6 6-6');
  svg.append(caminho);
  return svg;
}

/** Cabeçalho fixo: botão voltar à esquerda e título no centro. A tela inicial não mostra o voltar. */
export function montarCabecalho(tela, chave = '') {
  const cabecalho = document.getElementById('cabecalho');
  cabecalho.className = 'app-header';

  const elementos = [];

  if (tela.voltar !== false && chave !== 'inicio') {
    const voltar = document.createElement('a');
    voltar.className = 'botao-voltar';
    voltar.href = tela.voltarPara ?? PAGINAS.inicio;
    voltar.title = 'Voltar';
    voltar.append(criarSeta());
    elementos.push(voltar);
  }

  const titulo = document.createElement('h1');
  titulo.className = 'header-title';
  titulo.textContent = tela.titulo;
  elementos.push(titulo);

  cabecalho.replaceChildren(...elementos);
}
