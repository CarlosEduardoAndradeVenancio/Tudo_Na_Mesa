# Guia do desenvolvedor — TudoNaMesa

Tudo o que você precisa saber para trabalhar no projeto: como ele está organizado, como cada parte funciona por dentro, quais práticas seguimos (e **por quê**) e um passo a passo completo para implementar uma história de usuário.

> **Como usar este guia:** leia as seções 1 a 3 uma vez para ter a visão geral. Depois use a seção 8 (tutorial) como receita ao implementar uma HU e a seção 11 (receitas rápidas) no dia a dia.
> Os exemplos completos das seções 8 (mesas) e 9 (reservas) e o SQL de total da seção 6.3 foram **executados e testados** antes de entrarem aqui (API, banco e navegador). Trechos com `...` são só ilustrativos.

| Documento | Para quê |
| --- | --- |
| **Este guia** | Aprender como tudo funciona, com exemplos |
| [`arquitetura-inicial.md`](../arquitetura/arquitetura-inicial.md) | Referência rápida da arquitetura |
| [`especificacao.md`](../arquitetura/especificacao.md) | Permissões, endpoints, regras por HU, alterações do banco, pontos em aberto |
| [`fluxo-de-desenvolvimento.md`](fluxo-de-desenvolvimento.md) | Branches, commits e pull requests |
| [`adr/`](../arquitetura/adr/0001-monorepo-com-fronteiras-cliente-servidor.md) | Decisões de arquitetura e alternativas rejeitadas |
| [`decisoes-e-trade-offs.md`](../arquitetura/decisoes-e-trade-offs.md) | Comparação de cada decisão com as alternativas e quando rever |
| [`melhorias-e-ideias.md`](../arquitetura/melhorias-e-ideias.md) | O que poderíamos melhorar ou adicionar, com roteiro por sprint |
| [`glossario.md`](../referencia/glossario.md) | Vocabulário do domínio (qual palavra usar para cada coisa) |
| [`como-rodar.md`](../comecando/como-rodar.md) | Subir o ambiente e resolver problemas comuns |

## Sumário

