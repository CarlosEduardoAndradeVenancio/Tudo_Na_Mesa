<?php
// Módulo reservas — SQL. Só acesso a dados, sem regra de negócio.
// A fazer: HU03 (uma ou mais mesas; RN05: conflita se inicio_novo < fim_existente E fim_novo > inicio_existente, checado com SELECT ... FOR UPDATE dentro de transacao()).
// Prefixo das funções: reservas_.

declare(strict_types=1);
