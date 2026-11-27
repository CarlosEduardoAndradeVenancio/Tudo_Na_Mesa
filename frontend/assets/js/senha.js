// Botão de olho à direita dos campos de senha: alterna entre mostrar e ocultar o texto.
// Uso: ativarMostrarSenha(document.getElementById('senha'));
// O campo volta a ficar oculto quando o formulário é resetado (form.reset()).

const SVG = 'http://www.w3.org/2000/svg';

// Desenha o ícone de olho; com `riscado`, adiciona a barra diagonal (senha visível -> ocultar).
function criarIcone(riscado) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');

  const contorno = document.createElementNS(SVG, 'path');
  contorno.setAttribute('d', 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z');
  const pupila = document.createElementNS(SVG, 'circle');
  pupila.setAttribute('cx', '12');
  pupila.setAttribute('cy', '12');
  pupila.setAttribute('r', '3');
  svg.append(contorno, pupila);

  if (riscado) {
    const barra = document.createElementNS(SVG, 'line');
    barra.setAttribute('x1', '3');
    barra.setAttribute('y1', '3');
    barra.setAttribute('x2', '21');
    barra.setAttribute('y2', '21');
    svg.append(barra);
  }
  return svg;
}

export function ativarMostrarSenha(campo) {
  const envoltorio = document.createElement('span');
  envoltorio.className = 'campo-senha';
  campo.replaceWith(envoltorio);

  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'botao-olho';
  campo.classList.add('campo-senha-input');
  envoltorio.append(campo, botao);

  function definirVisivel(visivel) {
    campo.type = visivel ? 'text' : 'password';
    const rotulo = visivel ? 'Ocultar senha' : 'Mostrar senha';
    botao.setAttribute('aria-label', rotulo);
    botao.setAttribute('aria-pressed', String(visivel));
    botao.title = rotulo;
    botao.replaceChildren(criarIcone(visivel));
  }

  botao.addEventListener('click', () => {
    definirVisivel(campo.type === 'password');
    campo.focus();
  });
  campo.form?.addEventListener('reset', () => definirVisivel(false));

  definirVisivel(false);
}
