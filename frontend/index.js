// Ponto de entrada: se já houver sessão, vai direto para o início.
// Sem sessão, mostra a página de abertura com o botão "Acessar sistema".
import { api } from '/assets/js/api.js';
import { PAGINAS } from '/assets/js/navegacao.js';
import { criarBotaoTema } from '/assets/js/tema.js';

// Botão de tema no canto superior
const botaoTema = criarBotaoTema();
botaoTema.classList.add('botao-tema-flutuante');
document.body.append(botaoTema);

try {
  await api('/autenticacao/me', { naoRedirecionar: true });
  location.replace(PAGINAS.inicio);
} catch {
  // Visitante: continua na abertura.
}
