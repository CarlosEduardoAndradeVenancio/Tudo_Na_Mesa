# 0002 — PHP, Apache e MariaDB executados em Docker

**Status:** aceita

**Contexto:** a RT01 fixa HTML, CSS, JavaScript e PHP, e a RT05 pede um banco relacional. Com o XAMPP, cada integrante tinha versões e extensões diferentes, e "funciona na minha máquina" vira problema na integração.

**Decisão:** Docker Compose com dois serviços: `php:8.3-apache` (serve o frontend estático em `/` e a API em `/api`, mesma origem) e `mariadb:11.4` (mesma família de banco do XAMPP). O código é **montado como volume**: salvou o arquivo, recarregou a página, sem rebuild. A configuração do PHP (`docker/php/php.ini`) desliga a exibição de erros e fixa o fuso `America/Sao_Paulo`, que também é o do banco. Um Adminer opcional (`--profile dev`) ajuda a olhar os dados.

**Alternativas consideradas:** XAMPP (versões divergentes entre máquinas); MySQL 8.4 (equivalente para o projeto; o MariaDB foi mantido pela familiaridade); copiar o código para a imagem (exigia `--build` a cada alteração).

**Consequências:** todos rodam o mesmo ambiente com `docker compose up`. O schema roda só na criação do volume: mudou o schema, é preciso `docker compose down -v` (apaga os dados locais). Para produção seria preciso uma imagem que copie o código e um `php.ini` de produção.
