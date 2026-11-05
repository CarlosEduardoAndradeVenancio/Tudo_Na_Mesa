// Dados de exemplo da tela de comandas — usados só enquanto as HU04/HU10 não existem.
// Ao implementar GET /comandas, apague este arquivo e troque por api('/comandas?status=aberta').
// Os números seguem o id_comanda do banco (gerado pelo sistema), por isso não há campo de número.

export const COMANDAS_EXEMPLO = [
  { numero: 104, tipo: 'mesa',   mesa: 3, cliente: 'Ana Souza',     situacao: 'aberta' },
  { numero: 102, tipo: 'mesa',   mesa: 2, cliente: 'Bruno Lima',    situacao: 'aberta' },
  { numero: 103, tipo: 'mesa',   mesa: 3, cliente: 'Beatriz Costa', situacao: 'aberta' },
  { numero: 101, tipo: 'mesa',   mesa: 2, cliente: 'Alice Santos',  situacao: 'aberta' },
  { numero: 105, tipo: 'balcao', mesa: null, cliente: 'Carlos Oliveira', situacao: 'aberta' },
];

// Mesas ativas do seed (database/init/002-seed.sql). A comanda de mesa exige uma mesa ativa (RN04).
export const MESAS_DISPONIVEIS = [1, 2, 3, 4, 5, 6];
