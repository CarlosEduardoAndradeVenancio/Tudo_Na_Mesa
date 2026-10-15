<?php

declare(strict_types=1);

require_once '/var/www/tudonamesa/backend/src/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = preg_replace('#^/api(?=/|$)#', '', $uri) ?: '/';
$path = rtrim($path, '/') ?: '/';

$routes = require APP_ROOT . '/routes.php';
$routeKey = $method . ' ' . $path;

if (!array_key_exists($routeKey, $routes)) {
    send_json(['erro' => 'Rota não encontrada.'], 404);
}

call_user_func($routes[$routeKey]);
