<?php
// Módulo reservas — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// A fazer: HU03 (uma ou mais mesas; RN05: conflita se inicio_novo < fim_existente E fim_novo > inicio_existente, checado com SELECT ... FOR UPDATE dentro de transacao()).
// Não há tela própria: a tela de mesas (frontend/features/mesas) é quem chama estas rotas.
// Prefixo das funções: reservas_ (ex.: reservas_listar).

declare(strict_types=1);
