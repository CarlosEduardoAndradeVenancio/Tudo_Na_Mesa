// RN07: de 1 hora antes do início até o fim de uma reserva, a mesa só recebe as pessoas da reserva.
// O backend responde 409 com codigo "mesa_reservada"; aqui o funcionário confirma se as pessoas são
// as da reserva e a requisição é reenviada com "da_reserva": true. Usado ao abrir comanda de mesa
// (comandas, mesas) e ao trocar a mesa de uma comanda (pedidos).
//   await enviarComReserva((daReserva) => api('/comandas', { metodo: 'POST', corpo: { ..., da_reserva: daReserva } }));
import { ErroApi } from '/assets/js/api.js';
import { confirmar } from '/assets/js/dialogo.js';

/**
 * Chama enviar(false); se a mesa está reservada, pergunta e chama enviar(true).
 * Se o funcionário responder que não são as pessoas da reserva, lança ErroApi com a orientação.
 */
export async function enviarComReserva(enviar) {
  try {
    return await enviar(false);
  } catch (e) {
    if (!(e instanceof ErroApi) || e.codigo !== 'mesa_reservada') throw e;

    const saoDaReserva = await confirmar({
      titulo: 'Mesa reservada',
      mensagem: `${e.message} Estas pessoas são da reserva?`,
      textoConfirmar: 'Sim, são da reserva',
      textoCancelar: 'Não',
    });
    if (!saoDaReserva) {
      throw new ErroApi(409, 'Mesa reservada: peça para as pessoas escolherem outra mesa.', 'mesa_reservada');
    }
    return enviar(true);
  }
}
