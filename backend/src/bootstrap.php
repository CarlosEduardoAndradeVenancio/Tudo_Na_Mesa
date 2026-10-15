<?php

declare(strict_types=1);

define('APP_ROOT', __DIR__);

require_once APP_ROOT . '/modules/sistema/handlers.php';

function send_json(array $body, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
