// Cliente da API: todas as telas falam com o backend por aqui.
//   const dados = await api('/cardapio');
//   await api('/autenticacao/login', { metodo: 'POST', corpo: { cpf, senha } });

import { PAGINAS, redirecionar } from '/assets/js/navegacao.js';

export class ErroApi extends Error {
  constructor(status, mensagem, codigo = null) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}

export async function api(caminho, { metodo = 'GET', corpo, naoRedirecionar = false } = {}) {
  const resposta = await fetch('/api' + caminho, {
    method: metodo,
    headers: corpo ? { 'Content-Type': 'application/json' } : {},
    body: corpo ? JSON.stringify(corpo) : undefined,
    credentials: 'same-origin',
  });

  const dados = await resposta.json().catch(() => null);

  // Sem login ou sessão expirada: vai para o login (menos quando já está nele).
  // naoRedirecionar: a tela de abertura quer saber se há sessão sem sair da página.
  if (resposta.status === 401 && !naoRedirecionar && location.pathname !== PAGINAS.login) {
    return redirecionar(PAGINAS.login);
  }
  // Senha temporária: a API só libera a troca de senha.
  if (dados?.codigo === 'TROCA_SENHA_OBRIGATORIA' && location.pathname !== PAGINAS.trocarSenha) {
    return redirecionar(PAGINAS.trocarSenha);
  }
  if (!resposta.ok) {
    throw new ErroApi(resposta.status, dados?.erro ?? 'Erro inesperado.', dados?.codigo ?? null);
  }
  return dados;
}
