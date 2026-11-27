#!/usr/bin/env bash
# Backup diário do banco (RNF04). Uso, na raiz do projeto: ./scripts/backup.sh
# Agendar 1x por dia no cron do servidor (ex.: às 3h):
#   0 3 * * * /caminho/Tudo_Na_Mesa/scripts/backup.sh >> /caminho/Tudo_Na_Mesa/backups/backup.log 2>&1
# Guarda os últimos 14 dias em backups/ (pasta fora do Git). Copie também para FORA do
# servidor: um backup no mesmo disco não sobrevive a um disco queimado.
#
# Restaurar (APAGA os dados atuais):
#   gzip -dc backups/ARQUIVO.sql.gz | docker compose exec -T db mariadb -u root -p"$DB_ROOT_PASSWORD" "$DB_NAME"
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env; set +a

mkdir -p backups
arquivo="backups/tudonamesa-$(date +%Y-%m-%d_%H%M).sql.gz"

# --single-transaction: cópia consistente sem travar o sistema em uso.
# A senha vai por variável de ambiente, não na linha de comando (não aparece no ps).
docker compose exec -T -e MYSQL_PWD="$DB_ROOT_PASSWORD" db \
    mariadb-dump --single-transaction --routines --triggers -u root "$DB_NAME" | gzip > "$arquivo"

# Um backup vazio é pior que nenhum: confere se as tabelas estão lá
if [ "$(gzip -dc "$arquivo" | grep -c 'CREATE TABLE')" -lt 10 ]; then
    echo "ERRO: backup incompleto em $arquivo" >&2
    exit 1
fi

find backups -name 'tudonamesa-*.sql.gz' -mtime +14 -delete
echo "$(date '+%d/%m/%Y %H:%M') Backup salvo: $arquivo ($(du -h "$arquivo" | cut -f1))"
