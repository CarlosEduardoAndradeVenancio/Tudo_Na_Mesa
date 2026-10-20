<?php
// Módulo cardapio — regras de negócio, sem HTTP e sem SQL.
// A fazer (HU02): validar campos obrigatórios (CA02: nome, descrição, categoria e preço);
// inativar em vez de apagar (UC07 FA01); o preço novo só vale para pedidos futuros (RN03);
// em item_adicionais_permitidos, id_item deve ser 'produto' e id_adicional, 'adicional'.

declare(strict_types=1);
