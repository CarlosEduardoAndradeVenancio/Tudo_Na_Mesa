// Atualização periódica das telas (RNF02: no máximo ~3 s de atraso; ver docs/arquitetura/adr/0006).
// Pausa sozinho quando a aba está escondida, para não sobrecarregar o servidor.
//
//   const parar = iniciarPolling(carregarFila, 3000);

export function iniciarPolling(funcao, intervaloMs = 3000) {
  let ativo = true;

  async function ciclo() {
    if (!ativo) return;
    if (!document.hidden) {
      try {
        await funcao();
      } catch (e) {
        console.error('Falha ao atualizar:', e);
      }
    }
    setTimeout(ciclo, intervaloMs); // espera a resposta anterior antes de agendar a próxima
  }

  ciclo();
  return () => { ativo = false; };
}
