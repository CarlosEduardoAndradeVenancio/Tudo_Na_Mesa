// Campos de data (dd/mm/aaaa) e hora (HH:MM, 24 h) no formato brasileiro, qualquer que seja o idioma do
// navegador: o <input type="date"> nativo mostra o formato do navegador (mm/dd/yyyy em inglês) e o
// <input type="time"> pode mostrar AM/PM. Aqui o campo é texto com máscara; a data ganha um botão de
// calendário que abre o seletor nativo escondido. Com o resto do código os valores trocam em ISO.
//
//   const data = ativarDataBr(document.getElementById('reserva-data'), { min: hoje });
//   data.definir('2026-11-14');   data.valor  // '2026-11-14', ou '' se incompleta/inválida/fora dos limites
//                                 data.ultimoValido  // a última data válida, mesmo no meio da digitação
//   const hora = ativarHoraBr(document.getElementById('reserva-entrada'));
//   hora.definir('19:00');        hora.valor  // '19:00', ou '' se inválida

const SVG = 'http://www.w3.org/2000/svg';

/** "2026-11-14" -> "14/11/2026" */
export const dataBr = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

/** "14/11/2026" -> "2026-11-14"; '' se não for uma data que existe. */
function dataIso(texto) {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!partes) return '';
  const [, dia, mes, ano] = partes.map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  const existe = data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
  return existe ? `${partes[3]}-${partes[2]}-${partes[1]}` : '';
}

/** Só dígitos, com as barras entrando conforme digita: "1411" -> "14/11". */
function mascararData(texto) {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function criarIconeCalendario() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const formas = [
    ['rect', { x: '3', y: '5', width: '18', height: '16', rx: '2' }],
    ['path', { d: 'M3 10h18M8 3v4M16 3v4' }],
  ];
  for (const [tipo, atributos] of formas) {
    const forma = document.createElementNS(SVG, tipo);
    for (const [nome, valor] of Object.entries(atributos)) forma.setAttribute(nome, valor);
    svg.append(forma);
  }
  return svg;
}

/**
 * Transforma o input em campo de data dd/mm/aaaa com botão de calendário.
 * - min / max (ISO): datas fora dos limites contam como inválidas (valor '').
 * - aoMudar(iso): chamado quando o campo passa a ter uma data válida diferente da anterior.
 * - restaurar: ao sair do campo com data inválida, volta para a última válida (filtros).
 */
export function ativarDataBr(campo, { min = '', max = '', aoMudar = null, restaurar = false } = {}) {
  campo.type = 'text';
  campo.inputMode = 'numeric';
  campo.placeholder = 'dd/mm/aaaa';
  campo.maxLength = 10;
  campo.autocomplete = 'off';

  const envoltorio = document.createElement('span');
  envoltorio.className = 'campo-data-br';
  campo.replaceWith(envoltorio);

  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'botao-calendario';
  botao.title = 'Abrir calendário';
  botao.setAttribute('aria-label', 'Abrir calendário');
  botao.append(criarIconeCalendario());

  // Seletor nativo só para o calendário: invisível, fora da ordem de tabulação.
  const seletor = document.createElement('input');
  seletor.type = 'date';
  seletor.className = 'seletor-data-oculto';
  seletor.tabIndex = -1;
  seletor.setAttribute('aria-hidden', 'true');

  campo.classList.add('campo-data-br-input');
  envoltorio.append(campo, botao, seletor);

  const limites = { min, max };
  let ultimoValido = '';

  function validar(iso) {
    if (!iso) return '';
    if (limites.min && iso < limites.min) return '';
    if (limites.max && iso > limites.max) return '';
    return iso;
  }

  function atualizar() {
    const iso = validar(dataIso(campo.value));
    campo.setCustomValidity(campo.value && !iso ? 'Data inválida.' : '');
    if (iso && iso !== ultimoValido) {
      ultimoValido = iso;
      aoMudar?.(iso);
    }
  }

  campo.addEventListener('input', () => {
    campo.value = mascararData(campo.value);
    atualizar();
  });

  if (restaurar) {
    campo.addEventListener('blur', () => {
      if (!validar(dataIso(campo.value)) && ultimoValido) {
        campo.value = dataBr(ultimoValido);
        campo.setCustomValidity('');
      }
    });
  }

  botao.addEventListener('click', () => {
    seletor.min = limites.min;
    seletor.max = limites.max;
    seletor.value = validar(dataIso(campo.value)) || ultimoValido || limites.min || '';
    try {
      seletor.showPicker();
    } catch {
      campo.focus(); // navegador sem showPicker: digita a data
    }
  });

  seletor.addEventListener('change', () => {
    if (!seletor.value) return;
    campo.value = dataBr(seletor.value);
    atualizar();
  });

  return {
    get valor() {
      return validar(dataIso(campo.value));
    },
    /** Última data válida (ISO): não muda enquanto a pessoa ainda está digitando. */
    get ultimoValido() {
      return ultimoValido;
    },
    /** Põe a data (ISO) sem chamar aoMudar. */
    definir(iso) {
      campo.value = dataBr(iso);
      campo.setCustomValidity('');
      ultimoValido = validar(iso);
    },
    set min(iso) { limites.min = iso; },
    set max(iso) { limites.max = iso; },
    set hidden(oculto) { envoltorio.hidden = oculto; },
  };
}

/** Transforma o input em campo de hora HH:MM (24 h) com máscara. */
export function ativarHoraBr(campo) {
  campo.type = 'text';
  campo.inputMode = 'numeric';
  campo.placeholder = 'hh:mm';
  campo.maxLength = 5;
  campo.autocomplete = 'off';

  const horaValida = (texto) => {
    const partes = /^(\d{2}):(\d{2})$/.exec(texto);
    return partes && Number(partes[1]) < 24 && Number(partes[2]) < 60 ? texto : '';
  };

  campo.addEventListener('input', () => {
    const d = campo.value.replace(/\D/g, '').slice(0, 4);
    campo.value = d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
    campo.setCustomValidity(campo.value && !horaValida(campo.value) ? 'Hora inválida.' : '');
  });

  return {
    get valor() {
      return horaValida(campo.value);
    },
    definir(hora) {
      campo.value = hora;
      campo.setCustomValidity('');
    },
  };
}
