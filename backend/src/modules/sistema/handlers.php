<?php
// Módulo sistema — rotas técnicas (verificação de que a API e o banco estão no ar).

declare(strict_types=1);

function sistema_saude(array $params): void
{
    consultar('SELECT 1'); // falha com 500 se o banco estiver fora
    resposta_json(['sistema' => 'TudoNaMesa', 'status' => 'ok']);
}
