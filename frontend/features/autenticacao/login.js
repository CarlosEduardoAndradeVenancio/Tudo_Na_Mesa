// Tela de login (HU01 / UC01): CPF e senha.
import { api } from '/assets/js/api.js';
import { PAGINAS } from '/assets/js/navegacao.js';

const form = document.getElementById('form-login');
const erro = document.getElementById('erro');
const botao = form.querySelector('button');

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erro.textContent = '';
  botao.disabled = true;

  const dados = new FormData(form);
  try {
    const usuario = await api('/autenticacao/login', {
      metodo: 'POST',
      corpo: { cpf: dados.get('cpf'), senha: dados.get('senha') },
    });
    location.replace(usuario.deve_trocar_senha ? PAGINAS.trocarSenha : PAGINAS.inicio);
  } catch (e) {
    erro.textContent = e.message;
    botao.disabled = false;
  }
});
