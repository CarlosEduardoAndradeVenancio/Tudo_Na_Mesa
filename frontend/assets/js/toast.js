// Toasts de feedback vindos do backend (notificações flutuantes).
// Mantém o padrão visual do TudoNaMesa: superfície escura, borda fina, raio 8px.
// Sem innerHTML (CSP: default-src 'self') — usa document.createElement + textContent.

const TEMPO_TOAST_MS = 4000;
const TEMPO_FADE_MS = 250;

let container = null;

function garantirContainer() {
  if (container) return container;
  container = document.getElementById('toasts');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toasts';
    document.body.appendChild(container);
  }
  return container;
}

function tipoParaClasse(tipo) {
  switch (tipo) {
    case 'erro': return 'toast--erro';
    case 'sucesso': return 'toast--sucesso';
    case 'alerta': return 'toast--alerta';
    case 'info': return 'toast--info';
    default: return 'toast--info';
  }
}

/**
 * Exibe um toast que some sozinho após TEMPO_TOAST_MS.
 * @param {string} tipo - 'erro' | 'sucesso' | 'alerta' | 'info'
 * @param {string} mensagem - texto em português (já vem do backend)
 */
export function adicionarToast(tipo, mensagem) {
  const c = garantirContainer();
  const elemento = document.createElement('div');
  elemento.className = 'toast ' + tipoParaClasse(tipo);
  elemento.textContent = mensagem;
  elemento.setAttribute('role', 'status');
  elemento.setAttribute('aria-live', 'polite');
  c.appendChild(elemento);

  setTimeout(() => {
    elemento.style.transition = 'opacity ' + TEMPO_FADE_MS + 'ms ease, margin ' + TEMPO_FADE_MS + 'ms ease';
    elemento.style.opacity = '0';
    elemento.style.marginTop = '0.5rem';
    setTimeout(() => {
      elemento.remove();
      if (c.children.length === 0) {
        c.remove();
        container = null;
      }
    }, TEMPO_FADE_MS);
  }, TEMPO_TOAST_MS);
}

export function toast_sucesso(mensagem) {
  adicionarToast('sucesso', mensagem);
}

export function toast_erro(mensagem) {
  adicionarToast('erro', mensagem);
}

export function toast_alerta(mensagem) {
  adicionarToast('alerta', mensagem);
}

export function toast_info(mensagem) {
  adicionarToast('info', mensagem);
}