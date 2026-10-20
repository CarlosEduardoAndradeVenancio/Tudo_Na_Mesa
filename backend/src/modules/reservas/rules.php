<?php
// Módulo reservas — regras de negócio, sem HTTP e sem SQL (funções que só recebem argumentos e decidem).
// A fazer: HU03 (uma ou mais mesas; RN05: conflita se inicio_novo < fim_existente E fim_novo > inicio_existente, checado com SELECT ... FOR UPDATE dentro de transacao()).
// Prefixo das funções: reservas_.

declare(strict_types=1);
