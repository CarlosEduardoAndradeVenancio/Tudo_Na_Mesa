# Entenda o projeto — guia para quem está começando

Este guia explica, em linguagem simples, **como o TudoNaMesa funciona por dentro**: por onde um dado passa, onde fica cada arquivo e por que organizamos o código assim.

> **Você não precisa saber nada de PHP, banco ou Git para ler.** Cada termo técnico é explicado na primeira vez que aparece. Se algo continuar confuso, anote e leve para a reunião do grupo.

**Como ler:** siga na ordem. Ao final, você vai saber rastrear uma informação do clique até o banco e voltar — e vai entender onde colocar o seu código quando for implementar uma tarefa.

---

## 1. O problema que estamos resolvendo

Uma pizzaria anota pedidos em comandas de papel. Isso gera:

- letra difícil de entender e pedidos errados;
- comanda perdida no meio do movimento;
- garçom que não sabe quando o prato ficou pronto;
- confusão sobre quais mesas estão livres, ocupadas ou reservadas;
- nenhum histórico confiável de pagamentos.

O TudoNaMesa troca o papel por um sistema: o garçom registra o pedido no computador ou celular, a cozinha vê a fila em outra tela, o caixa fecha a conta e tudo fica registrado.

---

## 2. As quatro peças do sistema

Pense no sistema como um restaurante:

| Peça do restaurante | No projeto | O que faz |
| --- | --- | --- |
| **Salão** (o que o cliente vê) | **Frontend** | Tudo que aparece na tela: HTML, CSS e JavaScript |
| **Garçom** (leva e traz pedidos) | **API** | Leva o pedido do salão para a cozinha e traz a resposta de volta |
| **Cozinha** (onde o trabalho acontece) | **Backend** | Confere permissões, aplica as regras e decide o que fazer |
| **Despensa** (onde ficam os ingredientes) | **Banco de dados** (MariaDB) | Guarda os dados: funcionários, cardápio, comandas, pedidos... |

```mermaid
flowchart LR
    U["Pessoa usando o sistema"] --> S["Salão<br/>frontend"]
    S -->|"pedido (fetch)"| G["Garçom<br/>API /api"]
    G --> C["Cozinha<br/>backend"]
    C --> D["Despensa<br/>banco MariaDB"]
    D --> C
    C --> G
    G --> S
```

Duas ideias importantes:

- **O salão nunca entra na despensa.** O frontend **nunca** fala direto com o banco. Ele pede ao garçom (API), e é a cozinha (backend) que busca os ingredientes (dados).
- **Tudo é servido no mesmo endereço.** O Apache entrega o frontend em `/` e a API em `/api`, no mesmo `localhost:8090`. Por isso o navegador envia o cookie de sessão sozinho e não precisamos configurar CORS (assunto que você vai ouvir por aí).

---

## 3. O caminho de um dado

Esta é a parte mais importante do guia. Vamos seguir o que acontece quando alguém abre a tela de **Cardápio**.

### 3.1 Do clique até a tela

1. A pessoa abre `http://localhost:8090/features/cardapio/`. O Apache entrega `index.html`, `index.js` e o CSS.
2. O `index.js` começa com `await abrirTela('cardapio')`. Essa função confere se a pessoa está logada e se pode abrir a tela, e monta o cabeçalho.
3. O `index.js` chama `api('/cardapio')`. A função `api()` faz `fetch('/api/cardapio')` — ou seja, "garçom, traz o cardápio".
4. O Apache manda **toda** requisição `/api/...` para um único arquivo: `backend/public/index.php`. Ele é a **porta de entrada** da API.
5. `index.php` carrega `bootstrap.php` (que carrega o núcleo, os módulos e as rotas) e chama `despachar()`.
6. `routes.php` diz: `GET /cardapio` é atendido pelo handler `cardapio_listar` e exige estar logado.
7. O roteador chama `exigir_acesso()`: sem login, responde 401; sem permissão, 403. Se tudo certo, chama o handler.
8. O handler `cardapio_listar()` chama a consulta `cardapio_buscar_itens_ativos()`.
9. A consulta, em `queries.php`, executa o `SELECT` no MariaDB.
10. O banco devolve as linhas; o handler monta o JSON `{"itens": [...]}` e responde.
11. O `index.js` recebe o JSON e desenha a tabela na tela usando `textContent` (nunca `innerHTML`, por segurança).

