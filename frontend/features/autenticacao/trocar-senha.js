// Troca de senha: obrigatória quando a senha é temporária (deve_trocar_senha).
import { api } from '/assets/js/api.js';
import { exigirLogin } from '/assets/js/guard.js';
import { PAGINAS } from '/assets/js/navegacao.js';
import { toast_erro } from '/assets/js/toast.js';

await exigirLogin();

const form = document.getElementById('form-senha');
const erro = document.getElementById('erro');

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erro.textContent = '';

  const dados = new FormData(form);
  if (dados.get('nova') !== dados.get('confirmacao')) {
    erro.textContent = 'As duas senhas novas não são iguais.';
    return;
  }
  try {
    await api('/autenticacao/trocar-senha', {
      metodo: 'POST',
      corpo: { senhaNova: dados.get('nova') },
    });
    location.replace(PAGINAS.inicio);
  } catch (e) {
    toast_erro(e.message);
  }
});

document.getElementById('sair').addEventListener('click', async () => {
  await api('/autenticacao/logout', { metodo: 'POST' });
  location.replace(PAGINAS.login);
});
