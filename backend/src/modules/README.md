# Módulos do backend

Cada pasta representa uma área do negócio e concentra três responsabilidades:

- `handlers.php`: recebe a requisição HTTP e monta a resposta;
- `rules.php`: valida as regras de negócio do módulo;
- `queries.php`: contém as consultas e alterações no banco.

Os módulos não devem acessar arquivos de outro módulo diretamente. Quando uma rota for criada, registre-a em `backend/src/routes.php` e carregue explicitamente o handler necessário em `bootstrap.php`.