```mermaid
sequenceDiagram
    participant N as Navegador
    participant A as Apache
    participant I as index.php
    participant R as routes.php
    participant H as handlers.php
    participant Q as queries.php
    participant B as MariaDB

    N->>A: GET /api/cardapio
    A->>I: entrega para o front controller
    I->>R: despachar()
    R->>R: confere rota e permissão
    R->>H: cardapio_listar()
    H->>Q: cardapio_buscar_itens_ativos()
    Q->>B: SELECT ... (com ? nos valores)
    B-->>Q: linhas
    Q-->>H: lista de itens
    H-->>N: JSON {"itens": [...]}
    N->>N: desenha com textContent
```

### 3.2 O caminho do login

O login é um bom exemplo porque mostra o **cookie de sessão**, que é como o sistema lembra que você está logado.

```mermaid
sequenceDiagram
    participant N as Navegador
    participant L as login.js
    participant A as API
    participant DB as MariaDB

    N->>L: digita CPF e senha
    L->>A: POST /api/autenticacao/login
    A->>DB: busca funcionário pelo CPF
    DB-->>A: senha_hash
    A->>A: confere a senha (password_verify)
    A->>A: sessao_entrar: guarda o id e troca o id da sessão
    A-->>N: JSON do usuário + cookie de sessão
    L->>L: redireciona para /features/inicio/
```

- O **cookie** é um bilhete que o navegador guarda e reenvia em toda requisição.
- A **sessão** fica no servidor. O cookie carrega só um identificador; a sessão guarda o `id_funcionario`.
- O sistema guarda **apenas o id** na sessão. Nome, funções e se a conta está ativa são relidos do banco a cada requisição. Assim, se um funcionário for inativado, ele perde o acesso na hora.

### 3.3 O que cada arquivo faz (em uma frase)

| Arquivo | Em uma frase |
| --- | --- |
| `frontend/features/<tela>/index.js` | A tela: chama a API e desenha o que voltou |
| `frontend/assets/js/api.js` | O único lugar que fala com a API |
| `frontend/assets/js/navegacao.js` | Diz **quem pode abrir** cada tela |
| `backend/public/index.php` | A porta de entrada da API |
| `backend/src/bootstrap.php` | Carrega o núcleo, os módulos e as rotas |
| `backend/src/routes.php` | A lista de **todas** as rotas e quem pode usá-las |
| `backend/src/core/` | Infraestrutura: HTTP, banco, sessão e roteador |
| `backend/src/modules/<modulo>/handlers.php` | Recebe a requisição e devolve a resposta |
| `backend/src/modules/<modulo>/rules.php` | Toma as decisões (valida, calcula, aplica regras) |
| `backend/src/modules/<modulo>/queries.php` | O único lugar com SQL |

---

## 4. Mapa da codebase

```text
Tudo_Na_Mesa/
├── frontend/                  ← o "salão": tudo que aparece na tela
│   ├── index.html / index.js  ← leva para o login ou para o início
│   ├── assets/                ← CSS, JS e imagens compartilhados
│   └── features/<tela>/       ← uma pasta por tela (mesmo nome do módulo do backend)
├── backend/                   ← a "cozinha"
│   ├── public/index.php       ← única porta de entrada pública da API
│   └── src/
│       ├── core/              ← HTTP, banco, sessão/permissões e roteador
│       ├── modules/<modulo>/  ← handlers.php, rules.php e queries.php
│       └── routes.php         ← todas as rotas e as permissões
├── database/init/             ← schema e dados de teste do banco
├── docker/                    ← configuração do Apache, PHP e da imagem
├── docs/                      ← site de documentação (MkDocs) e conteúdo em Markdown
├── mkdocs.yml                 ← configuração do site de documentação
└── compose.yaml               ← sobe o ambiente com Docker
```

### Onde eu coloco meu código?

| Preciso de... | Vai em... |
| --- | --- |
| Um SQL novo | `backend/src/modules/<modulo>/queries.php` |
| Uma regra de negócio | `backend/src/modules/<modulo>/rules.php` |
| Um endpoint novo | Handler em `handlers.php` **e** uma linha em `routes.php` |
| Uma tela nova | `frontend/features/<tela>/` **e** uma entrada em `TELAS` (`navegacao.js`) |
| Algo usado por várias telas | `frontend/assets/` |
| Algo técnico usado por vários módulos | `backend/src/core/` |
| Mudar uma tabela | `database/init/001-schema.sql` |
| Uma palavra nova do domínio | `docs/referencia/glossario.md` |

