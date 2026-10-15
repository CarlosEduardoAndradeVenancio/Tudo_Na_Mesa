<?php

declare(strict_types=1);

function sistema_health(): never
{
    send_json([
        'sistema' => 'TudoNaMesa',
        'status' => 'ok',
    ]);
}
