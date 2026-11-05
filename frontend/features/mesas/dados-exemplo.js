// Dados de exemplo da tela de mesas — usados só enquanto a HU13 (API de mesas) não existe.
// Ao implementar GET /mesas, apague este arquivo e troque por api('/mesas').

export const MESAS_EXEMPLO = [
  { numero: 1,  capacidade: 4, situacao: 'livre' },
  { numero: 2,  capacidade: 4, situacao: 'reservada', cliente: 'Fulano de Tal' },
  { numero: 3,  capacidade: 4, situacao: 'ocupada' },
  { numero: 4,  capacidade: 6, situacao: 'livre' },
  { numero: 5,  capacidade: 6, situacao: 'reservada', cliente: 'Ciclana da Silva' },
  { numero: 6,  capacidade: 8, situacao: 'livre' },
];
