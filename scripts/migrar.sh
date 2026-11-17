#!/usr/bin/env bash
# Aplica as migrations pendentes num banco que já existe (D2). Uso, na raiz do projeto:
#   ./scripts/migrar.sh
# Faz um backup (scripts/backup.sh) antes de mexer no banco, se houver o que aplicar.
# Num banco novo (volume criado agora) não precisa: o init já aplica tudo.
set -euo pipefail
cd "$(dirname "$0")/.."

pendentes="$(docker compose exec -T db bash /migrations/aplicar.sh --pendentes)"
if [ -z "$pendentes" ]; then
    echo "Nenhuma migration pendente."
    exit 0
fi

echo "Pendentes:"
echo "$pendentes" | sed 's/^/  /'
./scripts/backup.sh
docker compose exec -T db bash /migrations/aplicar.sh
