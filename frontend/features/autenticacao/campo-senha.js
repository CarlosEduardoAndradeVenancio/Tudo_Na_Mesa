// Botão de olho para campos de senha: revela/esconde o valor digitado.
// Envolve o <input> num .campo-senha e coloca o olho dentro do campo.

export function adicionarOlhoSenha(input) {
  const envoltorio = document.createElement('div');
  envoltorio.className = 'campo-senha';

  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'botao-senha';
  botao.innerHTML = '<i class="fas fa-eye" aria-hidden="true"></i>';
  botao.title = 'Mostrar a senha';
  botao.setAttribute('aria-label', 'Mostrar a senha');
  botao.addEventListener('click', () => {
    const oculta = input.type === 'password';
    input.type = oculta ? 'text' : 'password';
    botao.innerHTML = oculta
      ? '<i class="fas fa-eye-slash" aria-hidden="true"></i>'
      : '<i class="fas fa-eye" aria-hidden="true"></i>';
    botao.title = oculta ? 'Ocultar a senha' : 'Mostrar a senha';
    botao.setAttribute('aria-label', oculta ? 'Ocultar a senha' : 'Mostrar a senha');
  });

  input.replaceWith(envoltorio);
  envoltorio.append(input, botao);
  return envoltorio;
}
