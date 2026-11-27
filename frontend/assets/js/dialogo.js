// Diálogos com o visual dos modais do sistema, no lugar de window.confirm e window.prompt (que o navegador
// desenha do jeito dele). Montados com as mesmas classes dos modais: .modal-overlay, .modal-conteudo,
// .campo-grupo, .modal-botoes, .btn-cancelar e .btn-salvar.
//
//   const ok = await confirmar({
//     titulo: 'Inativar item', mensagem: 'Inativar "Calabresa" do cardápio?',
//     textoConfirmar: 'Inativar', perigo: true,
//     aoConfirmar: () => api(...),   // opcional: roda com o diálogo aberto; se der erro, a mensagem aparece nele
//   });                              // true = confirmou (e aoConfirmar deu certo); false = cancelou
//
//   const motivo = await pedirTexto({ titulo, mensagem, rotulo: 'Motivo', placeholder, maxLength: 255,
//                                     textoConfirmar: 'Cancelar pedido', aoConfirmar: (texto) => api(...) });
//                                     // o texto digitado, ou null se cancelou
//
// Esc e clique fora fecham como "cancelar". O foco volta para onde estava.

let contador = 0;

function abrirDialogo({ titulo, mensagem = '', campo = null, textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar', perigo = false, aoConfirmar = null }) {
  return new Promise((resolver) => {
    const id = `dialogo-${++contador}`;
    const focoAnterior = document.activeElement;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay dialogo';

    const form = document.createElement('form');
    form.className = 'modal-conteudo';
    form.noValidate = true; // a validação do campo é feita aqui, com a mensagem no próprio diálogo
    form.setAttribute('role', 'dialog');
    form.setAttribute('aria-modal', 'true');
    form.setAttribute('aria-labelledby', `${id}-titulo`);

    const h2 = document.createElement('h2');
    h2.id = `${id}-titulo`;
    h2.textContent = titulo;
    form.append(h2);

    if (mensagem) {
      const texto = document.createElement('p');
      texto.className = 'dialogo-mensagem';
      texto.id = `${id}-mensagem`;
      texto.textContent = mensagem;
      form.setAttribute('aria-describedby', texto.id);
      form.append(texto);
    }

    let input = null;
    if (campo) {
      const grupo = document.createElement('div');
      grupo.className = 'campo-grupo';
      const rotulo = document.createElement('label');
      rotulo.htmlFor = `${id}-campo`;
      rotulo.textContent = campo.rotulo;
      input = document.createElement('input');
      input.type = 'text';
      input.id = `${id}-campo`;
      input.placeholder = campo.placeholder ?? '';
      if (campo.maxLength) input.maxLength = campo.maxLength;
      input.autocomplete = 'off';
      grupo.append(rotulo, input);
      form.append(grupo);
    }

    const erro = document.createElement('p');
    erro.className = 'msg-erro';
    erro.setAttribute('role', 'alert');
    erro.hidden = true;
    form.append(erro);

    const botoes = document.createElement('div');
    botoes.className = 'modal-botoes';
    const cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'btn-cancelar';
    cancelar.textContent = textoCancelar;
    const confirmarBotao = document.createElement('button');
    confirmarBotao.type = 'submit';
    confirmarBotao.className = perigo ? 'btn-salvar btn-perigo' : 'btn-salvar';
    confirmarBotao.textContent = textoConfirmar;
    botoes.append(cancelar, confirmarBotao);
    form.append(botoes);

    overlay.append(form);
    document.body.append(overlay);

    let ocupado = false;

    function fechar(resultado) {
      document.removeEventListener('keydown', teclado, true);
      overlay.classList.remove('aberto');
      // espera a transição de opacidade do .modal-overlay antes de remover
      setTimeout(() => overlay.remove(), 200);
      if (focoAnterior instanceof HTMLElement) focoAnterior.focus();
      resolver(resultado);
    }

    function mostrarErro(texto) {
      erro.textContent = texto;
      erro.hidden = !texto;
    }

    function teclado(evento) {
      if (evento.key === 'Escape' && !ocupado) {
        evento.stopPropagation(); // não fecha também o modal que está por baixo
        fechar(campo ? null : false);
        return;
      }
      if (evento.key === 'Tab') {
        // o foco não sai do diálogo
        const focaveis = [...form.querySelectorAll('input, button')].filter((el) => !el.disabled);
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        if (evento.shiftKey && document.activeElement === primeiro) {
          evento.preventDefault();
          ultimo.focus();
        } else if (!evento.shiftKey && document.activeElement === ultimo) {
          evento.preventDefault();
          primeiro.focus();
        }
      }
    }
    document.addEventListener('keydown', teclado, true);

    cancelar.addEventListener('click', () => { if (!ocupado) fechar(campo ? null : false); });
    overlay.addEventListener('click', (evento) => {
      if (evento.target === overlay && !ocupado) fechar(campo ? null : false);
    });

    form.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      mostrarErro('');

      const valor = input ? input.value.trim() : true;
      if (input && campo.obrigatorio !== false && !valor) {
        mostrarErro(campo.mensagemObrigatorio ?? `Informe ${campo.rotulo.toLowerCase()}.`);
        input.focus();
        return;
      }

      if (aoConfirmar) {
        ocupado = true;
        confirmarBotao.disabled = true;
        cancelar.disabled = true;
        try {
          await aoConfirmar(valor);
        } catch (e) {
          mostrarErro(e.message);
          return;
        } finally {
          ocupado = false;
          confirmarBotao.disabled = false;
          cancelar.disabled = false;
        }
      }
      fechar(valor);
    });

    // próximo quadro: a classe "aberto" dispara a mesma transição dos outros modais
    requestAnimationFrame(() => {
      overlay.classList.add('aberto');
      (input ?? confirmarBotao).focus();
    });
  });
}

/** Pergunta sim/não. Resolve true (confirmou) ou false (cancelou). */
export function confirmar(opcoes) {
  return abrirDialogo({ ...opcoes, campo: null });
}

/** Pede um texto (obrigatório por padrão). Resolve o texto digitado ou null (cancelou). */
export function pedirTexto({ rotulo, placeholder, maxLength, obrigatorio, mensagemObrigatorio, ...opcoes }) {
  return abrirDialogo({ ...opcoes, campo: { rotulo, placeholder, maxLength, obrigatorio, mensagemObrigatorio } });
}
