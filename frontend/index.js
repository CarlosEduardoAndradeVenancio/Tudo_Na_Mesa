// Ponto de entrada: sem login vai para o login (o api() redireciona); logado vai para o início.
import { api } from '/assets/js/api.js';
import { PAGINAS } from '/assets/js/navegacao.js';

const usuario = await api('/autenticacao/me');
location.replace(usuario.deve_trocar_senha ? PAGINAS.trocarSenha : PAGINAS.inicio);
