# Banco de dados

`init/001-schema.sql` cria o schema de desenvolvimento quando o volume do MariaDB é criado pela primeira vez.

Para recriar o banco local do zero, pare os containers e remova apenas o volume `tudonamesa_mariadb_data`; isso apaga todos os dados locais.
