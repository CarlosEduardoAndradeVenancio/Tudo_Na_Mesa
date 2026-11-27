// Mapa das telas do sistema: QUEM pode abrir cada uma e qual imagem a representa no início.
// É a mesma regra das rotas da API (backend/src/routes.php); o backend é quem protege de verdade,
// aqui só evitamos mostrar uma tela que a pessoa não poderia usar.

export const PAGINAS = {
  login: '/features/autenticacao/login.html',
  inicio: '/features/inicio/',
};

// Chave = pasta em /features/ (telas secundárias, como o relatório, usam um nome próprio). funcoes vazio = qualquer funcionário logado. O administrador acessa tudo.
// A ordem é a dos cards da tela inicial (a mesma da branch frontend).
// menu: false = não aparece na tela inicial (é aberta a partir de outra tela).
// voltarPara: destino do botão voltar (padrão: início). imagem: ícone em /assets/img.
export const TELAS = {
  inicio:       { titulo: 'Início',       funcoes: [],                  menu: false, voltar: false },
  mesas:        { titulo: 'Mesas',        funcoes: ['garcom', 'caixa'], imagem: '/assets/img/dining-table.png' },
  comandas:     { titulo: 'Comandas',     funcoes: ['garcom', 'caixa'], imagem: '/assets/img/order.png' },
  'relatorio-comandas': { titulo: 'Relatório Geral', funcoes: ['caixa'], menu: false, voltarPara: '/features/comandas/' },
  pedidos:      { titulo: 'Comanda',      funcoes: ['garcom', 'caixa'], menu: false, voltarPara: '/features/comandas/' },
  funcionarios: { titulo: 'Funcionários', funcoes: ['administrador'],   imagem: '/assets/img/funcionario.png' },
  cozinha:      { titulo: 'Cozinha',      funcoes: ['cozinha'],         imagem: '/assets/img/chef.png' },
  pagamentos:   { titulo: 'Pagamentos',   funcoes: ['caixa'],           imagem: '/assets/img/save-money.png' },
  'relatorio-pagamentos': { titulo: 'Relatório de Pagamentos', funcoes: ['caixa'], menu: false, voltarPara: '/features/pagamentos/' },
  cardapio:     { titulo: 'Cardápio',     funcoes: [],                  imagem: '/assets/img/menu.png' },
  backup:       { titulo: 'Backup',       funcoes: ['administrador'],   imagem: '/assets/img/backup.svg' },
};

// Nome de cada função para exibição (cadastro de funcionários).
export const ROTULOS_FUNCAO = {
  garcom: 'Garçom',
  caixa: 'Caixa',
  cozinha: 'Cozinha',
  administrador: 'Administrador',
};

/** Funções do funcionário por extenso, separadas por " / " (ex.: "Garçom / Caixa"). */
export function rotuloFuncoes(funcoes) {
  return funcoes.map((funcao) => ROTULOS_FUNCAO[funcao] ?? funcao).join(' / ');
}

export function caminhoDaTela(chave) {
  return `/features/${chave}/`;
}

export function podeAcessar(usuario, funcoes) {
  return funcoes.length === 0
    || usuario.funcoes.includes('administrador')
    || funcoes.some((f) => usuario.funcoes.includes(f));
}

/** Troca de página e devolve uma promessa que nunca termina: o código depois do await não roda. */
export function redirecionar(url) {
  location.replace(url);
  return new Promise(() => {});
}
