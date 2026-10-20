FROM php:8.3-apache

# Extensão do PHP para o MariaDB (PDO) e módulo do Apache para cabeçalhos de segurança
RUN docker-php-ext-install pdo_mysql \
    && a2enmod headers

# Fuso horário do estabelecimento
ENV TZ=America/Sao_Paulo

# Configuração do PHP e do Apache. O código NÃO é copiado: o compose.yaml monta
# frontend/ e backend/ como volumes.
COPY php/php.ini /usr/local/etc/php/conf.d/tudonamesa.ini
COPY apache/000-default.conf /etc/apache2/sites-available/000-default.conf