---

## 5. Por que não "só arquivos PHP soltos"?

Antes de começar, é comum imaginar o projeto assim: **um arquivo `.php` por página**, com HTML, SQL, regra e resposta tudo junto. Funciona para algo pequeno, mas cobra caro quando o time cresce e o sistema evolui.

### 5.1 Como fica sem estrutura

```php
<?php
// cardapio.php — tudo no mesmo arquivo
$conexao = new mysqli('localhost', 'root', '', 'tudonamesa');
$resultado = $conexao->query("SELECT * FROM itens_cardapio WHERE nome LIKE '%" . $_GET['busca'] . "%'");
?>
<html>
  <body>
    <?php while ($item = $resultado->fetch_assoc()): ?>
      <p><?= $item['nome'] ?> — R$ <?= $item['preco'] ?></p>
    <?php endwhile; ?>
  </body>
</html>
```

Parece simples, mas esse arquivo esconde vários problemas:

| Problema | Por que acontece |
| --- | --- |
| **Segurança** | O valor de `$_GET['busca']` entra direto no SQL → **SQL injection** |
| **XSS** | O nome do item entra direto no HTML → um item malicioso pode executar código |
| **Código repetido** | Conexão e checagem de login copiadas em cada página |
| **Difícil de achar** | Para mudar uma regra, é preciso procurar em vários arquivos |
| **Difícil de testar** | A regra está misturada com HTML e banco |
| **Conflito no Git** | Duas pessoas mexendo no mesmo arquivo brigam a cada commit |
| **Evolução travada** | Cada tela nova repete os mesmos erros |

### 5.2 Como fica com a estrutura do projeto

```mermaid
flowchart TB
    subgraph Antes["Sem estrutura"]
      A1["arquivo.php<br/>HTML + SQL + regra + resposta"]
    end
    subgraph Depois["Com a estrutura do projeto"]
      B1["tela<br/>frontend"] --> B2["rota<br/>routes.php"]
      B2 --> B3["handler<br/>recebe e responde"]
      B3 --> B4["regra<br/>rules.php"]
      B4 --> B5["consulta<br/>queries.php"]
      B5 --> B6[("banco")]
    end
```

Cada arquivo passa a ter **uma responsabilidade**:

- o **handler** só lê a requisição e devolve a resposta;
- o **rules** só decide (sem HTML e sem SQL);
- o **queries** só conversa com o banco, sempre com parâmetros `?` (o que impede SQL injection);
- a **rota** é declarada em um lugar só, junto com quem pode acessá-la.

### 5.3 O que o time ganha

- **Todo mundo acha as coisas:** a estrutura é a mesma em todos os módulos.
- **Menos bugs de segurança:** as proteções ficam centralizadas (SQL com `?`, `textContent`, permissão no roteador).
- **Revisão mais fácil:** o PR fica pequeno e previsível.
- **Trabalho em equipe:** cada pessoa mexe em arquivos diferentes, reduzindo conflitos.
- **Aprendizado de verdade:** camadas, API, sessão, banco e Git são conceitos que aparecem no mercado.

### 5.4 O preço (e por que vale a pena)

- São **mais arquivos** e um pouco mais de organização no começo.
- É preciso **seguir as regras** (não colocar SQL no handler, por exemplo).
- A curva inicial parece maior — mas ela é curta, e o projeto não vira uma bola de neve.

Em resumo: a estrutura **não é burocracia**. É o que permite o sistema crescer sem virar uma confusão e é o que faz vocês aprenderem conceitos que vão usar em qualquer projeto.

---

## 6. As regras de ouro

1. **SQL só em `queries.php`.** Nunca no handler e nunca na tela.
2. **Regra de negócio só em `rules.php`.** Sem HTTP e sem SQL.
3. **O handler só recebe e responde.** Se ele está grande, alguma coisa está no lugar errado.
4. **Rota nova = handler + uma linha em `routes.php`** (e, se tiver tela, uma entrada em `TELAS`).
5. **Nunca use `innerHTML` com dados.** Use `textContent` ou `createElement` (evita XSS).
6. **Tudo em português:** nomes, mensagens, comentários e commits. E nunca commite o `.env`.

