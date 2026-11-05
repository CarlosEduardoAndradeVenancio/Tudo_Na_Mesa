// Gerenciamento simples do tema Claro / Escuro (persistido no localStorage).
// Respeita a regra de ouro: simples, sem animação, sem gradients ou box-shadows.

const CHAVE_TEMA = 'tudonamesa-tema';

export function obterTemaAtual() {
  const salvo = localStorage.getItem(CHAVE_TEMA);
  if (salvo === 'dark' || salvo === 'light') {
    return salvo;
  }
  // Padrão: escuro
  return 'dark';
}

export function aplicarTema(tema) {
  if (tema === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }

  // Atualiza as imagens de logo se existirem na tela
  const logos = document.querySelectorAll('img.logo');
  for (const img of logos) {
    // data-logo-claro: telas cujo fundo é sempre escuro (abertura) pedem a versão de texto claro.
    img.src = tema === 'dark'
      ? '/assets/img/logo-escuro.png'
      : (img.dataset.logoClaro ?? '/assets/img/logo-vermelha.png');
  }

  localStorage.setItem(CHAVE_TEMA, tema);
}

export function alternarTema() {
  const atual = obterTemaAtual();
  const novo = atual === 'dark' ? 'light' : 'dark';
  aplicarTema(novo);
  return novo;
}

export function criarBotaoTema() {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'btn btn-secundario btn-redondo btn-tema';
  botao.setAttribute('aria-label', 'Alternar modo escuro / claro');

  const icone = document.createElement('i');
  icone.setAttribute('aria-hidden', 'true');
  botao.append(icone);

  function atualizarIcone(tema) {
    if (tema === 'dark') {
      icone.className = 'fas fa-sun';
      botao.title = 'Mudar para modo claro';
    } else {
      icone.className = 'fas fa-moon';
      botao.title = 'Mudar para modo escuro';
    }
  }

  const temaInicial = obterTemaAtual();
  aplicarTema(temaInicial);
  atualizarIcone(temaInicial);

  botao.addEventListener('click', () => {
    const novoTema = alternarTema();
    atualizarIcone(novoTema);
  });

  return botao;
}

// Inicializa o tema assim que o módulo for carregado
aplicarTema(obterTemaAtual());
