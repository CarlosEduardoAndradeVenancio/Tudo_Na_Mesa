// Tela de login (HU01 / UC01): CPF e senha.
import { api } from '/assets/js/api.js';
import { PAGINAS } from '/assets/js/navegacao.js';
import { toast_erro } from '/assets/js/toast.js';
import { adicionarOlhoSenha } from '/features/autenticacao/campo-senha.js';
import { criarBotaoTema } from '/assets/js/tema.js';

// Adiciona botão de alternar tema no canto superior
const botaoTema = criarBotaoTema();
botaoTema.classList.add('botao-tema-flutuante');
document.body.append(botaoTema);


function formatarCpfProgressivo(evento) {
  const input = evento.target;
  const valor = input.value.replace(/\D/g, '');
  let formatado = '';
  for (let i = 0; i < valor.length && i < 11; i++) {
    if (i === 3 || i === 6) formatado += '.';
    if (i === 9) formatado += '-';
    formatado += valor[i];
  }
  input.value = formatado;
}

function bloquearNaoDigito(evento) {
  if (evento.key && evento.key.length === 1 && !/[0-9]/.test(evento.key) &&
      !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
    evento.preventDefault();
  }
}
const form = document.getElementById('form-login');
const erro = document.getElementById('erro');
    const campoCpf = form.querySelector('input[name="cpf"]');
    campoCpf.addEventListener('input', formatarCpfProgressivo);
    campoCpf.addEventListener('keydown', bloquearNaoDigito);
const botao = form.querySelector('button');
adicionarOlhoSenha(form.querySelector('input[name="senha"]'));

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
    toast_erro(e.message);
    botao.disabled = false;
  }
});
