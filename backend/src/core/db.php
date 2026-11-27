<?php
// Acesso ao banco via PDO (sempre com prepared statements).

declare(strict_types=1);

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', getenv('DB_HOST'), getenv('DB_NAME'));
        $pdo = new PDO($dsn, getenv('DB_USER'), getenv('DB_PASSWORD'), [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}

/** SELECT que devolve todas as linhas. Use ? nos parâmetros, NUNCA concatene valores no SQL. */
function consultar(string $sql, array $params = []): array
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

/** SELECT que devolve só a primeira linha (ou null). */
function consultar_um(string $sql, array $params = []): ?array
{
    $linhas = consultar($sql, $params);
    return $linhas[0] ?? null;
}

/** INSERT/UPDATE. Devolve o número de linhas afetadas. */
function executar(string $sql, array $params = []): int
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt->rowCount();
}

/** Id gerado pelo último INSERT. */
function ultimo_id(): int
{
    return (int) db()->lastInsertId();
}

/**
 * Executa várias escritas como uma coisa só: ou todas valem, ou nenhuma.
 * Use sempre que a operação tiver mais de um INSERT/UPDATE (pagamento, reserva, transferência).
 *
 *   $id = transacao(function () use ($dados) {
 *       executar('INSERT ...', [...]);
 *       executar('UPDATE ...', [...]);
 *       return ultimo_id();
 *   });
 *
 * Para checar disponibilidade sem corrida entre dois garçons ao mesmo tempo, faça o SELECT
 * da checagem com "FOR UPDATE" DENTRO da transação (ver reservas, RN05).
 * Se uma regra falhar lá dentro, pode chamar erro(): o que não foi confirmado é desfeito.
 */
function transacao(callable $operacao): mixed
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $resultado = $operacao();
        $pdo->commit();
        return $resultado;
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

/**
 * Diz se a exceção é uma violação de restrição UNIQUE específica do schema.
 *   try { ... } catch (PDOException $e) {
 *       if (violou_restricao_unica($e, 'uq_funcionarios_cpf')) erro(409, 'CPF já cadastrado no sistema.');
 *       throw $e;
 *   }
 */
function violou_restricao_unica(PDOException $e, string $restricao): bool
{
    return ($e->errorInfo[1] ?? null) === 1062 && str_contains($e->getMessage(), $restricao);
}
