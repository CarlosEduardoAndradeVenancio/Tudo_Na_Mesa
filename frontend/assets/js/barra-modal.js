// Barra de rolagem dos diálogos, com altura fixa: o CSS não consegue limitar a altura da
// barra nativa (proporcional ao conteúdo). A nativa fica escondida (global.css) e a rolagem
// por roda, teclado e toque continua sendo a do navegador; aqui só se desenha o indicador,
// que também pode ser arrastado. O import em layout.js vale para toda tela com cabeçalho.

const ALTURA_PILULA = 96;
const MARGEM = 16;        // 1rem, o raio do diálogo: a barra não encosta nos cantos
const AFASTAMENTO = 0;    // da lateral direita do diálogo, como a barra da página

function instalarBarra(dialog) {
  const trilho = document.createElement('div');
  trilho.className = 'barra-modal';
  trilho.setAttribute('aria-hidden', 'true');
  trilho.hidden = true;

  const pilula = document.createElement('div');
  pilula.className = 'barra-modal-pilula';
  trilho.append(pilula);
  dialog.append(trilho);

  const sobra = () => dialog.scrollHeight - dialog.clientHeight;
  const percurso = () => trilho.clientHeight - ALTURA_PILULA;

  function atualizar() {
    trilho.hidden = !dialog.open || sobra() <= 0;
    if (trilho.hidden) return;

    // position: fixed, para não rolar junto com o conteúdo do diálogo.
    const caixa = dialog.getBoundingClientRect();
    trilho.style.top = `${caixa.top + MARGEM}px`;
    trilho.style.height = `${caixa.height - 2 * MARGEM}px`;
    trilho.style.left = `${caixa.right - AFASTAMENTO - trilho.offsetWidth}px`;
    // scrollTop é fracionário e pode parar até 1px antes do fim; a pílula ainda chega ao fim.
    const fracao = dialog.scrollTop >= sobra() - 1 ? 1 : dialog.scrollTop / sobra();
    pilula.style.transform = `translateY(${fracao * percurso()}px)`;
  }

  // Leva o topo da pílula para a posição y (relativa ao trilho).
  function rolarPara(y) {
    const fracao = Math.min(1, Math.max(0, y / percurso()));
    dialog.scrollTop = fracao * sobra();
  }

  trilho.addEventListener('pointerdown', (evento) => {
    evento.preventDefault();
    const topoTrilho = trilho.getBoundingClientRect().top;
    const naPilula = evento.target === pilula;
    const pega = naPilula
      ? evento.clientY - pilula.getBoundingClientRect().top
      : ALTURA_PILULA / 2; // clique no trilho: centraliza a pílula ali
    if (!naPilula) rolarPara(evento.clientY - topoTrilho - pega);

    trilho.setPointerCapture(evento.pointerId);
    const mover = (e) => rolarPara(e.clientY - topoTrilho - pega);
    const soltar = () => {
      trilho.removeEventListener('pointermove', mover);
      trilho.removeEventListener('pointerup', soltar);
      trilho.removeEventListener('pointercancel', soltar);
    };
    trilho.addEventListener('pointermove', mover);
    trilho.addEventListener('pointerup', soltar);
    trilho.addEventListener('pointercancel', soltar);
  });

  dialog.addEventListener('scroll', atualizar, { passive: true });
  window.addEventListener('resize', atualizar);

  // Abrir/fechar não dispara evento em todos os navegadores; o conteúdo pode mudar de
  // altura com o diálogo aberto (mensagem de erro, bloco que aparece).
  new MutationObserver(atualizar).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  const observador = new ResizeObserver(atualizar);
  observador.observe(dialog);
  for (const filho of dialog.children) {
    if (filho !== trilho) observador.observe(filho);
  }
}

document.querySelectorAll('dialog').forEach(instalarBarra);
