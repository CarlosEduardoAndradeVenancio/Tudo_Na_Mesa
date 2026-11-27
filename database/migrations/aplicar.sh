#!/usr/bin/env bash
# Aplica as migrations pendentes (D2). Roda DENTRO do container do banco:
#   - sozinho, na criação do volume (database/init/002-migrations.sh);
#   - pelo scripts/migrar.sh, num banco que já existe (faz backup antes).
#   bash /migrations/aplicar.sh              -> aplica as pendentes, em ordem
#   bash /migrations/aplicar.sh --pendentes  -> só lista as pendentes
#
# Cada arquivo aplicado fica registrado em migrations_aplicadas e nunca roda de novo.
# DDL do MariaDB (ALTER, CREATE) não volta atrás: se uma migration falhar no meio,
# ela NÃO é registrada e o script para. Corrija o banco (ou restaure o backup) antes de rodar de novo.
set -euo pipefail
export LC_ALL=C   # ordem dos arquivos = ordem dos bytes do nome (data primeiro)

pasta=/migrations
banco="${MARIADB_DATABASE:?variável MARIADB_DATABASE não definida}"
export MYSQL_PWD="${MARIADB_ROOT_PASSWORD:?variável MARIADB_ROOT_PASSWORD não definida}"

sql() { mariadb -uroot --default-character-set=utf8mb4 "$banco" "$@"; }

sql -e "CREATE TABLE IF NOT EXISTS migrations_aplicadas (
    id_migration INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    arquivo      VARCHAR(150) NOT NULL,
    aplicada_em  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_migrations_aplicadas_arquivo UNIQUE (arquivo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"

aplicadas="$(sql -N -e 'SELECT arquivo FROM migrations_aplicadas')"

pendentes=()
shopt -s nullglob
for caminho in "$pasta"/*.sql; do
    arquivo="$(basename "$caminho")"
    # O nome vai no INSERT abaixo: só aceita o padrão AAAA-MM-DD-descricao.sql
    if [[ ! "$arquivo" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9-]+\.sql$ ]]; then
        echo "ERRO: nome fora do padrão AAAA-MM-DD-descricao.sql (minúsculas, números e hífen): $arquivo" >&2
        exit 1
    fi
    grep -qxF "$arquivo" <<<"$aplicadas" || pendentes+=("$arquivo")
done

if [[ "${1:-}" == "--pendentes" ]]; then
    printf '%s\n' "${pendentes[@]}"
    exit 0
fi

if [[ ${#pendentes[@]} -eq 0 ]]; then
    echo "Nenhuma migration pendente."
    exit 0
fi

for arquivo in "${pendentes[@]}"; do
    echo "Aplicando $arquivo..."
    if ! sql < "$pasta/$arquivo"; then
        echo "ERRO: $arquivo falhou e não foi registrada. Nada depois dela foi aplicado." >&2
        exit 1
    fi
    sql -e "INSERT INTO migrations_aplicadas (arquivo) VALUES ('$arquivo')"
done
echo "${#pendentes[@]} migration(s) aplicada(s)."
