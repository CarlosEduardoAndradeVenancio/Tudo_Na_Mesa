#!/usr/bin/env bash
# Na criação do volume, aplica as migrations de database/migrations/ (montada em /migrations)
# depois do schema-base (001) e antes dos seeds (003, 004), que já veem o schema atual.
bash /migrations/aplicar.sh
