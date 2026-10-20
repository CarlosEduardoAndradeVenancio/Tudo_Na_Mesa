<?php
// Módulo pagamentos — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// A fazer: HU08 (gravar pagamento e encerrar a comanda na MESMA transação; total somado no SQL), HU11 (histórico do dia).
// Prefixo das funções: pagamentos_ (ex.: pagamentos_listar).

declare(strict_types=1);
