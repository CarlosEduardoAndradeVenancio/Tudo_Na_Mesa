<?php
// Front controller: TODAS as requisições para /api/* chegam aqui
// (o Apache faz isso com FallbackResource, ver docker/apache/000-default.conf).

declare(strict_types=1);

require __DIR__ . '/../src/bootstrap.php';

sessao_iniciar();
despachar();
