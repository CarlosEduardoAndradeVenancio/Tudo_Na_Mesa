<?php
// Módulo pagamentos — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// A fazer: HU08 (gravar pagamento e encerrar a comanda na MESMA transação; total somado no SQL), HU11 (histórico do dia).
// Prefixo das funções: pagamentos_.

declare(strict_types=1);
