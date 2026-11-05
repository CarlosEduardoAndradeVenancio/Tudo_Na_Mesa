// Mapa das telas do sistema: QUEM pode abrir cada uma e qual ícone a representa.
// É a mesma regra das rotas da API (backend/src/routes.php); o backend é quem protege de verdade,
// aqui só evitamos mostrar uma tela que a pessoa não poderia usar.

export const PAGINAS = {
  login: '/features/autenticacao/login.html',
  trocarSenha: '/features/autenticacao/trocar-senha.html',
  inicio: '/features/inicio/',
};

// Chave = pasta em /features/. funcoes vazio = qualquer funcionário logado. O administrador acessa tudo.
// menu: false = não aparece na tela inicial (é aberta a partir de outra tela).
// imagem: ícone em /assets/img; icone: classe do Font Awesome (quando não há imagem).
export const TELAS = {
  inicio:       { titulo: 'Início',       descricao: '',                                   funcoes: [],                  menu: false, voltar: false },
  comandas:     { titulo: 'Comandas',     descricao: 'Abrir e acompanhar comandas',        funcoes: ['garcom', 'caixa'], imagem: '/assets/img/order.png' },
  pedidos:      { titulo: 'Pedidos',      descricao: 'Anotar e editar pedidos',            funcoes: ['garcom', 'caixa'], menu: false, imagem: '/assets/img/order.png' },
  mesas:        { titulo: 'Mesas',        descricao: 'Mesas livres, ocupadas e reservadas', funcoes: ['garcom', 'caixa'], imagem: '/assets/img/dining-table.png' },
  reservas:     { titulo: 'Reservas',     descricao: 'Registrar e consultar reservas',     funcoes: ['caixa'],           icone: 'fas fa-calendar-days' },
  cozinha:      { titulo: 'Cozinha',      descricao: 'Fila de pedidos e status',           funcoes: ['cozinha'],         imagem: '/assets/img/chef.png' },
  pagamentos:   { titulo: 'Pagamentos',   descricao: 'Fechar comandas e histórico',        funcoes: ['caixa'],           imagem: '/assets/img/save-money.png' },
  cardapio:     { titulo: 'Cardápio',     descricao: 'Itens, preços e categorias',         funcoes: [],                  imagem: '/assets/img/menu.png' },
  funcionarios: { titulo: 'Funcionários', descricao: 'Cadastro, funções e senhas',         funcoes: ['administrador'],   imagem: '/assets/img/funcionario.png' },
};

export function caminhoDaTela(chave) {
  return `/features/${chave}/`;
}

export function podeAcessar(usuario, funcoes) {
  return funcoes.length === 0
    || usuario.funcoes.includes('administrador')
    || usuario.funcoes.includes('administrador_master')
    || funcoes.some((f) => usuario.funcoes.includes(f));
}

/** Troca de página e devolve uma promessa que nunca termina: o código depois do await não roda. */
export function redirecionar(url) {
  location.replace(url);
  return new Promise(() => {});
}
