<?php
// Módulo cozinha — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// A fazer: HU06 (fila de pedidos pendentes/em preparo por ordem de chegada; mudar status gera pedido_historico "mudanca_status").
// Prefixo das funções: cozinha_ (ex.: cozinha_listar).

declare(strict_types=1);
