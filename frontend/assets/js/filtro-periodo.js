// Filtro de período dos relatórios (pagamentos e comandas): data inicial e final.
// O HTML de cada relatório tem #periodo-de, #periodo-ate e, para a impressão, #impressao-periodo.
//   iniciarFiltroPeriodo(hoje, (de, ate) => carregar(de, ate));
// Começa em hoje, não aceita dia futuro e chama aoMudar a cada período válido.
// O limite de 31 dias é conferido no servidor (GET /pagamentos), que devolve a mensagem de erro.

/** "2026-11-10" -> "10/11/2026" */
const dataBr = (iso) => iso.split('-').reverse().join('/');

export function iniciarFiltroPeriodo(hoje, aoMudar) {
  const campoDe = document.getElementById('periodo-de');
  const campoAte = document.getElementById('periodo-ate');
  const impressaoPeriodo = document.getElementById('impressao-periodo');

  campoDe.value = hoje;
  campoAte.value = hoje;

  function ajustarLimites() {
    campoDe.max = campoAte.value || hoje; // o início não passa do fim
    campoAte.min = campoDe.value;
    campoAte.max = hoje;                  // nada de dia futuro
    impressaoPeriodo.textContent = campoDe.value === campoAte.value
      ? `Período: ${dataBr(campoDe.value)}`
      : `Período: ${dataBr(campoDe.value)} a ${dataBr(campoAte.value)}`;
  }

  for (const campo of [campoDe, campoAte]) {
    campo.addEventListener('change', () => {
      if (!campoDe.value || !campoAte.value) return;
      ajustarLimites();
      aoMudar(campoDe.value, campoAte.value);
    });
  }

  ajustarLimites();
}
