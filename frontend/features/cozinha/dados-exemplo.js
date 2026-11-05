// Dados de exemplo da fila da cozinha — usados só enquanto a HU06 não existe.
// Ao implementar GET /cozinha/fila, apague este arquivo e troque por api('/cozinha/fila') + polling.
// A ordem do array é a ordem de chegada dos pedidos (a fila real é por aberta_em).

export const FILA_EXEMPLO = [
  {
    id: 1,
    numero: '01',
    tipo: 'mesa',
    mesa: 3,
    cliente: 'Ana Souza',
    itens: ['1 pizza meio calabresa, meio quatro queijos', '1 refrigerante 2 L'],
    status: 'em_preparo',
  },
  {
    id: 2,
    numero: '02',
    tipo: 'mesa',
    mesa: 2,
    cliente: 'Bruno Lima',
    itens: ['2 esfirras de carne', '1 suco de laranja'],
    status: 'pendente',
  },
  {
    id: 3,
    numero: '03',
    tipo: 'balcao',
    mesa: null,
    cliente: 'Carlos Oliveira',
    itens: ['1 pizza de mussarela', '1 refrigerante 600 ml'],
    status: 'pendente',
  },
  {
    id: 4,
    numero: '04',
    tipo: 'mesa',
    mesa: 5,
    cliente: 'Ciclana da Silva',
    itens: ['1 pizza de chocolate', '2 cafés'],
    status: 'pronto',
  },
  {
    id: 5,
    numero: '05',
    tipo: 'mesa',
    mesa: 1,
    cliente: 'Alice Santos',
    itens: ['1 pizza marguerita'],
    status: 'entregue',
  },
];
