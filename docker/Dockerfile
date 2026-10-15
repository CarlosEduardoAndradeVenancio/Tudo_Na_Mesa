FROM php:8.3-apache

RUN docker-php-ext-install pdo_mysql \
    && a2enmod rewrite headers

COPY docker/apache/000-default.conf /etc/apache2/sites-available/000-default.conf
COPY frontend/ /var/www/html/
COPY backend/public/ /var/www/html/api/
COPY backend/src/ /var/www/tudonamesa/backend/src/

RUN chown -R www-data:www-data /var/www/html /var/www/tudonamesa
