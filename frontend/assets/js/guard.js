// Proteção das telas. A segurança de verdade está no backend (as rotas checam a função);
// aqui só evitamos mostrar uma tela que a pessoa não poderia usar.

import { api } from '/assets/js/api.js';
import { PAGINAS, podeAcessar, redirecionar } from '/assets/js/navegacao.js';

/**
 * Garante que há alguém logado (e com a função certa) e devolve o funcionário.
 *   const usuario = await exigirLogin(['caixa']);  // só caixa (e administrador)
 *   const usuario = await exigirLogin();           // qualquer funcionário logado
 * Normalmente você não chama isto direto: use abrirTela() de layout.js.
 */
export async function exigirLogin(funcoes = []) {
  const usuario = await api('/autenticacao/me'); // sem login, o api() já redireciona

  if (usuario.deve_trocar_senha && location.pathname !== PAGINAS.trocarSenha) {
    return redirecionar(PAGINAS.trocarSenha);
  }
  if (!podeAcessar(usuario, funcoes)) {
    return redirecionar(PAGINAS.inicio);
  }
  return usuario;
}
