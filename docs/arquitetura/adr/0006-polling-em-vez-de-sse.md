# 0006 — Polling para atualização em tempo real

**Status:** aceita

**Contexto:** a fila da cozinha e o mapa de mesas precisam refletir mudanças feitas em outros aparelhos. O RNF02 aceita até 3 s de atraso.

**Decisão:** essas telas consultam a API a cada 2–3 s com `iniciarPolling()` (`frontend/assets/js/polling.js`), que pausa com a aba escondida e espera uma resposta antes de agendar a próxima.

**Alternativas consideradas:** SSE mantém uma conexão aberta por tela e ocupa um processo do Apache para cada uma; WebSocket exigiria um servidor separado, fora do que o stack escolhido oferece.

**Consequências:** funciona em qualquer Apache + PHP, sem processos longos. Os endpoints de listagem precisam ser leves (índices em `pedidos(status, criado_em)` e `comandas(status, id_mesa)`). **Se mudar:** o ponto de troca é só `polling.js` e os endpoints de listagem.
