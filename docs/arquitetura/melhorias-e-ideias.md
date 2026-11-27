# Melhorias e ideias — TudoNaMesa

Coisas que poderíamos **fazer diferente** na codebase ou **adicionar** para melhorar o desenvolvimento e o produto. É um cardápio de propostas para o grupo discutir e priorizar com o Product Owner, e **não** uma lista de obrigações.

> **Os exemplos de código foram testados** antes de entrar aqui: o executor de testes (12 testes passando), os helpers de entrada, a máquina de estados do pedido, os utilitários de JavaScript, os SQLs de relatório (conferidos contra valores calculados à mão) e o script de backup (incluindo a restauração). Trechos marcados como **esboço** mostram a ideia e precisam ser completados.

| Documento | Diferença |
| --- | --- |
| [`decisoes-e-trade-offs.md`](decisoes-e-trade-offs.md) | Por que as coisas **são** como são, e o que custaria mudar |
| **Este documento** | O que **poderíamos fazer** a partir daqui, com exemplos |
| [`especificacao.md`](especificacao.md), seção 8 | Pontos em aberto que dependem de decisão do grupo |

**Como ler cada item:**

| Campo | Significado |
| --- | --- |
| **Esforço** | **P** = algumas horas · **M** = um ou dois dias · **G** = uma sprint ou mais |
| **Impacto** | O quanto melhora o projeto (⭐ a ⭐⭐⭐) |
| **Quando** | Momento sugerido no plano de sprints |

---

## Roteiro sugerido

O que fazer primeiro, considerando esforço, impacto e o plano de sprints da documentação:

