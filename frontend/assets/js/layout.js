// Montagem comum das telas: proteção + título + cabeçalho (voltar, título, funcionário e Sair).
// O import de toast.js garante que o container de toasts fique disponível
// em toda tela que chamar abrirTela().

import { api } from '/assets/js/api.js';
import '/assets/js/barra-modal.js';
import { exigirLogin } from '/assets/js/guard.js';
import { PAGINAS, TELAS, rotuloFuncoes } from '/assets/js/navegacao.js';
import { criarBotaoTema } from '/assets/js/tema.js';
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
  montarCabecalho(usuario, tela, chave);
  return usuario;
}

/**
 * Cabeçalho fixo no visual dos protótipos: voltar à esquerda, título central
 * e função do funcionário + tema + Sair à direita. A tela inicial não mostra o voltar.
 */
export function montarCabecalho(usuario, tela, chave = '') {
  const cabecalho = document.getElementById('cabecalho');
  cabecalho.className = 'app-header';

  const elementos = [];

  if (tela.voltar !== false && chave !== 'inicio') {
    const voltar = document.createElement('a');
    voltar.className = 'botao-voltar';
    voltar.href = tela.voltarPara ?? PAGINAS.inicio;
    voltar.title = tela.voltarPara ? 'Voltar' : 'Voltar para o início';
    voltar.setAttribute('aria-label', voltar.title);

    const seta = document.createElement('i');
    seta.className = 'fas fa-chevron-left';
    seta.setAttribute('aria-hidden', 'true');

    voltar.append(seta);
    elementos.push(voltar);
  }

  const titulo = document.createElement('h1');
  titulo.className = 'header-title';
  titulo.textContent = tela.titulo;
  elementos.push(titulo);

  const acoes = document.createElement('div');
  acoes.className = 'cabecalho-acoes';

  // Função de quem está logado, à esquerda do botão de tema.
  const funcao = document.createElement('span');
  funcao.className = 'cabecalho-funcao-texto';
  funcao.textContent = rotuloFuncoes(usuario.funcoes);

  const botaoTema = criarBotaoTema();

  const sair = document.createElement('button');
  sair.type = 'button';
  sair.className = 'btn btn-secundario btn-redondo';
  sair.title = 'Sair';
  sair.setAttribute('aria-label', 'Sair do sistema');

  const iconeSair = document.createElement('i');
  iconeSair.className = 'fas fa-right-from-bracket';
  iconeSair.setAttribute('aria-hidden', 'true');
  sair.append(iconeSair);

  sair.addEventListener('click', async () => {
    await api('/autenticacao/logout', { metodo: 'POST' });
    location.replace(PAGINAS.login);
  });

  acoes.append(funcao, botaoTema, sair);
  elementos.push(acoes);

  cabecalho.replaceChildren(...elementos);
}
