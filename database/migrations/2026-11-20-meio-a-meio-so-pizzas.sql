-- RN09: só as pizzas podem ser pedidas meio a meio (½, 2 sabores). A esfirra deixa de aceitar fração.
-- Os pedidos antigos com ½ esfirra continuam como estão (preço e sabores já foram copiados, RN03).
-- Num banco novo o seed ainda não rodou quando esta migration roda: o UPDATE não acha nada e o
-- 003-seed.sql já cria as Esfirras com aceita_fracao = FALSE.
UPDATE categorias SET aceita_fracao = FALSE WHERE nome = 'Esfirras';