---

## 7. Como trabalhamos em equipe

```mermaid
flowchart LR
    D["dev"] -->|"criar branch"| F["feature/minha-tarefa"]
    F -->|"commits pequenos"| C["commits"]
    C -->|"git push"| GH["GitHub"]
    GH -->|"Pull Request"| RV["outra pessoa revisa"]
    RV -->|"aprovado"| M["merge na dev"]
    M --> D
```

- A `dev` é a branch de integração; a `main` é a versão estável.
- Cada tarefa nasce de uma branch `feature/...`, com **commits pequenos** no formato `tipo(área): descrição`.
- O PR vai para a `dev` e é revisado por outra pessoa.
- Detalhes em [`fluxo-de-desenvolvimento.md`](../guia/fluxo-de-desenvolvimento.md).

---

## 8. Primeiros passos (roteiro de onboarding)

1. **Rode o projeto.** Siga o [`como-rodar.md`](como-rodar.md) e faça login com um usuário de teste (ou o administrador).
2. **Abra o cardápio e observe o caminho.** No navegador, abra o console (F12) → aba Network → recarregue a tela. Veja a requisição `/api/cardapio` e o JSON que voltou.
3. **Siga o código.** Abra `routes.php`, ache a rota `/cardapio`; depois `handlers.php`, `rules.php` e `queries.php` do módulo `cardapio`.
4. **Faça a primeira tarefa pequena.** Ex.: melhorar uma mensagem, corrigir um texto ou adicionar um campo de leitura. Passe pelo fluxo: branch → commit → push → PR.
5. **Implemente uma HU de ponta a ponta.** Use o tutorial da seção 8 do [`guia-do-desenvolvedor.md`](../guia/guia-do-desenvolvedor.md).

> Há exercícios práticos no [`roteiro-apresentacao.md`](roteiro-apresentacao.md) para fazer em grupo.

---

## 9. Mini-glossário

| Termo | Explicação simples |
| --- | --- |
| **API** | O "garçom": recebe pedidos do frontend e devolve respostas |
| **Endpoint** | Um endereço da API, como `GET /api/cardapio` |
| **Rota** | A regra que liga um endereço a uma função e a quem pode acessá-lo |
| **Handler** | A função que recebe a requisição e devolve a resposta |
| **Regra** | A função que decide (valida, calcula, aplica uma regra de negócio) |
| **Query** | O comando SQL que conversa com o banco |
| **JSON** | Formato de texto usado para trocar dados entre frontend e API |
| **Sessão** | A "memória" do servidor sobre quem está logado |
| **Cookie** | O bilhete que o navegador guarda e reenvia para identificar a sessão |
| **Branch** | Uma linha paralela de desenvolvimento no Git |
| **Commit** | Um registro de alteração no Git |
| **PR (Pull Request)** | Pedido para revisar e juntar uma branch na outra |
| **Merge** | Juntar uma branch na outra |
| **CSP** | Política de segurança que impede scripts e estilos inline |
| **XSS** | Ataque que faz um texto virar código na tela de outra pessoa |
| **SQL injection** | Ataque que faz um valor digitado virar comando no banco |

---

## 10. Para continuar estudando

| Documento | Para quê |
| --- | --- |
| [`como-rodar.md`](como-rodar.md) | Subir o ambiente e resolver problemas comuns |
| [`guia-do-desenvolvedor.md`](../guia/guia-do-desenvolvedor.md) | Como tudo funciona, com exemplos e tutorial de uma HU |
| [`arquitetura-inicial.md`](../arquitetura/arquitetura-inicial.md) | Referência rápida da arquitetura |
| [`especificacao.md`](../arquitetura/especificacao.md) | Permissões, endpoints e regras por HU |
| [`fluxo-de-desenvolvimento.md`](../guia/fluxo-de-desenvolvimento.md) | Branches, commits e pull requests |
| [`decisoes-e-trade-offs.md`](../arquitetura/decisoes-e-trade-offs.md) | Por que escolhemos cada coisa e quando rever |
| [`glossario.md`](../referencia/glossario.md) | Vocabulário do domínio da pizzaria |