| Quando | Itens | Por quê |
| --- | --- | --- |
| **Agora (sprint 1)** | [Q1](#q1-testes-das-regras-sem-bibliotecas) testes das regras · [Q2](#q2-integração-contínua-github-actions) CI · [P1](#p1-modelos-de-pull-request-e-de-issue) modelos de PR/issue · [P2](#p2-quadro-kanban-no-github-projects) quadro Kanban · [F1](#f1-tratar-queda-de-conexão-no-api) queda de conexão · [B1](#b1-helpers-de-entrada-para-números-booleanos-e-listas) helpers de entrada · [D1](#d1-seed-com-um-dia-de-movimento) seed mais rico | Baratos e aceleram todo o resto |
| **Sprint 2** | [B2](#b2-fonte-única-das-permissões-das-telas) permissões numa fonte só · [F2](#f2-utilitários-el-e-formatar) utilitários `el()` e `formatar` · [P3](#p3-matriz-de-rastreabilidade) rastreabilidade · [S1](#s1-limite-de-tentativas-de-login) limite de login | Antes de as telas se multiplicarem |
| **Sprint 3** | [B3](#b3-máquina-de-estados-do-pedido) máquina de estados · [B4](#b4-trava-otimista-na-edição-de-pedido) trava otimista · [F3](#f3-padrão-estado--desenhar-para-telas-complexas) padrão estado → desenhar · [N2](#n2-aviso-de-pedido-pronto-para-o-garçom) aviso de pedido pronto | Pedidos e cozinha são o coração do sistema |
| **Sprint 4** | [N3](#n3-fechamento-de-caixa-e-painel-do-dia) fechamento de caixa · [N4](#n4-conta-e-comprovante-para-imprimir) impressão da conta · [O1](#o1-backup-diário-rnf04) backup | Fecham o ciclo financeiro (HU08, HU11) |
| **Antes da entrega** | [O2](#o2-configuração-de-produção) produção · [D2](#d2-migrations-numeradas) migrations · [P4](#p4-versões-por-sprint-e-changelog) versões e changelog · [P6](#p6-diagramas-que-faltam-na-documentação) diagramas | Instalar na pizzaria e apresentar |
| **Se sobrar tempo** | [N1](#n1-instalar-no-celular-pwa) PWA · [N5](#n5-tempo-de-preparo-na-cozinha) tempo de preparo · [N6](#n6-item-esgotado-no-dia) item esgotado · [T1](#t1-xdebug-para-depurar-passo-a-passo) Xdebug | Diferenciais |

---

## 1. Backend

### B1. Helpers de entrada para números, booleanos e listas

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 1

**Hoje:** cada handler repete `filter_var(campo_texto($dados, 'x'), FILTER_VALIDATE_INT)` e as checagens de `is_bool` e `array_is_list` (veja o exemplo de mesas no guia). Com 9 módulos, isso vai se repetir dezenas de vezes, cada vez de um jeito.

**Proposta:** completar `core/http.php` com helpers que já respondem 400 quando o tipo está errado:

```php
/** Inteiro do corpo JSON: aceita 4 ou "4". Ausente ou vazio -> null; inválido -> 400. */
function campo_inteiro(array $dados, string $campo): ?int
{
    if (!array_key_exists($campo, $dados) || $dados[$campo] === '' || $dados[$campo] === null) {
        return null;
    }
    $valor = filter_var($dados[$campo], FILTER_VALIDATE_INT);
    if ($valor === false || is_bool($dados[$campo])) {
        erro(400, "O campo \"{$campo}\" deve ser um número inteiro.");
    }
    return $valor;
}

function campo_booleano(array $dados, string $campo, bool $padrao): bool
{
    $valor = $dados[$campo] ?? $padrao;
    if (!is_bool($valor)) {
        erro(400, "O campo \"{$campo}\" deve ser true ou false.");
    }
    return $valor;
}

/** Lista de inteiros (ex.: ids de mesas), sem repetidos. */
function campo_lista_inteiros(array $dados, string $campo): array
{
    $valor = $dados[$campo] ?? [];
    if (!is_array($valor) || !array_is_list($valor)) {
        erro(400, "O campo \"{$campo}\" deve ser uma lista.");
    }
    $inteiros = [];
    foreach ($valor as $item) {
        $numero = filter_var($item, FILTER_VALIDATE_INT);
        if ($numero === false || is_bool($item)) {
            erro(400, "O campo \"{$campo}\" deve conter só números inteiros.");
        }
        $inteiros[] = $numero;
    }
    return array_values(array_unique($inteiros));
}
```

O handler fica assim:

```php
$numero     = campo_inteiro($dados, 'numero');            // null se não veio → a regra diz "obrigatório"
$ativa      = campo_booleano($dados, 'ativa', true);
$idsMesas   = campo_lista_inteiros($dados, 'mesas');
```

Testado: `4` e `"7"` viram int, campo ausente vira `null`, `[3, "3", 5]` vira `[3, 5]` e `"abc"` responde `400 {"erro":"O campo \"n\" deve ser um número inteiro."}`.

---

### B2. Fonte única das permissões das telas

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 2

**Hoje:** quem pode abrir cada tela está em `TELAS` (`navegacao.js`), e quem pode chamar cada rota está em `routes.php`. Duas listas que precisam bater ([trade-off 15](decisoes-e-trade-offs.md#15-permissões-das-telas-duplicadas--fonte-única-no-backend)).

**Proposta (esboço):** o backend calcula as telas permitidas e devolve no `/autenticacao/me`:

```php
// backend/src/core/telas.php — a ÚNICA lista de quem abre cada tela
const TELAS_FUNCOES = [
    'inicio'       => [],
    'comandas'     => ['garcom', 'caixa'],
    'mesas'        => ['garcom', 'caixa'],
    'reservas'     => ['caixa'],
    'cozinha'      => ['cozinha'],
    'pagamentos'   => ['caixa'],
    'cardapio'     => [],
    'funcionarios' => ['administrador'],
    // ...
];

function telas_permitidas(array $usuario): array
{
    return array_keys(array_filter(
        TELAS_FUNCOES,
        fn (array $funcoes) => $funcoes === [] || usuario_tem_funcao($usuario, $funcoes)
    ));
}
// em usuario_logado() / autenticacao_me: $usuario['telas'] = telas_permitidas($usuario);
```

No front, `podeAcessar(usuario, chave)` vira `usuario.telas.includes(chave)`, e `TELAS` passa a guardar só título e descrição.

---

### B3. Máquina de estados do pedido

**Esforço** P · **Impacto** ⭐⭐⭐ · **Quando** sprint 3 (HU06, HU07)

**Problema que evita:** com `if`s espalhados, é fácil permitir `pronto → cancelado` (contra a RN06) ou `pendente → entregue` (pulando a cozinha).

**Proposta:** as transições permitidas ficam numa constante em `pedidos/rules.php`, e uma função decide:

```php
/** Para cada status, os próximos permitidos (seção 3.1 da especificação). */
const PEDIDOS_TRANSICOES = [
    'pendente'   => ['em_preparo', 'cancelado'],
    'em_preparo' => ['pronto', 'cancelado'],
    'pronto'     => ['entregue'],
    'entregue'   => [],
    'cancelado'  => [],
];

function pedidos_validar_transicao(string $atual, string $novo): ?string
{
    if (!array_key_exists($novo, PEDIDOS_TRANSICOES)) {
        return 'Status inválido.';
    }
    if (!in_array($novo, PEDIDOS_TRANSICOES[$atual] ?? [], true)) {
        return "Não é possível mudar um pedido de \"{$atual}\" para \"{$novo}\".";
    }
    return null;
}

/** RN06: só pedido pendente ou em preparo pode ser editado. */
function pedidos_pode_editar(string $status): bool
{
    return in_array($status, ['pendente', 'em_preparo'], true);
}
```

O fluxo inteiro fica visível em 7 linhas, e é exatamente o tipo de função que se testa com [Q1](#q1-testes-das-regras-sem-bibliotecas). O mesmo padrão serve para comandas (`aberta → encerrada`).

---

### B4. Trava otimista na edição de pedido

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 3 (HU07)

**Problema:** dois garçons abrem o mesmo pedido; o primeiro muda a quantidade e salva; o segundo salva em seguida e **desfaz** a mudança do primeiro sem perceber.

**Proposta (esboço):** uma coluna `versao` em `pedidos`, enviada pela tela e conferida no `UPDATE`:

```sql
ALTER TABLE pedidos ADD versao INT UNSIGNED NOT NULL DEFAULT 1;  -- no 001-schema.sql
```

```php
// queries.php — só atualiza se ninguém alterou desde que a tela carregou
function pedidos_atualizar(int $idPedido, int $versaoLida, ...): bool
{
    return executar(
        'UPDATE pedidos SET ..., versao = versao + 1 WHERE id_pedido = ? AND versao = ?',
        [..., $idPedido, $versaoLida]
    ) === 1;
}
// handler: if (!pedidos_atualizar(...)) erro(409, 'Este pedido foi alterado por outra pessoa. Recarregue e tente de novo.');
```

Como `versao` sempre muda, o MariaDB sempre conta 1 linha afetada quando a versão bate; a armadilha das "0 linhas com os mesmos valores" (guia, seção 8) não acontece aqui.

---

### B5. Erros de validação por campo

**Esforço** P · **Impacto** ⭐ · **Quando** quando fizer os formulários grandes (funcionários, cardápio)

**Hoje:** a API devolve **uma** mensagem por vez. Num cadastro com 6 campos, o usuário corrige um erro, envia e descobre o próximo.

**Proposta (esboço):** as regras devolvem um array `campo => mensagem`, e a resposta inclui todos:

```json
{ "erro": "Confira os campos destacados.", "campos": { "cpf": "CPF já cadastrado no sistema.", "sobrenome": "Informe o sobrenome." } }
```

O front mostra cada mensagem ao lado do campo (`ErroApi` passaria a guardar `campos`). Mantém compatibilidade: quem só lê `erro` continua funcionando.

---

### B6. Auditoria geral de ações sensíveis

**Esforço** M · **Impacto** ⭐⭐ · **Quando** sprint 4

**Hoje:** só os pedidos têm histórico (`pedido_historico`). Ações como **mudar preço**, **alterar a senha de um funcionário**, **inativar funcionário** ou **login com falha** não deixam rastro.

**Proposta (esboço):** uma tabela genérica e um helper no núcleo:

```sql
CREATE TABLE auditoria (
    id_auditoria   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_funcionario INT UNSIGNED NULL,          -- NULL em login com falha
    acao           VARCHAR(50)  NOT NULL,      -- 'comanda.cancelar', 'cardapio.preco', 'login.falha'
    entidade_id    INT UNSIGNED NULL,
    detalhes       TEXT         NULL,          -- ex.: 'preço 45.00 -> 48.00'
    criado_em      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_auditoria_acao (acao, criado_em)
);
```

Agrega à apresentação ("o sistema registra quem fez cada ação sensível") e ajuda a pizzaria a investigar divergências de caixa.

---

## 2. Frontend

### F1. Tratar queda de conexão no `api()`

**Esforço** P · **Impacto** ⭐⭐⭐ · **Quando** sprint 1

**Problema real:** quando o Wi-Fi do garçom cai, o `fetch` lança `TypeError: Failed to fetch`. O `api()` atual não trata isso, e a tela de login mostraria **"Failed to fetch"**, em inglês e sem explicação. No salão, com Wi-Fi instável, isso vai acontecer.

**Proposta:** envolver o `fetch` em `assets/js/api.js`:

```js
let resposta;
try {
  resposta = await fetch('/api' + caminho, { /* ...igual a hoje... */ });
} catch {
  // Wi-Fi caiu ou servidor fora do ar: o fetch rejeita com "Failed to fetch" (em inglês)
  throw new ErroApi(0, 'Sem conexão com o servidor. Verifique a rede e tente de novo.', 'SEM_CONEXAO');
}
```

Testado: simulando a falha de rede, o erro vira `status 0`, `codigo SEM_CONEXAO` e a mensagem em português. Um passo além: o polling mostra um aviso fixo "Sem conexão — tentando de novo…" enquanto a rede não volta, para a cozinha não olhar uma fila desatualizada achando que está tudo certo.

---

### F2. Utilitários `el()` e `formatar`

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 2

**Hoje:** montar um cartão exige 10 a 15 linhas de `createElement`/`textContent`/`append` (veja `cardapio/index.js`), e o `Intl.NumberFormat` é criado dentro da tela.

**Proposta:** `assets/js/el.js`:

```js
/**
 * Cria um elemento em uma linha. Textos sempre via textContent (seguro contra XSS).
 *   el('h2', { className: 'titulo' }, 'Mesa 4')
 *   el('button', { type: 'button', onclick: salvar }, 'Salvar')
 *   el('ul', {}, itens.map((i) => el('li', {}, i.nome)))
 */
export function el(tag, propriedades = {}, filhos = []) {
  const elemento = document.createElement(tag);
  for (const [nome, valor] of Object.entries(propriedades)) {
    if (nome.startsWith('on') && typeof valor === 'function') {
      elemento.addEventListener(nome.slice(2), valor);
    } else if (nome === 'dataset') {
      Object.assign(elemento.dataset, valor);
    } else {
      elemento[nome] = valor;
    }
  }
  for (const filho of [filhos].flat()) {
    elemento.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return elemento;
}
```

O cartão da mesa do guia cairia de 14 para 5 linhas:

```js
const criarCartao = (mesa) => el('article', { className: 'card mesa' }, [
  el('h2', {}, `Mesa ${mesa.numero}`),
  el('p', {}, `${mesa.capacidade} lugares`),
  el('span', { className: `selo ${SELOS[mesa.situacao]}` }, mesa.situacao),
]);
```

E `assets/js/formatar.js`, para todas as telas mostrarem dinheiro e horário do mesmo jeito:

```js
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** 45.9 ou "45.90" -> "R$ 45,90" */
export const formatarMoeda = (valor) => moeda.format(Number(valor));

/** "2026-10-20 19:30:00" (como vem do banco) -> "19:30" */
export const formatarHora = (texto) => hora.format(new Date(texto.replace(' ', 'T')));

/** "2026-10-20 19:30:00" -> "20/10/2026, 19:30" */
export const formatarDataHora = (texto) => dataHora.format(new Date(texto.replace(' ', 'T')));

/** Minutos desde um horário do banco: "há 12 min" na fila da cozinha */
export const minutosDesde = (texto) => Math.floor((Date.now() - new Date(texto.replace(' ', 'T'))) / 60000);
```

Testado: `formatarMoeda('45.90')` → `R$ 45,90`, `formatarHora('2026-10-20 19:30:00')` → `19:30`, `formatarDataHora(...)` → `20/10/2026, 19:30`.

---

### F3. Padrão "estado → desenhar" para telas complexas

**Esforço** M · **Impacto** ⭐⭐⭐ · **Quando** sprint 3 (HU05, a tela de novo pedido)

**Problema:** a tela de novo pedido tem itens, quantidades, adicionais por item, observações e total. Atualizar o DOM à mão a cada clique ("aumentar a quantidade do item 2 e recalcular o total") vira uma fonte de bugs.

**Proposta (esboço):** a tela guarda um **objeto de estado** e tem **uma** função que redesenha tudo a partir dele. Cada evento só muda o estado e chama `desenhar()`:

```js
const estado = { itens: [] }; // [{ id_item, nome, preco, quantidade, adicionais: [...], observacao }]

function desenhar() {
  lista.replaceChildren(...estado.itens.map(criarLinhaItem));
  total.textContent = formatarMoeda(calcularTotal(estado.itens));
  botaoEnviar.disabled = estado.itens.length === 0;
}

function adicionarItem(item) { estado.itens.push({ ...item, quantidade: 1, adicionais: [], observacao: '' }); desenhar(); }
function mudarQuantidade(indice, delta) { /* altera estado.itens[indice] */ desenhar(); }
```

É a mesma ideia de React/Vue, sem biblioteca. O total exibido é só uma **prévia**: o valor oficial é calculado pelo backend com os preços do banco (nunca confie no preço que vem do navegador).

---

### F4. Confirmação e motivo com `<dialog>`

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 3

Cancelar pedido ou comanda exige **motivo** (CA05) e não deve acontecer com um toque acidental. O elemento nativo `<dialog>` resolve sem biblioteca (e funciona com a CSP, porque o `confirm()` do navegador não deixa digitar motivo e tem visual fora do tema):

```html
<dialog id="dialogo-cancelar">
  <form method="dialog">
    <h2>Cancelar pedido</h2>
    <label>Motivo <input name="motivo" required maxlength="255"></label>
    <button class="btn btn-secundario" value="voltar" formnovalidate>Voltar</button>
    <button class="btn" value="confirmar">Cancelar pedido</button>
  </form>
</dialog>
```

```js
dialogo.showModal();
dialogo.addEventListener('close', () => { if (dialogo.returnValue === 'confirmar') { /* api(...) com o motivo */ } }, { once: true });
```

---

### F5. Verificação de tipos com JSDoc, sem build

**Esforço** P · **Impacto** ⭐ · **Quando** qualquer momento

Adicionar `// @ts-check` no topo de um `.js` faz o VS Code apontar erros (propriedade inexistente, argumento errado) usando os comentários JSDoc que já existem, **sem TypeScript e sem build**:

```js
// @ts-check
/** @param {{ numero: number, capacidade: number, situacao: 'livre'|'ocupada'|'reservada'|'inativa' }} mesa */
function criarCartao(mesa) { /* o editor avisa se você escrever mesa.numro */ }
```

---

### F6. Acessibilidade e uso no celular

**Esforço** P · **Impacto** ⭐⭐ · **Quando** em cada tela (critério de revisão)

O garçom usa o sistema **em pé, com uma mão, com pressa** (RNF01). Itens simples para o checklist de PR:

- Alvos de toque de **pelo menos 44 × 44 px** (botões de quantidade, status da cozinha).
- `inputmode="numeric"` em números (já usado no CPF) e `type="number"` em quantidades.
- `aria-live="polite"` em áreas que o polling atualiza (o exemplo de mesas já usa).
- Não depender **só de cor** nos selos: o texto ("ocupada") já está junto da cor.
- Testar com o zoom do navegador em 200% e no modo responsivo do DevTools (F12 → ícone de celular).

---

## 3. Banco de dados

### D1. Seed com um dia de movimento

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 1

> **Feito em 2026-11-17:** `database/init/004-seed-movimento.sql`. Não há "histórico de status" porque o schema não o guarda (D4 em decisoes-para-revisar); o histórico é o de edição/cancelamento.

**Hoje:** o seed tem funcionários, cardápio e mesas, mas nenhuma comanda, pedido ou pagamento. Quem for fazer a tela da cozinha ou de pagamentos começa com tudo vazio e precisa criar dados à mão.

**Proposta:** um `003-seed-movimento.sql` com comandas abertas e encerradas, pedidos em **todos** os status, histórico de status e pagamentos, mais uma reserva para hoje (para ver a mesa "reservada"). O SQL usado para testar os relatórios de [N3](#n3-fechamento-de-caixa-e-painel-do-dia) já é um bom começo.

---

### D2. Migrations numeradas

**Esforço** M · **Impacto** ⭐⭐⭐ (em produção) · **Quando** antes da primeira instalação real

> **Feito em 2026-11-17:** `database/migrations/` (com `aplicar.sh`), `database/init/002-migrations.sh` (banco novo) e `scripts/migrar.sh` (banco existente, com backup antes). O `001-schema.sql` foi congelado já, e não só na primeira instalação. Como usar: `database/README.md`.

Detalhado no [trade-off 17](decisoes-e-trade-offs.md#17-scripts-de-criação--down--v--migrations). Resumo do esboço:

```text
database/
├── init/001-schema.sql          ← linha de base (congelada após a 1ª instalação)
└── migrations/
    ├── 2026-11-03-adiciona-versao-pedidos.sql
    └── 2026-11-10-cria-auditoria.sql
```

Um script (`scripts/migrar.sh`) aplica, em ordem, as migrations que ainda não estão registradas numa tabela `migrations_aplicadas`. Nunca se edita uma migration que já foi aplicada; cria-se outra.

---

### D3. Disponibilidade do dia separada do "ativo"

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 2 ou 3

O UC03 FA01 fala em item **esgotado**. Usar `ativo = FALSE` para isso mistura duas coisas: "saiu do cardápio" (administrador) e "acabou hoje" (cozinha). Proposta: coluna `disponivel BOOLEAN` que a cozinha liga e desliga, e que volta a `TRUE` todo dia. Ver também [N6](#n6-item-esgotado-no-dia).

---

## 4. Qualidade e testes

### Q1. Testes das regras, sem bibliotecas

**Esforço** P · **Impacto** ⭐⭐⭐ · **Quando** sprint 1 (e um teste a cada regra nova)

> **Situação (2026-11-09): feito, com outro formato.** Cada módulo tem o seu arquivo `backend/testes/<modulo>_rules.php` (autenticacao, cardapio, comandas, cozinha, funcionarios, mesas, pagamentos e pedidos), com a própria função `verificar()` e código de saída 0/1. Não existe o `executar.php` abaixo; rode cada arquivo com `docker compose exec app php /var/www/backend/testes/<arquivo>`. O que segue fica como referência do desenho original.

**Por que agora:** a arquitetura já separa as regras em funções puras (`rules.php`). Testá-las custa pouco e pega o tipo de erro mais caro do projeto: uma regra de negócio que quebra sem ninguém perceber.

**Proposta:** um executor mínimo em `backend/testes/executar.php`, que carrega só os `rules.php` (não precisa de banco nem de servidor):

```php
<?php
// Executor de testes mínimo, sem bibliotecas.
// Rodar: docker compose exec app php /var/www/backend/testes/executar.php
// Só testa funções puras (rules.php): não precisa de banco nem de servidor.

declare(strict_types=1);

require __DIR__ . '/../src/core/http.php';
foreach (glob(__DIR__ . '/../src/modules/*/rules.php') as $arquivo) {
    require_once $arquivo;
}

$GLOBALS['falhas'] = 0;
$GLOBALS['total'] = 0;

/** Compara o valor obtido com o esperado e imprime o resultado. */
function esperar(string $descricao, mixed $obtido, mixed $esperado): void
{
    $GLOBALS['total']++;
    if ($obtido === $esperado) {
        echo "  ok    {$descricao}\n";
        return;
    }
    $GLOBALS['falhas']++;
    echo "  FALHA {$descricao}\n        esperado: " . var_export($esperado, true)
        . "\n        obtido:   " . var_export($obtido, true) . "\n";
}

foreach (glob(__DIR__ . '/*_teste.php') as $arquivo) {
    echo basename($arquivo) . "\n";
    require $arquivo;
}

echo "\n{$GLOBALS['total']} testes, {$GLOBALS['falhas']} falha(s)\n";
exit($GLOBALS['falhas'] > 0 ? 1 : 0); // código de saída != 0 faz o CI falhar
```

Um arquivo de teste por módulo, por exemplo `backend/testes/autenticacao_teste.php` (testando o código **que já existe** no projeto):

```php
<?php
// Testes de backend/src/modules/autenticacao/rules.php

esperar('CPF com pontuação vira só dígitos', autenticacao_normalizar_cpf('123.456.789-09'), '12345678909');
esperar('senha curta é recusada', autenticacao_validar_nova_senha('1234567', 'antiga123'), 'A senha deve ter pelo menos 8 caracteres.');
esperar('senha igual à atual é recusada', autenticacao_validar_nova_senha('antiga123', 'antiga123'), 'A nova senha deve ser diferente da atual.');
esperar('senha válida passa', autenticacao_validar_nova_senha('nova-senha-1', 'antiga123'), null);
esperar('senha confere com o hash', autenticacao_senha_confere('segredo99', password_hash('segredo99', PASSWORD_DEFAULT)), true);
esperar('funcionário inexistente nunca confere', autenticacao_senha_confere('qualquer', null), false);
```

Saída real ao rodar (com os testes de [B3](#b3-máquina-de-estados-do-pedido) também):

```text
autenticacao_teste.php
  ok    CPF com pontuação vira só dígitos
  ok    senha curta é recusada
  ...
pedidos_teste.php
  ok    pendente -> em_preparo
  ok    pronto -> cancelado é proibido (RN06)
  ...

12 testes, 0 falha(s)
```

**Regra prática para o grupo:** toda RN implementada ganha pelo menos um teste do caso certo e um do caso proibido. Quando aparecer um bug numa regra, primeiro escreve-se o teste que falha, depois a correção.

---

### Q2. Integração contínua (GitHub Actions)

**Esforço** P · **Impacto** ⭐⭐⭐ · **Quando** sprint 1

A cada push e PR, o GitHub roda as verificações sozinho e mostra ✅ ou ❌ no PR. Ninguém precisa lembrar de rodar nada. Arquivo `.github/workflows/verificar.yml`:

```yaml
# Roda a cada push e pull request: sintaxe do PHP e do JS, testes das regras e a aplicação subindo de verdade.
name: Verificar

on:
  push:
    branches: [dev, main]
  pull_request:

jobs:
  verificar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Sintaxe do PHP
        run: find backend -name '*.php' -print0 | xargs -0 -n1 php -l

      - name: Sintaxe do JavaScript
        run: |
          for f in $(find frontend -name '*.js'); do
            cp "$f" /tmp/verificar.mjs && node --check /tmp/verificar.mjs || exit 1
          done

      - name: Testes das regras
        run: for f in backend/testes/*.php; do php "$f" || exit 1; done

      - name: Subir a aplicação e conferir a API
        run: |
          cp .env.example .env
          docker compose up -d --build --wait
          curl --fail --silent --retry 10 --retry-connrefused --retry-delay 2 http://localhost:8090/api/saude
          curl --silent -o /dev/null -w '%{http_code}' http://localhost:8090/api/cardapio | grep -q 401

      - name: Logs em caso de falha
        if: failure()
        run: docker compose logs
```

O passo "Testes das regras" depende de [Q1](#q1-testes-das-regras-sem-bibliotecas). Combine com [P5](#p5-proteger-as-branches-main-e-dev) para impedir merge com ❌.

---

### Q3. Teste de fumaça da interface

**Esforço** M · **Impacto** ⭐⭐ · **Quando** sprint 3 ou 4

Um script que abre o navegador sem janela (Chromium *headless*), faz login com cada função e confere os fluxos principais. Foi assim que a base e o exemplo de mesas foram validados (16 + 7 verificações). Dá para fazer sem bibliotecas, falando direto com o Chromium pelo protocolo DevTools, ou adotar o Playwright **só para testes** (fica fora do código do sistema, então não fere a decisão de não usar bibliotecas no produto).

---

### Q4. Definição de Pronto (Definition of Done)

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 1

Combinar, por escrito, quando uma HU está **pronta**. Sugestão para `docs/fluxo-de-desenvolvimento.md`:

- Todos os critérios de aceitação (CAs) da HU conferidos no navegador, com cada função envolvida.
- Rota protegida testada: sem login dá 401; função errada dá 403.
- Regras novas com teste em `backend/testes/`.
- CI verde e PR aprovado por outra pessoa.
- Endpoint marcado ✔ e mudanças de banco registradas na `especificacao.md`.
- Demonstrável na review da sprint.

---

## 5. Ferramentas de desenvolvimento

### T1. Xdebug para depurar passo a passo

**Esforço** P · **Impacto** ⭐⭐ · **Quando** quando alguém travar num bug difícil

Com o Xdebug, o VS Code para **na linha** do PHP e mostra o valor de cada variável, em vez de encher o código de `error_log`. Esboço: instalar a extensão no Dockerfile só no ambiente de desenvolvimento (`pecl install xdebug`), configurar `xdebug.mode=debug` e `xdebug.client_host=host.docker.internal`, e usar a extensão "PHP Debug" do VS Code com o mapeamento `/var/www/backend` → `${workspaceFolder}/backend`. Vale como aprendizado: depurar passo a passo é uma habilidade que serve para qualquer linguagem.

### T2. Coleção de requisições da API

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 1

Um arquivo `docs/api.http` com exemplos de cada endpoint, executáveis com um clique pela extensão **REST Client** do VS Code. Serve de documentação viva da API e de teste rápido sem navegador:

```http
@base = http://localhost:8090/api

### Login como caixa
POST {{base}}/autenticacao/login
Content-Type: application/json

{ "cpf": "222.222.222-22", "senha": "senha123" }

### Cardápio (usa o cookie do login acima)
GET {{base}}/cardapio
```

### T3. Extensões recomendadas do VS Code

**Esforço** P · **Impacto** ⭐ · **Quando** sprint 1

Um `.vscode/extensions.json` faz o VS Code sugerir as mesmas extensões para todos: EditorConfig, PHP Intelephense, Docker, REST Client e PHP Debug. **Atenção:** hoje `.vscode/` está no `.gitignore`, e o Git não consegue abrir exceção dentro de uma pasta inteira ignorada. Seria preciso trocar a linha `.vscode/` por `.vscode/*` e acrescentar `!.vscode/extensions.json` logo abaixo.

### T4. Atalhos de comandos

**Esforço** P · **Impacto** ⭐ · **Quando** opcional

Um `Makefile` (ou scripts em `scripts/`) com os comandos frequentes: `make up`, `make logs`, `make banco` (console do MariaDB), `make testes`, `make recriar-banco`. No Windows, o `make` funciona dentro do WSL.

---

## 6. Segurança

### S1. Limite de tentativas de login

**Esforço** M · **Impacto** ⭐⭐⭐ · **Quando** sprint 2 (antes de produção, no máximo)

**Hoje:** dá para tentar senhas sem limite. Como o login é o CPF (um dado previsível), adivinhar a senha de um funcionário é só questão de tentativas.

**Proposta (esboço):**

```sql
CREATE TABLE tentativas_login (
    cpf         CHAR(11)    NOT NULL,
    tentativa_em DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_tentativas (cpf, tentativa_em)
);
```

No login: se houver **5 falhas nos últimos 15 minutos** para aquele CPF, responder `429 "Muitas tentativas. Aguarde 15 minutos."` sem nem conferir a senha. Uma falha grava uma linha; o sucesso apaga as linhas daquele CPF. As regras (limite, janela) ficam em `autenticacao/rules.php`, testáveis com [Q1](#q1-testes-das-regras-sem-bibliotecas).

### S2. Encerrar sessão por inatividade

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 2

A sessão dura até 12 h. Num computador compartilhado (o do caixa), alguém pode sair sem clicar em "Sair". Proposta: guardar `$_SESSION['ultima_atividade']` e, em `usuario_logado()`, encerrar a sessão se passou, por exemplo, 2 h sem uso. Para os tablets dos garçons, talvez a regra seja diferente: vale decidir com o grupo.

### S3. LGPD na prática

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 1 (HU09) em diante

O RNF06 cita a LGPD. Medidas concretas e baratas:

- **Mostrar o CPF mascarado** nas listagens (`***.456.789-**`) e completo só na edição.
- **Telefone do cliente** na reserva só quando necessário, e apagar (anonimizar) reservas antigas, por exemplo após 6 meses.
- **Anonimizar** em vez de apagar quando um ex-funcionário pedir a exclusão (o histórico de pedidos precisa continuar apontando para alguém).
- Uma seção curta na documentação explicando **quais dados pessoais** o sistema guarda e **por quê**. Isso conta pontos na avaliação de engenharia de software.

### S4. Cabeçalhos extras com HTTPS

**Esforço** P · **Impacto** ⭐ · **Quando** em produção ([O2](#o2-configuração-de-produção))

Com HTTPS ativo: `Strict-Transport-Security` (força HTTPS), `Permissions-Policy` (desliga câmera, microfone e localização, que o sistema não usa). O cookie já vira `Secure` sozinho quando há HTTPS.

---

## 7. Funcionalidades que agregam ao produto

Ideias que vão **além** do backlog atual. Todas precisam passar pelo Product Owner e virar HU antes de entrar numa sprint.

### N1. Instalar no celular (PWA)

**Esforço** P · **Impacto** ⭐⭐

Um `manifest.json` (nome, ícone, cor do tema) permite ao garçom **"Adicionar à tela inicial"**: o sistema abre em tela cheia, como um aplicativo, sem loja e sem nova tecnologia. Atende ao espírito da RT04 ("não é obrigatório um aplicativo") com custo mínimo. **Modo offline não é recomendado**: um pedido anotado sem conexão e sincronizado depois cria conflitos difíceis de resolver.

### N2. Aviso de pedido pronto para o garçom

**Esforço** M · **Impacto** ⭐⭐⭐

O CA06 pede que "pronto" apareça "em tempo real no painel de acompanhamento do garçom", mas nenhuma tela do backlog é esse painel. Proposta: uma área **"Meus pedidos prontos"** (pedidos `pronto` das comandas que o garçom abriu), atualizada por polling, com **vibração** (`navigator.vibrate`, que funciona no Android, mas não no iPhone) e destaque visual quando algo novo fica pronto. Resolve o problema central da pizzaria: o garçom não sabe quando buscar o prato.

### N3. Fechamento de caixa e painel do dia

**Esforço** M · **Impacto** ⭐⭐⭐

Amplia a HU11 com o que o caixa e a gerente usam no fim do expediente. Os dados **já existem** no banco. SQLs testados (com um dia de movimento simulado, conferindo os valores à mão):

```sql
-- Fechamento de caixa: total por forma de pagamento + total geral (linha com NULL)
SELECT forma_pagamento, COUNT(*) AS comandas, SUM(valor_total) AS total
  FROM pagamentos
 WHERE pago_em >= ? AND pago_em < ? + INTERVAL 1 DAY
 GROUP BY forma_pagamento WITH ROLLUP;
-- pix 2 156.00 · cartao_credito 1 93.00 · NULL 3 249.00
```

```sql
-- Itens mais vendidos no dia (só comandas encerradas, sem itens/pedidos cancelados)
SELECT i.nome, SUM(pi.quantidade) AS unidades, SUM(pi.quantidade * pi.preco_unitario) AS faturamento
  FROM pedido_itens pi
  JOIN itens_cardapio i ON i.id_item = pi.id_item   -- o nome não é copiado no pedido
  JOIN pedidos p  ON p.id_pedido  = pi.id_pedido AND p.status <> 'cancelado'
  JOIN comandas c ON c.id_comanda = p.id_comanda AND c.status = 'encerrada'
 WHERE pi.cancelado = FALSE
   AND c.encerrada_em >= ? AND c.encerrada_em < ? + INTERVAL 1 DAY
 GROUP BY pi.id_item, i.nome
 ORDER BY unidades DESC
 LIMIT 10;
```

```sql
-- Ticket médio do dia
SELECT ROUND(AVG(valor_total), 2) AS ticket_medio
  FROM pagamentos
 WHERE pago_em >= ? AND pago_em < ? + INTERVAL 1 DAY;
```

> Repare no filtro de data: `pago_em >= dia AND pago_em < dia + 1` em vez de `DATE(pago_em) = dia`. Assim o banco consegue usar o índice `idx_pagamentos_pago_em`. Como a data aparece em dois `?`, passe-a duas vezes: `consultar($sql, [$dia, $dia])`.

Os números podem ser mostrados em `.card`s grandes. Um gráfico de vendas por hora seria um bom diferencial na apresentação (ver a nota sobre bibliotecas no fim).

### N4. Conta e comprovante para imprimir

**Esforço** P · **Impacto** ⭐⭐

O UC05 fala em "gerar o comprovante". Sem biblioteca: uma página `pagamentos/comprovante.html?comanda=12` com estilos de impressão e um botão que chama `window.print()`:

```css
@media print {
  .cabecalho, .btn { display: none; }                       /* esconde o que não é papel */
  body { background: #fff; color: #000; font-size: 12pt; }  /* tema claro para imprimir */
  @page { size: 80mm auto; margin: 4mm; }                   /* impressora térmica de cupom */
}
```

O mesmo vale para a **conta** antes do pagamento ("a conta da mesa 4, por favor"). Deixe claro na tela que é um comprovante **não fiscal**: a nota fiscal está fora do escopo.

### N5. Tempo de preparo na cozinha

**Esforço** P · **Impacto** ⭐⭐

O `pedido_historico` já registra a hora de cada mudança de status. Sem nenhuma tabela nova, dá para mostrar na fila da cozinha **há quanto tempo** cada pedido espera (`minutosDesde()` de [F2](#f2-utilitários-el-e-formatar)), destacando os atrasados, e calcular o tempo médio de preparo do dia:

```sql
-- Tempo médio entre "em preparo" e "pronto" (testado: 20 min para pedidos de 20, 30 e 10 min)
SELECT ROUND(AVG(TIMESTAMPDIFF(MINUTE, inicio.criado_em, fim.criado_em)), 1) AS minutos_em_preparo
  FROM pedido_historico inicio
  JOIN pedido_historico fim
    ON fim.id_pedido = inicio.id_pedido
   AND fim.detalhes = 'em_preparo -> pronto'
 WHERE inicio.detalhes = 'pendente -> em_preparo'
   AND inicio.criado_em >= ? AND inicio.criado_em < ? + INTERVAL 1 DAY;
```

Para isso funcionar, o texto de `detalhes` precisa seguir **sempre** o formato `"<antigo> -> <novo>"`. Outra opção, mais robusta, é ter colunas `status_anterior`/`status_novo` em `pedido_historico`.

### N6. Item esgotado no dia

**Esforço** P · **Impacto** ⭐⭐

A cozinha marca "acabou a calabresa" e o item some (ou aparece riscado) na tela de novo pedido de todos os garçons, via polling. Evita o garçom anotar, a cozinha recusar e o cliente esperar à toa (UC03 FA01). Depende de [D3](#d3-disponibilidade-do-dia-separada-do-ativo).

### N7. Busca e filtros

**Esforço** P · **Impacto** ⭐⭐

O protótipo de comandas tem uma **barra de busca**. Filtrar a lista já carregada por nome do cliente ou número da mesa é feito **no navegador**, sem nova rota (um `input` + `filter`). O histórico (HU11), que cresce todo dia, precisa de filtro por data **na API** (`GET /pagamentos?data=2026-10-20`).

### N8. Perguntas de negócio para levar à pizzaria

Não são código, mas mudam o modelo. Melhor perguntar **antes** de implementar:

| Pergunta | Afeta |
| --- | --- |
| Vocês vendem pizza **meio a meio**? Como cobram (maior preço, média)? | Modelo de pedido ([trade-off 25](decisoes-e-trade-offs.md#25-tabela-de-adicionais--item-pai-no-próprio-pedido)) |
| Cobram **taxa de serviço** (10%)? É opcional? | Total da comanda e pagamento |
| Aceitam **pagamento com duas formas** (parte PIX, parte cartão)? | Tabela `pagamentos` |
| Existem **tamanhos** (broto, média, grande) com preços diferentes? | Cardápio inteiro |
| Dão **desconto** ou **cortesia**? Quem pode autorizar? | Pagamento e auditoria |
| A cozinha tem uma tela fixa ou usa papel impresso? | HU06, impressão |
| Quantos aparelhos usariam ao mesmo tempo? O Wi-Fi alcança o salão todo? | [F1](#f1-tratar-queda-de-conexão-no-api), polling |

**Tamanhos de pizza** merecem atenção especial: são quase universais em pizzarias e não aparecem em nenhum documento. Se existirem, o cardápio precisa de uma tabela de variações/preços por tamanho, e é muito melhor saber disso antes da HU02.

---

## 8. Processo e documentação (Engenharia de Software)

Itens que valorizam o projeto **como trabalho da disciplina**, além do código.

### P1. Modelos de pull request e de issue

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 1

O GitHub preenche a descrição do PR automaticamente com o arquivo `.github/pull_request_template.md`. Basta colocar nele o checklist que já está em [`fluxo-de-desenvolvimento.md`](../guia/fluxo-de-desenvolvimento.md), mais:

```markdown
## HU / critérios
HU__ — CA__, CA__

## Como testar
1. Entrar como ___ (CPF ___)
2. ...

## Uso de IA
- [ ] Não usei IA nesta mudança
- [ ] Usei IA em: ___ (e revisei/entendi o código gerado)
```

A seção **Uso de IA** cumpre o que o README promete ("as soluções sugeridas serão analisadas, compreendidas, adaptadas e validadas pela equipe") de forma verificável. Modelos de issue (`.github/ISSUE_TEMPLATE/`) para **HU** e **bug** padronizam o backlog.

### P2. Quadro Kanban no GitHub Projects

**Esforço** P · **Impacto** ⭐⭐⭐ · **Quando** sprint 1

A documentação cita Kanban e Scrum (seção 1.8). Colocar isso em prática no próprio GitHub: uma **issue por HU** (com os CAs como checklist), colunas *A fazer / Em andamento / Em revisão / Pronto*, **milestones = sprints** e **labels** por módulo e prioridade. Os PRs fecham as issues automaticamente (`Fecha #12` na descrição). Na apresentação, o quadro e o gráfico de progresso das milestones são **evidência** do processo.

### P3. Matriz de rastreabilidade

**Esforço** P · **Impacto** ⭐⭐⭐ · **Quando** sprint 2, atualizada a cada HU

Uma tabela que liga cada requisito ao que o implementa e ao que o verifica. É um artefato clássico de engenharia de software e responde na hora "onde o RF07 foi atendido?":

| Requisito | HU | CA | Endpoint | Tela | Regra (código) | Teste |
| --- | --- | --- | --- | --- | --- | --- |
| RF01 | HU01 | CA01 | `POST /autenticacao/login` | `autenticacao/login.html` | `autenticacao_senha_confere()` | `autenticacao_teste.php` |
| RN05 | HU03 | CA03 | `POST /reservas` | `reservas/` | `reservas_mesas_em_conflito()` | `reservas_teste.php` |
| … | | | | | | |

### P4. Versões por sprint e changelog

**Esforço** P · **Impacto** ⭐⭐ · **Quando** fim de cada sprint

O README lista "gerenciamento de configuração e versões" como conceito praticado. No fim de cada sprint, ao fazer o merge de `dev` em `main`, criar uma **tag** e uma **release** no GitHub:

```bash
git switch main && git pull
git tag -a v0.1.0 -m "Sprint 1 — Cadastros (HU01, HU09, HU13)"
git push origin v0.1.0
```

E um `CHANGELOG.md` com o que entrou em cada versão (Adicionado / Alterado / Corrigido). Isso documenta a evolução e permite voltar a qualquer sprint para a apresentação.

### P5. Proteger as branches `main` e `dev`

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 1

Em *Settings → Branches* do GitHub, exigir em `main` e `dev`: merge **só por PR**, **1 aprovação** e o **CI verde** ([Q2](#q2-integração-contínua-github-actions)). Transforma o combinado do fluxo de desenvolvimento em regra que o GitHub aplica.

### P6. Diagramas que faltam na documentação

**Esforço** M · **Impacto** ⭐⭐ · **Quando** antes da entrega

As seções 5.4 a 5.6 da documentação estão como "não foi passado em aula". Se o professor pedir mais tarde, o projeto já tem material:

- **Sequência** (5.6): os diagramas Mermaid do [guia](../guia/guia-do-desenvolvedor.md#41-o-caminho-de-uma-requisição) (requisição e login) podem ser adaptados.
- **Atividades** (5.5): o ciclo de vida do pedido (anotar → cozinha → pronto → entregue → pagamento) é um ótimo candidato.
- **Classes** (5.4): o código é procedural, então o equivalente honesto é um **diagrama de módulos/componentes** (módulos, suas funções públicas e dependências), ou o diagrama do **domínio** (as entidades do glossário).

O Mermaid é renderizado pelo próprio GitHub dentro dos `.md`, sem ferramenta extra.

### P7. Corrigir as inconsistências da documentação

**Esforço** P · **Impacto** ⭐⭐ · **Quando** sprint 1

A seção 8.3 da [especificação](especificacao.md#83-inconsistências-na-documentação) lista as divergências encontradas no PDF (numeração dos CAs, priorização com HUs inexistentes, 4 × 5 sprints, CA08 × RN02, estoque). Corrigi-las antes da próxima entrega evita perguntas na avaliação. Registrar também na seção 5.10 as alterações V2 do modelo.

---

## 9. Produção e operação

### O1. Backup diário (RNF04)

**Esforço** P · **Impacto** ⭐⭐⭐ · **Quando** sprint 4 (obrigatório antes de dados reais)

> **Feito em 2026-11-17:** o script está em `scripts/backup.sh` (versão abaixo, com a senha passada por variável de ambiente em vez da linha de comando) e o administrador também baixa a cópia em SQL e exporta os dados em JSON e planilha pela tela `backup/`. Falta só agendar o cron no servidor.

O RNF04 exige backup diário. Script testado (`scripts/backup.sh`), que faz o backup e confere se ele tem conteúdo:

```bash
#!/usr/bin/env bash
# Backup do banco (RNF04). Uso: ./scripts/backup.sh   (agendar 1x por dia com cron)
# Guarda os últimos 14 dias em backups/ (pasta fora do Git).
set -euo pipefail
cd "$(dirname "$0")/.."
source .env

mkdir -p backups
arquivo="backups/tudonamesa-$(date +%Y-%m-%d_%H%M).sql.gz"

# --single-transaction: cópia consistente sem travar o sistema em uso
docker compose exec -T db mariadb-dump --single-transaction --routines \
    -u root -p"$DB_ROOT_PASSWORD" "$DB_NAME" | gzip > "$arquivo"

# Um backup vazio é pior que nenhum: confere se tem conteúdo
if [ "$(gzip -dc "$arquivo" | grep -c 'CREATE TABLE')" -lt 10 ]; then
    echo "ERRO: backup incompleto em $arquivo" >&2
    exit 1
fi

find backups -name 'tudonamesa-*.sql.gz' -mtime +14 -delete
echo "Backup salvo: $arquivo ($(du -h "$arquivo" | cut -f1))"

# Restaurar (APAGA os dados atuais):
#   gzip -dc backups/ARQUIVO.sql.gz | docker compose exec -T db mariadb -u root -p"$DB_ROOT_PASSWORD" "$DB_NAME"
```

Agendamento diário às 3h (cron do servidor): `0 3 * * * /caminho/Tudo_Na_Mesa/scripts/backup.sh`.

No teste, apagamos todos os pagamentos, restauramos o backup e os 3 pagamentos voltaram, com a view funcionando. **Um backup só vale se a restauração foi testada.** Faça esse teste pelo menos uma vez antes de confiar nele. E guarde uma cópia **fora** do servidor (um backup no mesmo disco não sobrevive a um disco queimado).

### O2. Configuração de produção

**Esforço** M · **Impacto** ⭐⭐⭐ · **Quando** antes de instalar na pizzaria

O ambiente atual é de **desenvolvimento**. Para produção (esboço de um `compose.producao.yaml`):

| Desenvolvimento (hoje) | Produção |
| --- | --- |
| Código montado como volume | Código **copiado** para a imagem (versão fixa) |
| `opcache.revalidate_freq = 0` | OPcache sem checar arquivos (mais rápido) |
| Adminer disponível | Sem Adminer |
| HTTP em `localhost` | **HTTPS** (ex.: Caddy na frente: com um domínio público ele obtém o certificado sozinho; numa rede só local, usa um certificado interno instalado nos aparelhos) |
| Senhas de exemplo | Senhas fortes e únicas; seed **sem** usuários de teste |
| `docker compose up` manual | `restart: unless-stopped` (volta sozinho após queda de energia) |

E um script de seed de produção que cria só o administrador inicial, com uma senha definida na instalação.

### O3. Monitorar se está no ar

**Esforço** P · **Impacto** ⭐ · **Quando** após a instalação

O `/api/saude` já testa a API **e** o banco. Um serviço gratuito de monitoramento pode chamá-lo a cada 5 minutos e avisar por e-mail se cair (RNF04: disponível durante o expediente).

---

## O que **não** recomendamos agora

Ideias que parecem boas, mas custariam mais do que agregam neste projeto:

| Ideia | Por que não agora |
| --- | --- |
| Trocar para um framework (Laravel) ou para SPA (React) no meio do semestre | Custaria sprints de reescrita sem entregar nenhuma HU ([trade-offs 2 e 4](decisoes-e-trade-offs.md#2-php-procedural--php-orientado-a-objetos--framework)) |
| WebSocket para tempo real | Exige um servidor separado; o polling atende o RNF02 ([trade-off 8](decisoes-e-trade-offs.md#8-polling--sse--websocket)) |
| Modo offline com sincronização | Conflitos de pedidos difíceis de resolver; melhor tratar bem a queda de rede ([F1](#f1-tratar-queda-de-conexão-no-api)) |
| Microsserviços, filas, cache (Redis) | Resolvem problemas de escala que uma pizzaria não tem |
| ORM ou "query builder" próprio | SQL explícito é mais fácil de ler, revisar e aprender |
| TypeScript com build | O `@ts-check` ([F5](#f5-verificação-de-tipos-com-jsdoc-sem-build)) dá boa parte do benefício sem a etapa de build |
| Controle de estoque | Fora do escopo (seção 1.7 da documentação); entra só se o PO repriorizar |
| Emissão de nota fiscal, integração com iFood | Fora do escopo (RT07) e com complexidade legal |

**Sobre bibliotecas:** a decisão de não usar bibliotecas vale para o **produto**. Uma exceção pontual e consciente (por exemplo, uma biblioteca de gráficos para o painel de [N3](#n3-fechamento-de-caixa-e-painel-do-dia)) deve virar um **ADR** explicando o porquê, e exige liberar o domínio na CSP ou hospedar o arquivo no próprio projeto.

---

## Como transformar uma ideia daqui em trabalho

1. **Discutir** com o grupo e o Product Owner: resolve um problema real? Cabe na sprint?
2. **Funcionalidade nova** (seção 7) → vira **HU** com critérios de aceitação no backlog (e na documentação).
3. **Melhoria técnica** (seções 1 a 6 e 9) → vira **issue** com label `melhoria`; se mudar uma decisão, também um **ADR**.
4. **Implementar** numa branch própria, seguindo o [fluxo](../guia/fluxo-de-desenvolvimento.md).
5. **Atualizar este documento:** marcar o item como feito (✅ e a versão em que entrou) ou removê-lo se foi descartado, explicando o motivo.
