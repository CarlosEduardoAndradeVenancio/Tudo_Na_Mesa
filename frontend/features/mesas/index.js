// Tela: mesas.
// A fazer: HU13 (cadastro e inativação — só administrador), mapa livre/ocupada/reservada com polling (RF10).
// Modelo de tela completa: /features/cardapio/index.js.
import { abrirTela } from '/assets/js/layout.js';

const usuario = await abrirTela('mesas'); // quem pode abrir: assets/js/navegacao.js
