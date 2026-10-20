// Tela: comandas.
// A fazer: HU04 (abrir comanda com mesa e cliente; lista ordenada por mesa e nome — CA04), HU10 (comanda de balcão), HU14 (transferir).
// Modelo de tela completa: /features/cardapio/index.js.
import { abrirTela } from '/assets/js/layout.js';

const usuario = await abrirTela('comandas'); // quem pode abrir: assets/js/navegacao.js
