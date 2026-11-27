// Ponto de entrada: se já houver sessão, vai direto para o início.
// Sem sessão, mostra a página de abertura com o botão "Acessar sistema".
// A abertura é sempre escura (foto de fundo), por isso não tem botão de tema.
import { api } from '/assets/js/api.js';
import { PAGINAS } from '/assets/js/navegacao.js';

try {
  await api('/autenticacao/me', { naoRedirecionar: true });
  location.replace(PAGINAS.inicio);
} catch {
  // Visitante: continua na abertura.
}
