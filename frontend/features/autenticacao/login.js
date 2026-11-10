// Tela de login (HU01 / UC01): CPF e senha. O backend aceita o CPF com ou sem pontuação.
import { api } from '/assets/js/api.js';
import { PAGINAS } from '/assets/js/navegacao.js';

const form = document.getElementById('form-login');
const botao = form.querySelector('button');
const msgErro = document.getElementById('msg-erro');

function mostrarErro(texto) {
  msgErro.textContent = texto;
  msgErro.hidden = !texto;
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarErro('');
  botao.disabled = true;

  const dados = new FormData(form);
  try {
    await api('/autenticacao/login', {
      metodo: 'POST',
      corpo: { cpf: dados.get('cpf'), senha: dados.get('senha') },
    });
    location.replace(PAGINAS.inicio);
  } catch (e) {
    mostrarErro(e.message);
    botao.disabled = false;
  }
});
