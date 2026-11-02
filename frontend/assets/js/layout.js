// Montagem comum das telas: proteção + título + cabeçalho (marca, título, funcionário e Sair).
// O import de toast.js garante que o container de toasts (injetado no body) fique disponível
// em toda tela que chamar abrirTela(). O container é criado sob demanda pelo primeiro toast.

import { api } from '/assets/js/api.js';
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
  montarCabecalho(usuario, tela.titulo);
  return usuario;
}

export function montarCabecalho(usuario, titulo) {
  const cabecalho = document.getElementById('cabecalho');
  cabecalho.className = 'cabecalho';

  const marca = document.createElement('a');
  marca.className = 'marca';
  marca.href = PAGINAS.inicio;
  marca.textContent = 'TudoNaMesa';

  const h1 = document.createElement('h1');
  h1.textContent = titulo;

  const areaTitulo = document.createElement('div');
  areaTitulo.className = 'titulo';
  areaTitulo.append(marca, h1);

  const nome = document.createElement('span');
  nome.textContent = usuario.nome; // textContent (e não innerHTML) evita injeção de HTML

  const sair = document.createElement('button');
  sair.type = 'button';
  sair.className = 'btn btn-secundario';
  sair.textContent = 'Sair';
  sair.addEventListener('click', async () => {
    await api('/autenticacao/logout', { metodo: 'POST' });
    location.replace(PAGINAS.login);
  });

  const areaUsuario = document.createElement('div');
  areaUsuario.className = 'usuario';
  areaUsuario.append(nome, sair);

  cabecalho.replaceChildren(areaTitulo, areaUsuario);
}
