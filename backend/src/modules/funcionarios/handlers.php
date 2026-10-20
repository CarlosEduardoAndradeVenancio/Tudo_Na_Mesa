<?php
// Módulo funcionarios — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.
// A fazer: HU09 (cadastro com CPF único e funções em funcionario_funcoes; inativar em vez de apagar), HU12 (administrador redefine senha temporária: deve_trocar_senha = TRUE).
// Prefixo das funções: funcionarios_ (ex.: funcionarios_listar).

declare(strict_types=1);