1. [Visão geral em um minuto](#1-visão-geral-em-um-minuto)
2. [Mapa do repositório](#2-mapa-do-repositório)
3. [Ambiente de desenvolvimento (Docker)](#3-ambiente-de-desenvolvimento-docker)
4. [Backend por dentro](#4-backend-por-dentro)
5. [Frontend por dentro](#5-frontend-por-dentro)
6. [Banco de dados](#6-banco-de-dados)
7. [Segurança: o que já está protegido e onde](#7-segurança-o-que-já-está-protegido-e-onde)
8. [Tutorial: implementando uma HU de ponta a ponta](#8-tutorial-implementando-uma-hu-de-ponta-a-ponta)
9. [Transações e concorrência (com demonstração)](#9-transações-e-concorrência-com-demonstração)
10. [Trabalho em equipe](#10-trabalho-em-equipe)
11. [Receitas rápidas](#11-receitas-rápidas)
12. [Erros comuns e como diagnosticar](#12-erros-comuns-e-como-diagnosticar)
13. [Glossário técnico](#13-glossário-técnico)

---

## 1. Visão geral em um minuto

O TudoNaMesa é uma aplicação web **multipágina** com uma **API JSON**, tudo servido por um único Apache:

```mermaid
flowchart LR
    N[Navegador] -->|/ e /features/...| F[frontend/<br>HTML, CSS, JS estáticos]
    N -->|/api/...| P[backend/public/index.php<br>front controller]
    P --> R[routes.php<br>rota + permissão]
    R --> H[handlers.php]
    H --> RU[rules.php<br>decide]
    H --> Q[queries.php<br>SQL]
    Q --> DB[(MariaDB)]
```

- A tela (HTML + JS) é carregada pelo navegador e **busca os dados na API** com `fetch`.
- A API recebe a requisição, confere **quem está logado e se pode fazer aquilo**, executa a regra e responde em JSON.
- Front e API estão no **mesmo endereço** (`localhost:8090` e `localhost:8090/api`), então o cookie de sessão funciona sem configuração extra e não há CORS.

**Restrições do projeto** (RT01 e ADR 0003): PHP 8.3 **procedural** (sem classes nem frameworks), HTML, CSS e JavaScript **puros** (sem bibliotecas nem etapa de build). Tudo em **português**: código, banco, comentários, mensagens e commits.

---

## 2. Mapa do repositório

```text
Tudo_Na_Mesa/
├── backend/
│   ├── public/index.php        ← única porta de entrada da API (3 linhas)
│   └── src/
│       ├── bootstrap.php       ← carrega tudo na ordem certa
│       ├── routes.php          ← ★ TODAS as rotas e quem pode usar cada uma
│       ├── core/               ← infraestrutura (raramente muda)
│       │   ├── http.php        ← ler JSON, responder JSON, erros
│       │   ├── db.php          ← conexão, consultas, transações
│       │   ├── auth.php        ← sessão, usuário logado, permissões
│       │   └── router.php      ← encontra a rota e chama o handler
│       └── modules/<modulo>/   ← ★ onde você vai trabalhar
│           ├── handlers.php    ← HTTP: entrada e saída
│           ├── rules.php       ← regras de negócio
│           └── queries.php     ← SQL
├── frontend/
│   ├── index.html · index.js   ← redireciona para o login ou o início
│   ├── assets/                 ← compartilhado entre telas
│   │   ├── css/global.css      ← cores, componentes (.card, .btn, .selo...)
│   │   └── js/                 ← api, navegacao, guard, layout, polling
│   └── features/<tela>/        ← ★ uma pasta por tela (mesmo nome do módulo)
├── database/
│   ├── init/001-schema.sql     ← linha de base das tabelas (congelada)
│   ├── init/003-seed.sql · 004-seed-movimento.sql  ← dados de teste
│   └── migrations/             ← ★ cada mudança de schema
├── docker/                     ← Dockerfile, Apache e php.ini
├── docs/                       ← documentação
└── compose.yaml · .env.example
```

As estrelas (★) marcam onde vocês vão mexer quase sempre. O `core/` é a fundação: só muda quando todo mundo concorda.

**Regra de ouro dos nomes:** a mesma área tem o mesmo nome em todo lugar. Exemplo para *comandas*:

| Camada | Onde |
| --- | --- |
| Tela | `frontend/features/comandas/` |
| Permissão da tela | `TELAS.comandas` em `frontend/assets/js/navegacao.js` |
| Rotas | `/api/comandas...` em `backend/src/routes.php` |
| Módulo | `backend/src/modules/comandas/` |
| Funções PHP | `comandas_abrir()`, `comandas_listar()`... |
| Tabela | `comandas` |

---

## 3. Ambiente de desenvolvimento (Docker)

### 3.1 O que roda

| Serviço | O que é | Detalhe importante |
| --- | --- | --- |
| `app` | Apache + PHP 8.3 | `frontend/` e `backend/` são **montados** (não copiados): salvou, recarregou |
| `db` | MariaDB 11.4 | Dados ficam no volume `db_data`; fuso `America/Sao_Paulo` |
| `adminer` | Painel web do banco | Só sobe com `--profile dev`; conecta no `db` do projeto |
| `phpmyadmin` | Outro painel web do banco | Só sobe com `--profile dev`; conecta no `db` do projeto |

### 3.2 Comandos do dia a dia

```bash
cp .env.example .env                 # 1ª vez (o compose não sobe sem ele)
docker compose up --build            # sobe tudo → http://localhost:8090
docker compose up -d                 # em segundo plano
docker compose logs -f app           # ★ erros do PHP aparecem AQUI
docker compose --profile dev up      # + Adminer (8091) e phpMyAdmin (8082)
docker compose down                  # para (mantém o banco)
docker compose down -v               # para e APAGA o banco
./scripts/migrar.sh                  # aplica migrations novas sem apagar o banco
```

### 3.3 Quando é preciso fazer o quê

| Você alterou… | Precisa… | Por quê |
| --- | --- | --- |
| `frontend/` ou `backend/` | Só recarregar a página (Ctrl+Shift+R se o navegador guardou cache) | As pastas são montadas no container |
| `database/migrations/` (sua ou de um colega) | `./scripts/migrar.sh` | Aplica só as pendentes, sem apagar os dados |
| Seeds (`database/init/00*-seed*.sql`) | `docker compose down -v` e `up` | O MariaDB só roda o `init/` quando o volume é **criado** |
| `docker/` (Dockerfile, Apache, php.ini) | `docker compose up --build` | Isso faz parte da imagem |
| `.env` | `docker compose up -d` (recria o container) | Variáveis são lidas na criação |

### 3.4 Usuários de teste (seed)

O login é o **CPF** (com ou sem pontuação):

| Função | CPF | Senha |
| --- | --- | --- |
| Administrador | `000.000.000-00` | `admin123` (troca obrigatória no 1º acesso) |
| Garçom | `111.111.111-11` | `senha123` |
| Caixa | `222.222.222-22` | `senha123` |
| Cozinha | `333.333.333-33` | `senha123` |

### 3.5 Ferramentas para depurar

```bash
# Testar um endpoint pelo terminal (guardando o cookie de sessão em um arquivo)
curl -c /tmp/c -X POST -H 'Content-Type: application/json' \
     -d '{"cpf":"22222222222","senha":"senha123"}' localhost:8090/api/autenticacao/login
curl -b /tmp/c localhost:8090/api/cardapio

# Abrir o console do banco
docker compose exec db mariadb -u tudonamesa -p tudonamesa

# Conferir a sintaxe de um arquivo PHP
docker compose exec app php -l /var/www/backend/src/modules/mesas/handlers.php
```

No navegador, **F12 → aba Rede (Network)** mostra cada chamada à API com o status e a resposta. É o primeiro lugar para olhar quando uma tela "não faz nada".

---

## 4. Backend por dentro

### 4.1 O caminho de uma requisição

Vamos seguir `GET /api/cardapio` do começo ao fim:

```mermaid
sequenceDiagram
    participant N as Navegador
    participant A as Apache
    participant I as public/index.php
    participant R as router.php
    participant AU as auth.php
    participant H as cardapio_listar()
    participant D as MariaDB
    N->>A: GET /api/cardapio (cookie tudonamesa=...)
    A->>I: FallbackResource
    I->>I: bootstrap.php (carrega núcleo, módulos, rotas)
    I->>R: sessao_iniciar() + despachar()
    R->>R: encontra a rota GET /cardapio
    R->>AU: exigir_acesso(LOGADO)
    AU->>D: relê o funcionário da sessão
    alt sem login
        AU-->>N: 401 {"erro": "É necessário fazer login."}
    end
    R->>H: cardapio_listar([])
    H->>D: SELECT ... (queries.php)
    H-->>N: 200 {"itens": [...]}
```

1. **Apache** (`docker/apache/000-default.conf`): tudo que começa com `/api` vai para `backend/public/`. Como `/api/cardapio` não é um arquivo, o `FallbackResource` entrega para o `index.php`.
2. **`public/index.php`**: carrega o `bootstrap.php`, inicia a sessão e chama `despachar()`. Só isso.
3. **`bootstrap.php`**: instala os tratadores de erro, carrega `core/`, depois **todos** os arquivos de `modules/*/` (com `glob`) e por fim `routes.php`.
4. **`despachar()`** (`core/router.php`): tira o `/api` do caminho, procura a rota, chama `exigir_acesso()` e depois o handler, passando os parâmetros da URL.
5. **O handler** faz o trabalho e termina com `resposta_json()` ou `erro()`. Essas duas funções **encerram a execução** (`exit`), por isso o tipo de retorno delas é `never`.

### 4.2 Funções do núcleo que você vai usar

**`core/http.php`: entrada e saída**

| Função | Uso |
| --- | --- |
| `entrada_json(): array` | Corpo da requisição decodificado. JSON inválido → 400 automático |
| `campo_texto($dados, 'campo'): string` | Lê um campo como texto (`''` se não veio). Lista/objeto → 400 automático |
| `resposta_json($dados, $status = 200)` | Responde e **encerra** |
| `erro($status, 'mensagem', $codigo = null)` | Responde `{"erro": "..."}` e **encerra** |

**`core/db.php`: banco**

| Função | Devolve |
| --- | --- |
| `consultar($sql, $params)` | Todas as linhas (lista de arrays associativos) |
| `consultar_um($sql, $params)` | A primeira linha ou `null` |
| `executar($sql, $params)` | Linhas afetadas (INSERT/UPDATE) |
| `ultimo_id()` | Id gerado pelo último INSERT |
| `transacao(function () { ... })` | O que a função devolver; desfaz tudo se algo falhar (seção 9) |
| `violou_restricao_unica($e, 'uq_...')` | Se a exceção foi aquela restrição UNIQUE (para responder 409) |

**`core/auth.php`: quem está logado**

| Função | Uso |
| --- | --- |
| `usuario_logado()` | `['id', 'nome', 'sobrenome', 'funcoes']` ou `null` |
| `usuario_tem_funcao($usuario, ['caixa'])` | Para regras que mudam conforme a função **dentro** de uma rota |

### 4.3 As três camadas de um módulo

Cada módulo separa **três responsabilidades diferentes**:

| Arquivo | Pergunta que responde | Pode | Não pode |
| --- | --- | --- | --- |
| `handlers.php` | "O que chegou e o que eu respondo?" | Ler a requisição, chamar regras e queries, responder | Escrever SQL |
| `rules.php` | "Isso é permitido pelo negócio?" | Receber valores e devolver uma decisão | Ler requisição, responder, acessar o banco |
| `queries.php` | "Como busco ou gravo isso?" | SQL | Decidir regra de negócio ou permissão |

**Por que separar assim?**

- **Regras ficam fáceis de achar e revisar.** A RN05 está em `reservas/rules.php`, não espalhada no meio de um handler de 80 linhas.
- **Regras ficam testáveis.** Uma função que só recebe valores e devolve uma resposta pode ser testada sem banco e sem navegador.
- **O SQL fica num lugar só.** Se uma coluna mudar de nome, você sabe onde procurar.

**O padrão das regras:** devolver a **mensagem de erro** ou `null` se está tudo certo. Assim o handler decide o status HTTP:

```php
// rules.php — só decide
function mesas_validar(int|false $numero, int|false $capacidade): ?string
{
    if ($numero === false || $numero < 1) {
        return 'Informe um número de mesa válido.';
    }
    if ($capacidade === false || $capacidade < 1 || $capacidade > MESAS_CAPACIDADE_MAXIMA) {
        return 'A capacidade deve ser de 1 a ' . MESAS_CAPACIDADE_MAXIMA . ' lugares.';
    }
    return null;
}

// handlers.php — traduz a decisão para HTTP
$problema = mesas_validar($numero, $capacidade);
if ($problema !== null) {
    erro(422, $problema);
}
```

**Quando a regra precisa de dados do banco**, o handler busca (query) e entrega para a regra:

```php
$mesa = mesas_buscar((int) $params['id']);               // query: busca o fato
$problema = mesas_validar_inativacao($mesa['situacao']); // regra: decide com o fato
```

❌ **Errado** (tudo misturado no handler):

```php
function mesas_cadastrar(array $params): void
{
    $dados = entrada_json();
    if ($dados['capacidade'] > 30) { erro(422, '...'); }          // regra no handler
    executar("INSERT INTO mesas VALUES ({$dados['numero']}, ...)"); // SQL no handler E concatenado!
}
```

### 4.4 Funções sem classes: prefixo e carregamento automático

PHP sem classes não tem namespaces: duas funções `listar()` em módulos diferentes dariam erro. Por isso **toda função começa com o nome do módulo**: `mesas_listar`, `reservas_inserir`. Isso também mostra de onde a função vem quando você a encontra no código.

O `bootstrap.php` carrega **todos** os arquivos de `modules/*/*.php` automaticamente, numa ordem qualquer. Consequências:

- Você **não** precisa de `require` para usar a função de outro módulo.
- Esses arquivos só podem **declarar** funções e constantes. Código solto (um `echo`, uma consulta fora de função) rodaria em **toda** requisição.
- Pode chamar as **regras** de outro módulo (ex.: `funcionarios` usa `autenticacao_gerar_hash()`), mas não o SQL de outro módulo: peça a informação pelo módulo dono.

### 4.5 Rotas e permissões

Todas as rotas ficam em `backend/src/routes.php`:

```php
rota('GET',  '/mesas',      'mesas_listar',    ['garcom', 'caixa']);
rota('POST', '/mesas',      'mesas_cadastrar', ['administrador']);
rota('PUT',  '/mesas/{id}', 'mesas_editar',    ['administrador']);
```

| 4º argumento | Significa |
| --- | --- |
| `PUBLICA` | Qualquer pessoa, sem login (só `/saude` e o login) |
| `LOGADO` | Qualquer funcionário logado |
| `['caixa', 'garcom']` | Quem tiver **alguma** dessas funções. O administrador **sempre** passa |

- `{id}` na rota vira `$params['id']` no handler, como **texto**. Converta com `(int) $params['id']`; um valor inválido vira `0` e cai no "não encontrado".
- O roteador responde **sozinho**: 401 (sem login), 403 (sem permissão), 404 (rota não existe), 405 (rota existe com outro método). **O handler não checa permissão de rota.**
- Por que tudo num arquivo? Você vê a matriz de permissões inteira de uma vez e não existe a chance de "esquecer de proteger" um endpoint.

### 4.6 Sessão e autenticação

```mermaid
sequenceDiagram
    participant T as Tela
    participant API
    participant DB as Banco
    T->>API: POST /autenticacao/login {cpf, senha}
    API->>DB: busca por CPF (ativo)
    API->>API: password_verify()
    API->>API: session_regenerate_id() + guarda só o id
    API-->>T: 200 {id, nome, sobrenome, funcoes} + cookie
    Note over T,API: Nas próximas requisições, o navegador envia o cookie sozinho
    T->>API: GET /cardapio
    API->>DB: relê nome, funções e ativo pelo id da sessão
    API-->>T: 200 ou 401/403
```

Detalhes importantes:

- A sessão guarda **só o id do funcionário**. Os dados são relidos do banco a cada requisição. Assim, se o administrador **inativar** alguém ou **mudar suas funções**, isso vale **imediatamente**, sem esperar o logout.
- **Senha:** escolhida pelo administrador no cadastro do funcionário e alterável por ele na edição (mínimo de 8 caracteres). Não há troca obrigatória no primeiro acesso.
- **Mensagem única** "CPF ou senha inválidos" para CPF inexistente e para senha errada, e o tempo de resposta é o mesmo nos dois casos. Isso impede descobrir quais CPFs estão cadastrados.
- O PHP **tranca a sessão** enquanto uma requisição a usa: duas requisições do **mesmo** navegador rodam uma de cada vez. Na prática isso não atrapalha, mas explica por que testar concorrência exige sessões diferentes (seção 9).

### 4.7 Erros e códigos de status

Toda resposta de erro tem o formato `{"erro": "mensagem em português"}`. A mensagem é mostrada **direto para o funcionário** na tela, então escreva pensando nele.

| Status | Quando usar | Exemplo |
| --- | --- | --- |
| 400 | A requisição veio **malformada** (erro de programação do front) | JSON inválido, `"mesas": "2"` em vez de lista |
| 401 | Sem login | (automático) |
| 403 | Sem permissão | (automático) |
| 404 | O recurso não existe | `PUT /mesas/999` |
| 409 | **Conflito com o estado atual**: o dado é válido, mas a situação não permite | Mesa com número repetido, reserva sobreposta, inativar mesa ocupada |
| 422 | **Dado inválido ou regra violada** pelo próprio conteúdo | Capacidade 99, término antes do início, pedido já pronto (RN06) |
| 500 | Bug ou banco fora do ar | (automático; o detalhe vai para o log) |

**409 ou 422?** Pergunte: "se o banco estivesse vazio, esse pedido seria aceito?" Se sim, o problema é o estado atual → **409**. Se não, o dado é ruim por si só → **422**.

**Erros inesperados:** qualquer exceção ou *warning* do PHP vira um `500 {"erro": "Erro interno do servidor."}`, e o detalhe completo (mensagem, arquivo, linha, pilha) vai para `docker compose logs -f app`. **Nunca** aparece no navegador, porque mostraria caminhos e SQL para qualquer pessoa.

### 4.8 Lendo a entrada com segurança

O JSON pode trazer **qualquer coisa**: o `required` do HTML não protege a API, porque qualquer um pode chamá-la direto. Por isso:

```php
$dados      = entrada_json();
$nome       = trim(campo_texto($dados, 'nome_cliente'));                         // texto
$numero     = filter_var(campo_texto($dados, 'numero'), FILTER_VALIDATE_INT);    // int ou false
$ativa      = $dados['ativa'] ?? true;                                           // booleano
if (!is_bool($ativa)) {
    erro(400, 'O campo "ativa" deve ser true ou false.');
}
$mesas = $dados['mesas'] ?? [];                                                  // lista
if (!is_array($mesas) || !array_is_list($mesas)) {
    erro(400, 'O campo "mesas" deve ser uma lista de ids.');
}
```

`campo_texto()` aceita número também (`{"numero": 4}` vira `"4"`), então `filter_var(..., FILTER_VALIDATE_INT)` funciona venha o número como texto ou como número.

---

## 5. Frontend por dentro

### 5.1 Multipágina com módulos ES

Cada tela é uma página HTML de verdade (`/features/mesas/`), sem framework. O JavaScript usa **módulos nativos** do navegador:

```html
<script type="module" src="/features/mesas/index.js"></script>
```

```js
import { api } from '/assets/js/api.js';   // o navegador baixa e executa os imports
const usuario = await abrirTela('mesas');  // "await" no topo funciona em módulos
```

Sempre use **caminhos absolutos** (`/assets/...`), que funcionam igual em qualquer pasta.

### 5.2 Anatomia de uma tela

```text
frontend/features/mesas/
├── index.html   estrutura: <header id="cabecalho">, <main id="conteudo">, formulários fixos
├── index.js     comportamento: abrirTela(), busca dados, monta a tela, trata eventos
└── index.css    (opcional) estilos só desta tela
```

E o registro em `assets/js/navegacao.js`:

```js
export const TELAS = {
  mesas: { titulo: 'Mesas', descricao: 'Mesas livres, ocupadas e reservadas', funcoes: ['garcom', 'caixa'] },
  // menu: false → a tela existe, mas não aparece no menu inicial (ex.: pedidos, aberta a partir da comanda)
};
```

O menu da tela inicial é montado a partir desse objeto: cada funcionário vê só o que pode abrir (CA01).

### 5.3 Os arquivos de `assets/js`

| Arquivo | Para que serve |
| --- | --- |
| `api.js` | `api(caminho, { metodo, corpo })`. Única forma de chamar o backend. Erros viram `ErroApi` (`.message`, `.status`, `.codigo`). 401 → vai para o login |
| `navegacao.js` | `TELAS` (quem abre cada tela), `PAGINAS` (login, início...), `podeAcessar()`, `redirecionar()` |
| `guard.js` | `exigirLogin(funcoes)`: confere login e função via `/autenticacao/me` |
| `layout.js` | `abrirTela('chave')`: guard + título da aba + cabeçalho (voltar e título) |
| `polling.js` | `iniciarPolling(funcao, 3000)`: repete a função a cada 3 s, pausa com a aba escondida |

Por que `redirecionar()` devolve uma promessa que nunca termina? `location.replace()` **não para** o JavaScript: sem isso, a tela continuaria carregando dados por alguns milissegundos antes de trocar de página.

**Lembre:** a proteção do front é só **conveniência** (não mostrar o que a pessoa não pode usar). Quem protege de verdade é o `routes.php`. As duas listas precisam andar juntas.

### 5.4 Chamando a API e mostrando erros

```js
try {
  await api('/mesas', { metodo: 'POST', corpo: { numero: 7, capacidade: 4 } });
  form.reset();
} catch (e) {
  erro.textContent = e.message; // a mensagem do backend, ex.: "Já existe a mesa 7."
}
```

Como o backend já manda mensagens prontas para o funcionário, a tela só precisa exibi-las.

### 5.5 Duas regras de segurança no front

**1. Nunca `innerHTML` com dados da API ou do usuário.** Se um nome de cliente fosse `<img src=x onerror="...">`, o `innerHTML` executaria esse código (XSS). Use `textContent` e `createElement`:

```js
// ✅ Certo
const titulo = document.createElement('h2');
titulo.textContent = `Mesa ${mesa.numero}`;

// ❌ Errado
cartao.innerHTML = `<h2>Mesa ${mesa.numero}</h2>`;
```

**2. Nada de script ou estilo inline.** O Apache envia uma política de segurança (CSP, `default-src 'self'`) que só aceita scripts e estilos vindos de **arquivos** do próprio sistema. Isto **não funciona**:

```html
<script>alert('oi')</script>          <!-- bloqueado -->
<button onclick="salvar()">           <!-- bloqueado -->
<div style="color: red">              <!-- bloqueado -->
```

Use `addEventListener` no `.js` e classes no `.css`. Se algo "não funciona e não dá erro", olhe o **Console** (F12): violações de CSP aparecem lá.

### 5.6 CSS

- **Use as variáveis** de `global.css` em vez de cores soltas: `var(--cor-primaria)`, `var(--cor-superficie)`, `var(--cor-texto-suave)`. As cores vêm dos protótipos (fundo escuro, destaque laranja).
- **Componentes prontos:** `.card`, `.btn`, `.btn-secundario`, `.erro`, `.grade` (grade responsiva de cartões), `.selo` + `.selo-sucesso` / `.selo-alerta` / `.selo-perigo` / `.selo-neutro`.
- **Mobile-first** (RNF01): os garçons usam celular. Escreva o estilo para tela pequena e use `@media (min-width: 768px)` para telas maiores.
- O CSS de uma tela só fica na pasta dela; o que várias telas usam vai para `global.css`.

### 5.7 Telas que se atualizam sozinhas

A cozinha e o mapa de mesas precisam mostrar o que outras pessoas fizeram (RNF02: até 3 s). Usamos **polling**, ou seja, perguntar ao servidor de tempos em tempos (ADR 0006):

```js
async function carregarMesas() {
  const { mesas } = await api('/mesas');
  mapa.replaceChildren(...mesas.map(criarCartao)); // troca tudo de uma vez, sem piscar
}
iniciarPolling(carregarMesas, 3000);
```

O `iniciarPolling` espera uma resposta antes de agendar a próxima (não acumula requisições) e para quando a aba fica escondida.

---

## 6. Banco de dados

O schema completo fica em `database/init/001-schema.sql`, comentado. O diagrama está na seção 3 da [especificação](../arquitetura/especificacao.md#3-regras-de-negócio-na-base-de-dados-e-no-php).

### 6.1 As tabelas em uma frase

| Tabela | Guarda |
| --- | --- |
| `funcionarios` · `funcionario_funcoes` | Quem usa o sistema e suas funções (várias por pessoa) |
| `categorias` · `itens_cardapio` | O cardápio: produtos e adicionais, com preço **atual** |
| `item_adicionais_permitidos` | Quais adicionais combinam com cada produto |
| `mesas` | Mesas físicas (número, capacidade, ativa) |
| `reservas` · `reserva_mesas` | Reservas, cada uma com uma ou mais mesas |
| `comandas` | O consumo de um cliente (`mesa` ou `retirada`/balcão), de aberta a encerrada (paga) ou cancelada (sem consumo, com motivo) |
| `pedidos` · `pedido_itens` · `pedido_item_adicionais` | O que foi pedido, com o preço **copiado** (o nome vem do cardápio) |
| `pedido_historico` | Edições e cancelamentos com motivo; a tela mostra a última mudança e a cozinha sinaliza pedidos editados |
| `pagamentos` | O recebimento que encerra a comanda, com funcionário e função que recebeu |
| `vw_situacao_mesas` (view) | Situação de cada mesa calculada na hora |

### 6.2 Convenções

| Item | Padrão | Exemplo |
| --- | --- | --- |
| Tabelas | plural, snake_case | `pedido_itens` |
| Chave primária | `id_<entidade>` | `id_mesa` |
| Chave estrangeira | mesmo nome da PK referenciada | `comandas.id_mesa` |
| Restrições | com nome: `uq_`, `ck_`, `fk_`, `idx_` | `uq_mesas_numero` |
| Valores de ENUM | minúsculos, sem acento | `'em_preparo'` |
| Datas | `DATETIME` com sufixo `_em` | `aberta_em`, `pago_em` |
| Dinheiro | `DECIMAL(10,2)` | `preco` |

Por que dar **nome** às restrições? Para traduzir erros do banco em mensagens claras: `violou_restricao_unica($e, 'uq_mesas_numero')` → "Já existe a mesa 7.".

**Tipos que o PHP recebe:** com prepared statements nativos, colunas `INT` e `BOOLEAN` já chegam como `int`, mas `DECIMAL` chega como **texto** (`"45.00"`) para não perder precisão. Converta para `float` **só para exibir**.

### 6.3 Quatro princípios do modelo

**1. Nada é apagado.** Funcionário, item, categoria e mesa têm `ativo`/`ativa`; comandas e pedidos mudam de `status`. A única exceção é a reserva: na desistência ela é excluída (não tem `status`) e o `ON DELETE CASCADE` remove as linhas de `reserva_mesas`. Apagar quebraria o histórico (o pedido de ontem aponta para o item que você apagaria) e as chaves estrangeiras impedem isso de propósito.

**2. Valores calculados não viram coluna.** Total do pedido, total da comanda e situação da mesa são **calculados na hora**. Um valor gravado precisaria ser atualizado em todo lugar que o afeta e, um dia, ficaria errado.

```sql
-- Total de uma comanda: soma dos itens não cancelados de pedidos não cancelados
SELECT COALESCE(SUM(pi.quantidade * (pi.preco_unitario + COALESCE(ad.soma, 0))), 0) AS total
  FROM pedidos p
  JOIN pedido_itens pi ON pi.id_pedido = p.id_pedido AND pi.cancelado = FALSE
  LEFT JOIN (SELECT id_pedido_item, SUM(preco_unitario) AS soma
               FROM pedido_item_adicionais GROUP BY id_pedido_item) ad
         ON ad.id_pedido_item = pi.id_pedido_item
 WHERE p.id_comanda = ? AND p.status <> 'cancelado';
```

Faça contas de dinheiro **no SQL** (`DECIMAL` é exato). No PHP, `0.1 + 0.2` dá `0.30000000000000004`.

**3. O pedido guarda o preço (RN03).** Ao anotar um pedido, `preco_unitario` é **copiado** do cardápio (no item e em cada adicional). Se o preço mudar amanhã, o pedido de hoje continua com o valor certo. O **nome** não é copiado: vem de `itens_cardapio` por `JOIN`, então renomear um item muda o nome nos pedidos antigos.

**4. O banco também defende as regras.** Além do PHP, `CHECK`s impedem dados impossíveis, como comanda de retirada com mesa, comanda cancelada sem motivo, pagamento de valor zero ou edição/cancelamento de pedido sem justificativa. Se um bug no PHP tentar gravar isso, o banco recusa.

### 6.4 Situação da mesa: a view

```sql
SELECT numero, situacao FROM vw_situacao_mesas ORDER BY numero;
-- 1 ocupada   ← há comanda aberta
-- 2 reservada ← há reserva cobrindo agora
-- 3 livre
-- 6 inativa
```

Prioridade: **inativa > ocupada > reservada > livre**. Transferir uma comanda (RF13) é só mudar `comandas.id_mesa`: a situação das duas mesas se recalcula sozinha.

### 6.5 Alterando o schema

O `001-schema.sql` é a **linha de base** e não muda mais; cada mudança é uma *migration* (passo a passo em `database/README.md`):

1. Crie `database/migrations/AAAA-MM-DD-descricao.sql` com o `ALTER TABLE` (ou `CREATE`).
2. `./scripts/migrar.sh` aplica no seu banco, sem apagar os dados (faz backup antes).
3. Ajuste o seed, se ele usa a tabela alterada.
4. Registre a mudança na tabela da **seção 6 da `especificacao.md`** (ela alimenta a seção 5.10 da documentação).
5. Avise o grupo no PR: cada um roda `./scripts/migrar.sh` depois de atualizar a branch.

Nunca edite uma migration que já foi para a `dev`: crie outra.

---

## 7. Segurança: o que já está protegido e onde

| Ameaça | Defesa | Onde está |
| --- | --- | --- |
| **SQL injection** | Prepared statements (`?`), nunca concatenar valores; `EMULATE_PREPARES` desligado | `core/db.php` |
| **Acessar rota sem permissão** (RNF03) | Permissão declarada por rota e checada antes do handler | `routes.php`, `core/router.php`, `core/auth.php` |
| **Senha vazada do banco** (RNF03) | `password_hash()` (bcrypt); a senha nunca é gravada nem exibida | `autenticacao/rules.php` |
| **Descobrir CPFs cadastrados** | Mesma mensagem e mesmo tempo de resposta | `autenticacao_senha_confere()` |
| **Roubo de sessão por script** | Cookie `HttpOnly` (o JS não lê) | `core/auth.php`, `php.ini` |
| **Fixação de sessão** | `session_regenerate_id()` no login e na troca de senha; `use_strict_mode` | `autenticacao/handlers.php`, `php.ini` |
| **CSRF** (outro site agir em seu nome) | Cookie `SameSite=Strict` + API só aceita JSON | `core/auth.php` |
| **XSS** | `textContent` no front + CSP que bloqueia scripts inline | telas, `000-default.conf` |
| **Clickjacking** | `X-Frame-Options: DENY`, `frame-ancestors 'none'` | `000-default.conf` |
| **Vazamento de detalhes internos** | `display_errors` desligado; erros só no log | `php.ini`, `bootstrap.php` |
| **Funcionário demitido continuar usando** | Funcionário relido do banco a cada requisição | `usuario_logado()` |
| **Reserva duplicada por concorrência** | Transação + `SELECT ... FOR UPDATE` | seção 9 |
| **Dados pessoais** (LGPD, RNF06) | Dados fictícios no seed; `.env` fora do Git | `.gitignore`, seed |
| **Perda de dados** (RNF04) | Backup diário com `scripts/backup.sh` (cron) e cópia na hora pela tela `backup/` do administrador | `scripts/`, módulo `backup` |

Ainda **não** implementado (ver seção 8 da especificação): limite de tentativas de login e HTTPS (necessário em produção). O agendamento do backup diário no cron é feito na instalação do servidor.

---

## 8. Tutorial: implementando uma HU de ponta a ponta

Vamos implementar a **HU13 — Cadastro de mesas físicas** junto com o **mapa de mesas (RF10)**. É o roteiro que vale para qualquer HU.

### Passo 0 — Entender a história

Leia na documentação: **HU13**, **RF10**, **RF12** e **CA12** (seção 4.5). Depois veja na `especificacao.md` os endpoints previstos (`GET /mesas`, `POST /mesas`, `PUT /mesas/{id}`) e a matriz de permissões (ver mesas: garçom e caixa; cadastrar: administrador).

Anote as regras:

- Número e capacidade são obrigatórios (CA12); o número não pode repetir.
- É possível inativar a mesa (CA12). Decisão nossa: mesa **ocupada** não pode ser inativada.
- O mapa mostra livre/ocupada/reservada (RF10) e se atualiza sozinho (RNF02).

```bash
git switch dev && git pull
git switch -c feature/mesas-cadastro
```

### Passo 1 — Rotas

`backend/src/routes.php`:

```php
// --- mesas (HU13, RF10) ------------------------------------------
rota('GET',  '/mesas',      'mesas_listar',    ['garcom', 'caixa']);
rota('POST', '/mesas',      'mesas_cadastrar', ['administrador']);
rota('PUT',  '/mesas/{id}', 'mesas_editar',    ['administrador']);
```

### Passo 2 — Regras (`modules/mesas/rules.php`)

```php
<?php
// Módulo mesas — regras de negócio, sem HTTP e sem SQL.

declare(strict_types=1);

const MESAS_CAPACIDADE_MAXIMA = 30;

/** Devolve a mensagem de erro, ou null se os dados da mesa são válidos (CA12). */
function mesas_validar(int|false $numero, int|false $capacidade): ?string
{
    if ($numero === false || $numero < 1) {
        return 'Informe um número de mesa válido.';
    }
    if ($capacidade === false || $capacidade < 1 || $capacidade > MESAS_CAPACIDADE_MAXIMA) {
        return 'A capacidade deve ser de 1 a ' . MESAS_CAPACIDADE_MAXIMA . ' lugares.';
    }
    return null;
}

/** Mesa com comanda aberta não pode ser inativada: os clientes ainda estão nela. */
function mesas_validar_inativacao(string $situacaoAtual): ?string
{
    if ($situacaoAtual === 'ocupada') {
        return 'Mesa ocupada não pode ser inativada. Encerre ou transfira as comandas antes.';
    }
    return null;
}
```

Repare: nenhuma linha sabe que existe HTTP ou banco. São funções que recebem valores e respondem.

### Passo 3 — Consultas (`modules/mesas/queries.php`)

```php
<?php
// Módulo mesas — SQL. Só acesso a dados, sem regra de negócio.

declare(strict_types=1);

/** Todas as mesas com a situação calculada pela view (livre, ocupada, reservada, inativa). */
function mesas_listar_com_situacao(): array
{
    return consultar(
        'SELECT id_mesa, numero, capacidade, situacao
           FROM vw_situacao_mesas
          ORDER BY numero'
    );
}

function mesas_buscar(int $idMesa): ?array
{
    return consultar_um(
        'SELECT id_mesa, numero, capacidade, situacao FROM vw_situacao_mesas WHERE id_mesa = ?',
        [$idMesa]
    );
}

function mesas_inserir(int $numero, int $capacidade): int
{
    executar('INSERT INTO mesas (numero, capacidade) VALUES (?, ?)', [$numero, $capacidade]);
    return ultimo_id();
}

function mesas_atualizar(int $idMesa, int $numero, int $capacidade, bool $ativa): void
{
    executar(
        'UPDATE mesas SET numero = ?, capacidade = ?, ativa = ? WHERE id_mesa = ?',
        [$numero, $capacidade, $ativa ? 1 : 0, $idMesa]
    );
}
```

> **Armadilha:** não use o retorno de `executar()` num UPDATE para saber se a mesa existe. O MariaDB conta só as linhas **alteradas**: salvar os mesmos valores devolve `0` mesmo com a mesa existindo. Por isso o handler busca a mesa antes (`mesas_buscar`).

### Passo 4 — Handlers (`modules/mesas/handlers.php`)

```php
<?php
// Módulo mesas — handlers HTTP: leem a requisição, chamam regras e queries, devolvem JSON.

declare(strict_types=1);

// GET /mesas — garçom, caixa (RF10)
function mesas_listar(array $params): void
{
    resposta_json(['mesas' => mesas_listar_com_situacao()]);
}

// POST /mesas — administrador (HU13)
function mesas_cadastrar(array $params): void
{
    $dados      = entrada_json();
    $numero     = filter_var(campo_texto($dados, 'numero'), FILTER_VALIDATE_INT);
    $capacidade = filter_var(campo_texto($dados, 'capacidade'), FILTER_VALIDATE_INT);

    $problema = mesas_validar($numero, $capacidade);
    if ($problema !== null) {
        erro(422, $problema);
    }

    try {
        $id = mesas_inserir($numero, $capacidade);
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_mesas_numero')) {
            erro(409, "Já existe a mesa {$numero}.");
        }
        throw $e; // qualquer outro erro de banco vira 500 (e vai para o log)
    }

    resposta_json(['id_mesa' => $id], 201);
}

// PUT /mesas/{id} — administrador (HU13, CA12: inativar)
function mesas_editar(array $params): void
{
    $mesa = mesas_buscar((int) $params['id']);
    if ($mesa === null) {
        erro(404, 'Mesa não encontrada.');
    }

    $dados      = entrada_json();
    $numero     = filter_var(campo_texto($dados, 'numero'), FILTER_VALIDATE_INT);
    $capacidade = filter_var(campo_texto($dados, 'capacidade'), FILTER_VALIDATE_INT);
    $ativa      = $dados['ativa'] ?? true;
    if (!is_bool($ativa)) {
        erro(400, 'O campo "ativa" deve ser true ou false.');
    }

    $problema = mesas_validar($numero, $capacidade);
    if ($problema !== null) {
        erro(422, $problema); // dado inválido
    }
    if (!$ativa) {
        $problema = mesas_validar_inativacao($mesa['situacao']);
        if ($problema !== null) {
            erro(409, $problema); // conflito com o estado atual da mesa
        }
    }

    try {
        mesas_atualizar($mesa['id_mesa'], $numero, $capacidade, $ativa);
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_mesas_numero')) {
            erro(409, "Já existe a mesa {$numero}.");
        }
        throw $e;
    }

    resposta_json(['ok' => true]);
}
```

**Por que não checar "o número já existe?" com um SELECT antes do INSERT?** Porque entre o SELECT e o INSERT outra pessoa poderia cadastrar o mesmo número. A restrição `UNIQUE` do banco é a garantia real; o `try/catch` só traduz o erro dela numa mensagem amigável.

### Passo 5 — Testar a API antes de fazer a tela

```bash
# login como administrador
curl -c /tmp/a -X POST -H 'Content-Type: application/json' \
     -d '{"cpf":"00000000000","senha":"admin123"}' localhost:8090/api/autenticacao/login

curl -b /tmp/a -X POST -H 'Content-Type: application/json' -d '{"numero":7,"capacidade":4}' localhost:8090/api/mesas
```

Resultados obtidos ao testar este exemplo:

| Requisição | Resposta |
| --- | --- |
| Garçom `GET /mesas` | `200 {"mesas":[{"id_mesa":1,"numero":1,"capacidade":4,"situacao":"livre"}, ...]}` |
| Garçom `POST /mesas` | `403 {"erro":"Você não tem permissão para esta ação."}` |
| Admin `POST {"numero":7,"capacidade":4}` | `201 {"id_mesa":7}` |
| Admin `POST` com número 7 de novo | `409 {"erro":"Já existe a mesa 7."}` |
| Admin `POST {"numero":"abc", ...}` | `422 {"erro":"Informe um número de mesa válido."}` |
| Admin `POST {"capacidade":99, ...}` | `422 {"erro":"A capacidade deve ser de 1 a 30 lugares."}` |
| Admin `PUT /mesas/999` | `404 {"erro":"Mesa não encontrada."}` |
| Admin `PUT` com `"ativa":"nao"` | `400 {"erro":"O campo \"ativa\" deve ser true ou false."}` |
| Admin inativar mesa com comanda aberta | `409 {"erro":"Mesa ocupada não pode ser inativada. ..."}` |

### Passo 6 — A tela

`frontend/features/mesas/index.html`, com o formulário escrito no HTML e escondido:

```html
<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mesas — TudoNaMesa</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/assets/img/favicon.png" type="image/png" sizes="192x192">
  <link rel="stylesheet" href="/assets/css/global.css">
  <link rel="stylesheet" href="/features/mesas/index.css">
</head>
<body>
  <header id="cabecalho"></header>
  <main id="conteudo">
    <!-- Formulário só do administrador: começa escondido e o index.js mostra (CA02/CA12) -->
    <form id="form-mesa" class="card" hidden>
      <h2>Nova mesa</h2>
      <div class="campos">
        <label>Número <input name="numero" type="number" min="1" required></label>
        <label>Lugares <input name="capacidade" type="number" min="1" max="30" required></label>
      </div>
      <p id="erro" class="erro" role="alert"></p>
      <button class="btn" type="submit">Cadastrar</button>
    </form>

    <section id="mapa" class="grade" aria-live="polite"></section>
  </main>
  <script type="module" src="/features/mesas/index.js"></script>
</body>
</html>
```

`frontend/features/mesas/index.js`:

```js
// Tela de Mesas: mapa com a situação de cada mesa (RF10) e cadastro pelo administrador (HU13).
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';
import { iniciarPolling } from '/assets/js/polling.js';

const usuario = await abrirTela('mesas');
const ehAdministrador = usuario.funcoes.includes('administrador');

// Situação -> classe de cor (selos definidos em /assets/css/global.css)
const SELOS = {
  livre: 'selo-sucesso',
  ocupada: 'selo-perigo',
  reservada: 'selo-alerta',
  inativa: 'selo-neutro',
};

const mapa = document.getElementById('mapa');

async function carregarMesas() {
  const { mesas } = await api('/mesas');
  mapa.replaceChildren(...mesas.map(criarCartao)); // troca tudo de uma vez, sem piscar
}

function criarCartao(mesa) {
  const cartao = document.createElement('article');
  cartao.className = 'card mesa';

  const titulo = document.createElement('h2');
  titulo.textContent = `Mesa ${mesa.numero}`;

  const lugares = document.createElement('p');
  lugares.textContent = `${mesa.capacidade} lugares`;

  const selo = document.createElement('span');
  selo.className = `selo ${SELOS[mesa.situacao]}`;
  selo.textContent = mesa.situacao;

  cartao.append(titulo, lugares, selo);
  return cartao;
}

// Atualiza a cada 3 s (RNF02): outra pessoa abrindo uma comanda aparece aqui sozinho.
iniciarPolling(carregarMesas, 3000);

if (ehAdministrador) {
  const form = document.getElementById('form-mesa');
  const erro = document.getElementById('erro');
  form.hidden = false;

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    erro.textContent = '';
    const dados = new FormData(form);
    try {
      await api('/mesas', {
        metodo: 'POST',
        corpo: { numero: Number(dados.get('numero')), capacidade: Number(dados.get('capacidade')) },
      });
      form.reset();
      await carregarMesas();
    } catch (e) {
      erro.textContent = e.message; // mensagem que veio do backend (ex.: "Já existe a mesa 4.")
    }
  });
}
```

`frontend/features/mesas/index.css`:

```css
.campos { display: grid; gap: 0 var(--espaco); grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); }
.mesa { margin: 0; }
.mesa h2 { margin: 0; font-size: 1.1rem; }
.mesa p { margin: 0.25rem 0 0.5rem; color: var(--cor-texto-suave); }
```

O `TELAS.mesas` já existe em `navegacao.js` (garçom e caixa; o administrador sempre pode). Esconder o formulário do garçom é só **conveniência**: se ele tentar o `POST` pela API, recebe 403 do mesmo jeito.

No teste no navegador: o garçom vê o mapa sem o formulário, o administrador cadastra e a mesa aparece, o número repetido mostra "Já existe a mesa 42." e, quando uma comanda é aberta em outro lugar, a mesa fica "ocupada" em até 3 s sem recarregar.

### Passo 7 — Validar e entregar

1. Percorra os critérios de aceitação (CA12, e CA03 para a parte visual) **no navegador**, com cada função.
2. `git add` dos arquivos e commit: `feat(mesas): cadastra mesas e mostra mapa de situação`.
3. Abra o PR para `dev` com o checklist de [`fluxo-de-desenvolvimento.md`](fluxo-de-desenvolvimento.md).
4. Atualize a tabela de endpoints da `especificacao.md` (marque ✔).

---

## 9. Transações e concorrência (com demonstração)

### 9.1 Transação: tudo ou nada

Quando uma operação faz **mais de uma escrita**, ou todas valem ou nenhuma. Exemplo: o pagamento grava em `pagamentos` **e** muda a comanda para `encerrada`. Se a segunda escrita falhar, não pode sobrar um pagamento de uma comanda "aberta".

```php
$id = transacao(function () use ($idComanda, $valor, $forma, $idCaixa): int {
    executar('INSERT INTO pagamentos (...) VALUES (?, ?, ?, ?)', [...]);
    executar("UPDATE comandas SET status = 'encerrada', ... WHERE id_comanda = ?", [$idComanda]);
    return ultimo_id();
});
```

Se qualquer coisa lá dentro lançar uma exceção, `transacao()` faz `rollBack()`. E se você chamar `erro()` lá dentro? O `erro()` termina o script **sem commit**, e o banco desfaz tudo ao fechar a conexão. Testamos assim: um `INSERT` seguido de `erro(409)` dentro de `transacao()` não deixou nenhuma linha no banco.

### 9.2 O problema da corrida (RN05)

Dois caixas tentam reservar a **mesma mesa no mesmo horário** ao mesmo tempo:

```text
Caixa A: verifica conflitos → nenhum        Caixa B: verifica conflitos → nenhum
Caixa A: grava a reserva                    Caixa B: grava a reserva   ← duas reservas sobrepostas!
```

Os dois "viram" a mesa livre porque nenhum tinha gravado ainda. Uma transação sozinha **não resolve**: cada um verifica antes de o outro gravar.

**A solução:** travar as linhas das mesas com `SELECT ... FOR UPDATE` **dentro** da transação, **antes** de verificar. O segundo caixa espera na trava até o primeiro terminar e, quando passa, já enxerga a reserva gravada.

### 9.3 Demonstração

Disparamos **20 reservas simultâneas** (20 sessões diferentes) para a mesma mesa e horário, com uma pausa artificial de 0,3 s entre "verificar" e "gravar" para deixar a janela de corrida visível:

| Versão | Respostas | Reservas sobrepostas gravadas |
| --- | --- | --- |
| **Sem** `FOR UPDATE` | 8 × 201, 12 × 409 | **8** ❌ |
| **Sem** `FOR UPDATE` (2ª rodada) | 9 × 201, 11 × 409 | **9** ❌ |
| **Com** `FOR UPDATE` | 1 × 201, 19 × 409 | **1** ✅ |
| **Com** `FOR UPDATE` (2ª rodada) | 1 × 201, 19 × 409 | **1** ✅ |

Sem a pausa, a corrida é rara, mas acontece justamente nos momentos de movimento (RNF02: "vários garçons ao mesmo tempo").

### 9.4 O código (HU03, testado)

`modules/reservas/queries.php`:

```php
/** "?, ?, ?" para usar em IN (...) com uma lista de valores (os VALORES continuam como parâmetros). */
function reservas_marcadores(array $valores): string
{
    return implode(', ', array_fill(0, count($valores), '?'));
}

/**
 * Lê as mesas e TRAVA essas linhas até o fim da transação (FOR UPDATE).
 * Outro caixa reservando uma dessas mesas ao mesmo tempo espera aqui até o commit.
 * ORDER BY id_mesa: todos travam na mesma ordem, o que evita deadlock.
 */
function reservas_travar_mesas(array $idsMesas): array
{
    return consultar(
        'SELECT id_mesa, numero, ativa FROM mesas
          WHERE id_mesa IN (' . reservas_marcadores($idsMesas) . ')
          ORDER BY id_mesa
            FOR UPDATE',
        $idsMesas
    );
}

/** RN05: números das mesas com reserva que se sobrepõe ao período (a desistência exclui a reserva). */
function reservas_mesas_em_conflito(array $idsMesas, string $inicio, string $fim): array
{
    $linhas = consultar(
        "SELECT DISTINCT m.numero
           FROM reservas r
           JOIN reserva_mesas rm ON rm.id_reserva = r.id_reserva
           JOIN mesas m          ON m.id_mesa     = rm.id_mesa
          WHERE rm.id_mesa IN (" . reservas_marcadores($idsMesas) . ")
            AND ? < r.fim_em      -- começa antes de a outra terminar
            AND ? > r.inicio_em   -- e termina depois de a outra começar
          ORDER BY m.numero",
        [...$idsMesas, $inicio, $fim]
    );
    return array_column($linhas, 'numero');
}
```

> **`IN (...)` com uma lista:** o SQL é montado só com marcadores `?` (um por valor), e os **valores** continuam indo como parâmetros. Isso é seguro; concatenar os próprios valores, não.

> **A condição de sobreposição** `novo_inicio < fim_existente AND novo_fim > inicio_existente` cobre todos os casos (dentro, por cima, englobando). Reservas encostadas (uma termina às 21h e a outra começa às 21h) **não** conflitam.

O trecho principal de `modules/reservas/handlers.php`:

```php
// Checar e gravar JUNTOS: sem a transação + FOR UPDATE, dois caixas poderiam
// reservar a mesma mesa no mesmo horário (os dois "veem" a mesa livre).
$idReserva = transacao(function () use ($reserva, $idsMesas): int {
    $problema = reservas_validar_mesas($idsMesas, reservas_travar_mesas($idsMesas));
    if ($problema !== null) {
        erro(422, $problema); // o exit desfaz a transação (nada foi confirmado)
    }
    $conflitos = reservas_mesas_em_conflito($idsMesas, $reserva['inicio'], $reserva['fim']);
    if ($conflitos !== []) {
        erro(409, 'Mesa indisponível no horário selecionado: ' . implode(', ', $conflitos) . '.');
    }
    return reservas_inserir($reserva, $idsMesas, usuario_logado()['id']);
});

resposta_json(['id_reserva' => $idReserva], 201);
```

Resultados ao testar: reserva das mesas 4 e 5 das 19h às 21h → `201`; outra das mesas 2 e 5 das 20h30 às 22h → `409 "Mesa indisponível no horário selecionado: 5."`; mesa 5 das 21h às 22h → `201` (encostada, sem conflito); mesa inativa → `422`.

**Onde mais usar esse padrão:** transferir comanda (travar a mesa de destino), pagar comanda (travar a comanda para não pagar duas vezes) e qualquer "verificar se está livre e então ocupar".

---

## 10. Trabalho em equipe

O detalhe está em [`fluxo-de-desenvolvimento.md`](fluxo-de-desenvolvimento.md). O essencial:

```text
main  ←── PR ao fim da sprint ── dev ←── PR revisado ── feature/mesas-cadastro
```

- Comece sempre de uma `dev` atualizada; **uma branch por HU** (ou parte dela).
- Commits: `tipo(área): descrição` em português. Ex.: `feat(reservas): impede sobreposição de horário`.
- PR para `dev` revisado por **outra pessoa**, com o checklist do fluxo preenchido.
- Mudou o schema? É uma migration nova; avise no PR que todos precisam rodar `./scripts/migrar.sh`.

**Rastreabilidade:** cite a HU/RN/CA nos comentários e nos PRs (`// RN05`, `HU13 — Cadastro de mesas`). Assim fica fácil mostrar na apresentação onde cada requisito foi atendido.

**Arquivos que costumam dar conflito**, porque todo mundo mexe neles: `routes.php`, `navegacao.js` e `001-schema.sql`. Adicione suas linhas **no bloco do seu módulo** e faça `git merge dev` antes de abrir o PR.

---

## 11. Receitas rápidas

**Novo endpoint**
1. Linha em `routes.php` com as funções permitidas.
2. Regra em `rules.php` (devolve mensagem ou `null`).
3. SQL em `queries.php` (sempre com `?`).
4. Handler em `handlers.php`: ler (`entrada_json`, `campo_texto`), validar (regra → `erro(422)`), executar (query), responder (`resposta_json`).
5. Testar com `curl` como **cada** função (inclusive uma sem permissão).
6. Marcar ✔ na tabela de endpoints da `especificacao.md`.

**Nova tela**
1. Pasta `frontend/features/<tela>/` com `index.html` (copie o de `cardapio/`) e `index.js`.
2. Entrada em `TELAS` (`navegacao.js`) com as mesmas funções da rota.
3. `index.js` começa com `const usuario = await abrirTela('<tela>');`.
4. Dados por `api()`; textos com `textContent`; eventos com `addEventListener`.

**Operação com mais de uma escrita** → `transacao(function () { ... })`.
**"Verificar se está livre e ocupar"** → `SELECT ... FOR UPDATE` dentro da transação.
**Valor repetido proibido** → restrição `UNIQUE` com nome + `violou_restricao_unica()` → 409.
**Algo que muda com o tempo** (situação, total) → calcule no SQL, não crie coluna.
**Excluir algo** → `ativo = FALSE` ou mudar `status`; nunca `DELETE`.
**Mudar a tabela** → migration em `database/migrations/` + seção 6 da especificação + `./scripts/migrar.sh`.

---

## 12. Erros comuns e como diagnosticar

| Sintoma | Causa provável | Como resolver |
| --- | --- | --- |
| A API responde `500 Erro interno do servidor` | Exceção ou *warning* no PHP | `docker compose logs -f app` mostra arquivo, linha e mensagem |
| `Call to undefined function mesas_xxx()` no log | Nome da função errado ou arquivo fora de `modules/<modulo>/` | Confira o prefixo e o nome do arquivo |
| `404 Rota não encontrada` | Faltou a linha em `routes.php`, ou o método/caminho estão diferentes | Compare com a chamada no front (aba Rede) |
| `405 Método não permitido` | A rota existe com outro método (GET × POST) | Ajuste o `metodo` no `api()` |
| A tela volta para o início | A função do usuário não está em `TELAS` da tela | Ajuste `navegacao.js` (e confira `routes.php`) |
| O botão "não faz nada" e não dá erro | Script inline ou `onclick` bloqueado pela CSP | Console (F12); mova para o `.js` com `addEventListener` |
| A tela fica em "Carregando…" | Erro de JavaScript (import com caminho errado, por exemplo) | Console (F12) |
| Mudei o PHP e nada mudou | Cache do navegador ou do PHP | Ctrl+Shift+R; se persistir, `docker compose restart app` |
| Mudei o schema e nada mudou | A migration ainda não foi aplicada no seu banco | `./scripts/migrar.sh` |
| Mudei o seed e nada mudou | O banco só roda o `init/` na criação do volume | `docker compose down -v && docker compose up` |
| `CONSTRAINT ck_... failed` no log | Um `CHECK` do banco recusou o dado | O nome da restrição diz qual regra; corrija a validação no `rules.php` |
| Valor com muitas casas (`45.900000001`) | Conta de dinheiro feita em `float` no PHP/JS | Faça a soma no SQL; formate com `Intl.NumberFormat` só para exibir |
| Horário errado em 3 horas | Algo fora do fuso `America/Sao_Paulo` | PHP e MariaDB já estão no fuso; não converta datas para UTC no JS |

---

## 13. Glossário técnico

| Termo | O que é, no contexto do projeto |
| --- | --- |
| **API** | As URLs em `/api/...` que o frontend chama para ler e gravar dados, respondendo em JSON |
| **Front controller** | Um único arquivo (`public/index.php`) que recebe todas as requisições da API e decide o que executar |
| **Handler** | A função PHP que atende uma rota (ex.: `mesas_cadastrar`) |
| **Sessão / cookie** | O servidor guarda "quem está logado" e o navegador envia um cookie (`tudonamesa`) para se identificar a cada requisição |
| **Prepared statement** | SQL com `?` no lugar dos valores, enviados separados. Impede SQL injection |
| **SQL injection** | Ataque em que um valor digitado vira parte do comando SQL (ex.: `' OR 1=1 --`) |
| **XSS** | Ataque em que um texto vindo do usuário é interpretado como HTML/JS na tela de outra pessoa |
| **CSRF** | Ataque em que outro site faz o navegador de um funcionário logado enviar requisições ao sistema |
| **CSP** | Cabeçalho que diz ao navegador de onde scripts e estilos podem vir (aqui: só de arquivos do próprio sistema) |
| **Hash de senha** | Transformação de mão única (`password_hash`): dá para conferir uma senha, mas não para recuperá-la |
| **Transação** | Grupo de comandos SQL que vale inteiro ou é desfeito inteiro |
| **`FOR UPDATE`** | Trava as linhas lidas até o fim da transação; outras transações que queiram travá-las esperam |
| **Condição de corrida** | Bug que só aparece quando duas operações acontecem ao mesmo tempo (seção 9) |
| **Deadlock** | Duas transações esperando uma pela outra; evitado travando sempre na mesma ordem |
| **View** | Consulta salva no banco que se usa como tabela (`vw_situacao_mesas`) |
| **Restrição (constraint)** | Regra que o banco garante: `UNIQUE`, `CHECK`, chave estrangeira |
| **Polling** | Perguntar ao servidor de tempos em tempos se algo mudou |
| **Módulo ES** | Arquivo JS com `import`/`export`, carregado com `<script type="module">` |
| **OPcache** | Cache do PHP compilado; no desenvolvimento ele confere a cada requisição se o arquivo mudou |
| **Volume (Docker)** | Pasta que sobrevive ao container: o banco (`db_data`) e o código montado |
| **Seed** | Dados iniciais de teste (`003-seed.sql` e o dia de movimento em `004-seed-movimento.sql`) |
| **Migration** | Arquivo com uma mudança de schema, aplicado uma vez em cada banco (`database/migrations/`, `./scripts/migrar.sh`) |
| **ADR** | Registro de uma decisão de arquitetura, com o contexto e as alternativas rejeitadas |
