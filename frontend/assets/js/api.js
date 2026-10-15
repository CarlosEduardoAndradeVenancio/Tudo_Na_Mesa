const API_URL = '/api';

async function requisitarApi(path, options = {}) {
  const resposta = await fetch(`${API_URL}${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  const corpo = await resposta.json();
  if (!resposta.ok) throw new Error(corpo.erro || 'Não foi possível concluir a operação.');
  return corpo;
}
