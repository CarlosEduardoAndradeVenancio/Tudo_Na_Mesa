# Plano de execução — HU09: cadastro de funcionários pelo administrador

!!! warning "Documento histórico"
    Este plano descreve a primeira versão da HU09. Depois dela, a senha temporária
    gerada pelo servidor, a troca obrigatória no primeiro acesso e a função
    Administrador Master foram removidas: hoje o administrador escolhe a senha no
    cadastro e pode alterá-la (assim como o CPF) na edição. Veja a
    [especificação](../arquitetura/especificacao.md).

> Documento de apoio para implementação. Siga os passos na ordem; cada etapa
> indica o arquivo, o que fazer e por quê. A fonte de verdade continua sendo a
> [especificação](../arquitetura/especificacao.md) e o
> [glossário](../referencia/glossario.md).

## 1. Objetivo e escopo

Permitir que **somente o administrador** cadastre um novo funcionário informando
**nome, sobrenome, CPF e funções**, e visualize a lista de funcionários já
cadastrados. A senha inicial é **gerada automaticamente pelo servidor** e
mostrada uma única vez ao administrador.

**Inclui**

- `POST /api/funcionarios` — cria funcionário com uma ou mais funções.
- `GET /api/funcionarios` — lista para a tela administrativa.
- Tela `/features/funcionarios/` com formulário e tabela.
- Senha temporária gerada no backend, com 5 caracteres alfanuméricos.
- Senha sempre com `password_hash()`; troca obrigatória no primeiro acesso
  (`deve_trocar_senha = TRUE`, RNF03).

**Não inclui nesta entrega**

- Editar nome/funções (`PUT /funcionarios/{id}`).
- Inativar/reativar funcionário.
- Redefinir senha pelo administrador (HU12).
- Excluir registros — o sistema não apaga; apenas inativa.
- Envio da senha por e-mail, SMS ou WhatsApp.

## 2. Decisões já tomadas

1. **Funções múltiplas.** O schema e a RN02/CA08 permitem várias funções por
   funcionário. A tela terá checkboxes (Garçom, Caixa, Cozinha, Administrador),
   exigindo pelo menos uma. O vocabulário do projeto é **função**, não “cargo”
   (ver glossário).
2. **Senha temporária automática**, gerada pelo servidor:
   - 5 caracteres;
   - alfabeto `A-Z`, `a-z` e `0-9`;
   - sem caractere especial;
   - gerada com `random_int()` (CSPRNG), nunca com `rand()` ou `mt_rand()`;
   - exibida **uma única vez** na resposta do cadastro e na tela, como um captcha;
   - guardada apenas como hash;
   - troca obrigatória no primeiro login.
   - A regra existente de **8 caracteres** (`AUTENTICACAO_TAMANHO_MINIMO_SENHA`)
     continua valendo **só para a nova senha** escolhida na troca. Não altere essa
     constante.
3. **Nome e sobrenome separados** (o schema exige `sobrenome`; CA08 fala em nome
   e sobrenome). Ambos obrigatórios.
4. **CPF** normalizado para 11 dígitos por `autenticacao_normalizar_cpf()`.
   Validação apenas de formato (`^[0-9]{11}$`), como no `CHECK` do banco. Não
   validar dígito verificador nesta entrega.
5. **Somente administrador.** A rota declara `['administrador']`; o frontend já
   tem a tela em `TELAS` com a mesma permissão.

> **Risco aceito:** uma senha de 5 caracteres tem cerca de 916 milhões de
> combinações e o sistema ainda não limita tentativas de login. Como ela é
> temporária e o funcionário troca no primeiro acesso, a decisão foi mantida.
> Antes de produção, vale implementar o limite de tentativas (item S1 de
> [melhorias](../arquitetura/melhorias-e-ideias.md)).

## 3. Branch

```bash
git switch dev
git pull --ff-only
git switch -c feature/funcionarios-cadastro
```

## 4. Lembretes da arquitetura

Antes de codar, releia estes pontos para não fugir do padrão do projeto:

- PHP **procedural**, sem classes, sem Composer, sem framework.
- Todas as funções são globais e **devem ter prefixo do módulo**
  (`funcionarios_...`). Não repita nomes entre `handlers.php`, `rules.php` e
  `queries.php`: seria erro fatal de função redeclarada.
- `handlers.php` só lida com HTTP (entrada e resposta). **Nada de SQL.**
- `rules.php` só toma decisões a partir de argumentos. **Nada de HTTP e nada de SQL.**
- `queries.php` só acessa o banco. **Nada de regra de negócio.**
- Toda permissão fica em `backend/src/routes.php`; o handler não repete a checagem.
- SQL sempre com `?`, nunca concatenando valores.
- Operações com mais de uma escrita usam `transacao()`.
- Frontend sem bibliotecas, sem build e sem `innerHTML` com dados da API.
- CSP bloqueia `<script>` e `style=""` inline.
- Cores, fontes e componentes vêm de `frontend/assets/css/global.css`.

## 5. Backend

### 5.1 `backend/src/routes.php`

Adicione na seção de funcionários:

```php
// --- funcionarios (HU09, HU12) -----------------------------------
rota('GET',  '/funcionarios', 'funcionarios_listar',    ['administrador']);
rota('POST', '/funcionarios', 'funcionarios_cadastrar', ['administrador']);
```

Por que:

- o roteador responde 401 sem login e 403 para quem não é administrador;
- o nome do handler é o segundo argumento;
- `GET` também é só do administrador, porque a tela mostra CPF e funções.

### 5.2 `backend/src/core/http.php` — novo helper de lista

O formulário envia `funcoes` como **array**. O helper `campo_texto()` rejeita
arrays de propósito, então adicione um helper específico:

```php
/**
 * Lê uma lista de valores escalares do corpo JSON ([] se não veio).
 * Responde 400 se o campo não for uma lista ou tiver objeto/lista dentro.
 */
function campo_lista(array $dados, string $campo): array
{
    $valor = $dados[$campo] ?? [];
    if (!is_array($valor) || !array_is_list($valor)) {
        erro(400, "O campo \"{$campo}\" deve ser uma lista.");
    }
    foreach ($valor as $item) {
        if (!is_scalar($item)) {
            erro(400, "O campo \"{$campo}\" deve conter apenas textos.");
        }
    }
    return array_map(static fn ($item) => (string) $item, $valor);
}
```

Esse helper será reaproveitado em adicionais do cardápio e em mesas de reserva.

### 5.3 `backend/src/modules/funcionarios/rules.php`

Substitua o comentário “A fazer” pelas funções puras abaixo:

```php
const FUNCIONARIOS_SENHA_TEMPORARIA_TAMANHO = 5;
const FUNCIONARIOS_SENHA_TEMPORARIA_ALFABETO =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Gera a senha temporária: 5 caracteres entre A-Z, a-z e 0-9. */
function funcionarios_gerar_senha_temporaria(): string
{
    $senha  = '';
    $ultimo = strlen(FUNCIONARIOS_SENHA_TEMPORARIA_ALFABETO) - 1;

    for ($i = 0; $i < FUNCIONARIOS_SENHA_TEMPORARIA_TAMANHO; $i++) {
        $senha .= FUNCIONARIOS_SENHA_TEMPORARIA_ALFABETO[random_int(0, $ultimo)];
    }

    return $senha;
}

/** Devolve a mensagem de erro, ou null se nome/sobrenome estão aceitáveis. */
function funcionarios_validar_nome(string $nome, string $sobrenome): ?string
{
    if ($nome === '' || $sobrenome === '') {
        return 'Informe nome e sobrenome.';
    }
    if (mb_strlen($nome) > 60) {
        return 'O nome deve ter no máximo 60 caracteres.';
    }
    if (mb_strlen($sobrenome) > 100) {
        return 'O sobrenome deve ter no máximo 100 caracteres.';
    }
    return null;
}

/** Devolve a mensagem de erro, ou null se o CPF já estiver normalizado e válido. */
function funcionarios_validar_cpf(string $cpf): ?string
{
    if (!preg_match('/^[0-9]{11}$/', $cpf)) {
        return 'O CPF deve ter 11 dígitos.';
    }
    return null;
}

/** Remove vazios, duplicados e ordena as funções. */
function funcionarios_normalizar_funcoes(array $funcoes): array
{
    $funcoes = array_map('trim', $funcoes);
    $funcoes = array_filter($funcoes, static fn ($f) => $f !== '');
    $funcoes = array_values(array_unique($funcoes));
    sort($funcoes);
    return $funcoes;
}

/** Devolve a mensagem de erro, ou null se as funções são válidas. */
function funcionarios_validar_funcoes(array $funcoes): ?string
{
    if ($funcoes === []) {
        return 'Selecione pelo menos uma função.';
    }
    foreach ($funcoes as $funcao) {
        if (!in_array($funcao, FUNCOES, true)) {
            return 'Função inválida.';
        }
    }
    return null;
}
```

Por que:

- `FUNCOES` já existe em `core/auth.php` com as quatro funções e é a mesma lista
  do `ENUM` do banco. Use-a em vez de duplicar.
- `random_int()` é criptograficamente seguro.
- As funções não chamam `erro()` nem tocam no banco; devolvem mensagens para o
  handler decidir o status HTTP.
- `autenticacao_normalizar_cpf()` e `autenticacao_gerar_hash()` serão chamadas
  pelo handler, não por `rules.php` de funcionarios. Isso respeita a regra de
  chamadas entre módulos.

### 5.4 `backend/src/modules/funcionarios/queries.php`

Use nomes diferentes dos handlers. Sugestão:

```php
/** Lista todos os funcionários com as funções agregadas. */
function funcionarios_buscar_todos(): array
{
    return consultar(
        'SELECT f.id_funcionario, f.nome, f.sobrenome, f.cpf, f.ativo, f.criado_em,
                GROUP_CONCAT(ff.funcao ORDER BY ff.funcao) AS funcoes
           FROM funcionarios f
           LEFT JOIN funcionario_funcoes ff ON ff.id_funcionario = f.id_funcionario
          GROUP BY f.id_funcionario
          ORDER BY f.nome, f.sobrenome'
    );
}

/** Cria o funcionário e suas funções na mesma transação. Devolve o id gerado. */
function funcionarios_inserir_com_funcoes(array $funcionario, array $funcoes): int
{
    return transacao(function () use ($funcionario, $funcoes) {
        executar(
            'INSERT INTO funcionarios
                (nome, sobrenome, cpf, senha_hash, deve_trocar_senha, ativo)
             VALUES (?, ?, ?, ?, TRUE, TRUE)',
            [
                $funcionario['nome'],
                $funcionario['sobrenome'],
                $funcionario['cpf'],
                $funcionario['senha_hash'],
            ]
        );

        $id = ultimo_id();

        foreach ($funcoes as $funcao) {
            executar(
                'INSERT INTO funcionario_funcoes (id_funcionario, funcao) VALUES (?, ?)',
                [$id, $funcao]
            );
        }

        return $id;
    });
}

/** Um funcionário pelo id, já com as funções em lista (para responder 201). */
function funcionarios_buscar_por_id(int $idFuncionario): ?array
{
    $funcionario = consultar_um(
        'SELECT id_funcionario, nome, sobrenome, cpf, ativo, criado_em
           FROM funcionarios
          WHERE id_funcionario = ?',
        [$idFuncionario]
    );
    if ($funcionario === null) {
        return null;
    }

    $funcoes = consultar(
        'SELECT funcao FROM funcionario_funcoes WHERE id_funcionario = ? ORDER BY funcao',
        [$idFuncionario]
    );

    $funcionario['funcoes'] = array_column($funcoes, 'funcao');
    return $funcionario;
}
```

Por que:

- `GROUP_CONCAT` evita uma consulta por funcionário na listagem.
- `transacao()` garante que um erro ao gravar as funções não deixe funcionário
  sem função no banco.
- `funcionarios_buscar_todos` e `funcionarios_inserir_com_funcoes` têm nomes
  distintos dos handlers (`funcionarios_listar` e `funcionarios_cadastrar`).

### 5.5 `backend/src/modules/funcionarios/handlers.php`

Implemente os dois handlers:

```php
function funcionarios_listar(array $params): void
{
    $funcionarios = funcionarios_buscar_todos();

    foreach ($funcionarios as &$funcionario) {
        $funcionario['id_funcionario'] = (int) $funcionario['id_funcionario'];
        $funcionario['ativo']          = (bool) $funcionario['ativo'];
        $funcionario['funcoes']        = $funcionario['funcoes'] === null
            ? []
            : explode(',', $funcionario['funcoes']);
    }
    unset($funcionario);

    resposta_json(['funcionarios' => $funcionarios]);
}

function funcionarios_cadastrar(array $params): void
{
    $dados = entrada_json();

    $nome      = trim(campo_texto($dados, 'nome'));
    $sobrenome = trim(campo_texto($dados, 'sobrenome'));
    $cpf       = autenticacao_normalizar_cpf(campo_texto($dados, 'cpf'));
    $funcoes   = funcionarios_normalizar_funcoes(campo_lista($dados, 'funcoes'));

    $problema = funcionarios_validar_nome($nome, $sobrenome)
        ?? funcionarios_validar_cpf($cpf)
        ?? funcionarios_validar_funcoes($funcoes);

    if ($problema !== null) {
        erro(422, $problema);
    }

    $senhaTemporaria = funcionarios_gerar_senha_temporaria();

    try {
        $id = funcionarios_inserir_com_funcoes(
            [
                'nome'       => $nome,
                'sobrenome'  => $sobrenome,
                'cpf'        => $cpf,
                'senha_hash' => autenticacao_gerar_hash($senhaTemporaria),
            ],
            $funcoes
        );
    } catch (PDOException $e) {
        if (violou_restricao_unica($e, 'uq_funcionarios_cpf')) {
            erro(409, 'CPF já cadastrado no sistema.');
        }
        throw $e;
    }

    resposta_json([
        'id_funcionario'   => $id,
        'senha_temporaria' => $senhaTemporaria,
    ], 201);
}
```

Por que:

- O handler não checa função; o roteador já fez isso.
- A senha em texto puro existe só nesta função e na resposta 201.
- O hash vem de `autenticacao_gerar_hash()`, função de regra do módulo
  `autenticacao`.
- A `UNIQUE` do banco é a proteção contra duas requisições simultâneas com o
  mesmo CPF; o `catch` transforma o erro do banco em 409 com mensagem clara.
- A resposta 201 devolve a senha **uma única vez**. `GET /funcionarios` não
  devolve `senha_temporaria` nem `senha_hash`.

### 5.6 Contrato da API

`POST /api/funcionarios`

```json
{
  "nome": "Fulano",
  "sobrenome": "Teste",
  "cpf": "123.456.789-01",
  "funcoes": ["garcom", "caixa"]
}
```

Resposta `201`:

```json
{
  "id_funcionario": 7,
  "senha_temporaria": "aB3xZ"
}
```

Erros previstos:

| Status | Quando |
| --- | --- |
| 400 | JSON inválido ou `funcoes` que não é lista |
| 401 | Sem login |
| 403 | Logado, mas sem a função `administrador` |
| 409 | CPF já cadastrado (`uq_funcionarios_cpf`) |
| 422 | Nome/sobrenome vazio, CPF fora de 11 dígitos, nenhuma função ou função inválida |

## 6. Frontend

### 6.1 `frontend/features/funcionarios/index.html`

Mantenha a estrutura atual e escreva o formulário em HTML estático (como em
`login.html`). Não use `style=""` nem `<script>` inline.

```html
<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Funcionários — TudoNaMesa</title>
  <link rel="icon" href="/assets/img/icone.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/css/global.css">
  <link rel="stylesheet" href="/features/funcionarios/index.css">
</head>
<body>
  <header id="cabecalho"></header>
  <main id="conteudo">
    <section class="card">
      <h2>Novo funcionário</h2>
      <form id="form-funcionario">
        <label>Nome
          <input name="nome" maxlength="60" required autocomplete="off">
        </label>
        <label>Sobrenome
          <input name="sobrenome" maxlength="100" required autocomplete="off">
        </label>
        <label>CPF
          <input name="cpf" inputmode="numeric" maxlength="14"
                 placeholder="000.000.000-00" required autocomplete="off">
        </label>

        <fieldset class="funcoes">
          <legend>Funções</legend>
          <label><input type="checkbox" name="funcoes" value="garcom"> Garçom</label>
          <label><input type="checkbox" name="funcoes" value="caixa"> Caixa</label>
          <label><input type="checkbox" name="funcoes" value="cozinha"> Cozinha</label>
          <label><input type="checkbox" name="funcoes" value="administrador"> Administrador</label>
        </fieldset>

        <p id="erro" class="erro" role="alert"></p>
        <p id="aviso" class="aviso" role="status"></p>
        <button class="btn" type="submit">Cadastrar funcionário</button>
      </form>
    </section>

    <section id="senha-gerada" class="card" hidden>
      <h2>Senha temporária</h2>
      <p>Anote e entregue ao funcionário. Ela não será exibida novamente.</p>
      <output id="valor-senha" class="senha-temporaria"></output>
      <button type="button" id="copiar-senha" class="btn btn-secundario">Copiar</button>
    </section>

    <section class="card">
      <h2>Funcionários cadastrados</h2>
      <div id="lista-funcionarios"></div>
    </section>
  </main>
  <script type="module" src="/features/funcionarios/index.js"></script>
</body>
</html>
```

### 6.2 `frontend/features/funcionarios/index.css`

Só o necessário para o fieldset e a senha em destaque:

```css
.funcoes {
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  padding: var(--espaco);
  margin-bottom: 0.75rem;
}

.funcoes legend {
  font-weight: 600;
  padding: 0 0.35rem;
}

.funcoes label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 400;
  margin-bottom: 0.35rem;
}

.funcoes input {
  width: auto;
  margin: 0;
}

.aviso {
  color: var(--cor-sucesso);
  min-height: 1.5em;
  margin: 0 0 0.75rem;
}

.senha-temporaria {
  display: block;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 2rem;
  letter-spacing: 0.35rem;
  padding: 0.75rem 1rem;
  margin: 0.75rem 0;
  background: var(--cor-fundo);
  border: 1px dashed var(--cor-destaque);
  border-radius: var(--raio);
  user-select: all;
}
```

### 6.3 `frontend/features/funcionarios/index.js`

Modelo de implementação:

```js
// Tela de funcionários: cadastro (HU09) e listagem. Só administrador.
import { api } from '/assets/js/api.js';
import { abrirTela } from '/assets/js/layout.js';

await abrirTela('funcionarios');

const form        = document.getElementById('form-funcionario');
const erro        = document.getElementById('erro');
const aviso       = document.getElementById('aviso');
const blocoSenha  = document.getElementById('senha-gerada');
const valorSenha  = document.getElementById('valor-senha');
const botaoCopiar = document.getElementById('copiar-senha');
const lista       = document.getElementById('lista-funcionarios');
const botao       = form.querySelector('button[type="submit"]');

const ROTULOS_FUNCAO = {
  garcom: 'Garçom',
  caixa: 'Caixa',
  cozinha: 'Cozinha',
  administrador: 'Administrador',
};

function formatarCpf(cpf) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function criarCelula(texto) {
  const celula = document.createElement('td');
  celula.textContent = texto;
  return celula;
}

function mostrarLista(funcionarios) {
  lista.replaceChildren();

  if (funcionarios.length === 0) {
    const vazio = document.createElement('p');
    vazio.textContent = 'Nenhum funcionário cadastrado.';
    lista.append(vazio);
    return;
  }

  const tabela = document.createElement('table');
  const cabecalho = tabela.createTHead().insertRow();
  for (const titulo of ['Nome', 'CPF', 'Funções', 'Situação']) {
    const th = document.createElement('th');
    th.textContent = titulo;
    cabecalho.append(th);
  }

  const corpo = tabela.createTBody();
  for (const funcionario of funcionarios) {
    const linha = corpo.insertRow();
    linha.append(criarCelula(`${funcionario.nome} ${funcionario.sobrenome}`));
    linha.append(criarCelula(formatarCpf(funcionario.cpf)));

    const funcoes = funcionario.funcoes
      .map((funcao) => ROTULOS_FUNCAO[funcao] ?? funcao)
      .join(', ');
    linha.append(criarCelula(funcoes));

    const situacao = document.createElement('td');
    const selo = document.createElement('span');
    selo.className = `selo ${funcionario.ativo ? 'selo-sucesso' : 'selo-neutro'}`;
    selo.textContent = funcionario.ativo ? 'Ativo' : 'Inativo';
    situacao.append(selo);
    linha.append(situacao);
  }

  lista.append(tabela);
}

async function carregarFuncionarios() {
  const { funcionarios } = await api('/funcionarios');
  mostrarLista(funcionarios);
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  erro.textContent = '';
  aviso.textContent = '';
  blocoSenha.hidden = true;
  botao.disabled = true;

  const dados = new FormData(form);
  const funcoes = dados.getAll('funcoes');

  if (funcoes.length === 0) {
    erro.textContent = 'Selecione pelo menos uma função.';
    botao.disabled = false;
    return;
  }

  const nome = dados.get('nome');

  try {
    const criado = await api('/funcionarios', {
      metodo: 'POST',
      corpo: {
        nome,
        sobrenome: dados.get('sobrenome'),
        cpf: dados.get('cpf'),
        funcoes,
      },
    });

    form.reset();
    valorSenha.textContent = criado.senha_temporaria;
    blocoSenha.hidden = false;
    aviso.textContent = `Funcionário ${nome} cadastrado. Entregue a senha temporária.`;
    await carregarFuncionarios();
  } catch (e) {
    erro.textContent = e.message;
  } finally {
    botao.disabled = false;
  }
});

botaoCopiar.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(valorSenha.textContent);
    botaoCopiar.textContent = 'Copiado!';
    setTimeout(() => { botaoCopiar.textContent = 'Copiar'; }, 2000);
  } catch {
    const selecao = window.getSelection();
    const intervalo = document.createRange();
    intervalo.selectNodeContents(valorSenha);
    selecao.removeAllRanges();
    selecao.addRange(intervalo);
    aviso.textContent = 'Selecione o texto e copie manualmente.';
  }
});

await carregarFuncionarios();
```

Por que:

- `abrirTela('funcionarios')` confere login e permissão antes de tudo.
- `api()` trata JSON, erro, 401 e a troca de senha obrigatória.
- `replaceChildren()` limpa a lista sem recriar a seção.
- `textContent` é obrigatório para dados vindos da API; `innerHTML` abriria XSS.
- A senha temporária só é exibida no bloco `#senha-gerada`, que fica escondido
  até o cadastro.
- `navigator.clipboard` funciona em `localhost`; o `catch` cobre navegador antigo
  ou permissão negada.

## 7. Documentação a atualizar

Quando terminar a implementação:

1. Em `docs/arquitetura/especificacao.md`, seção 2.2, marque como implementadas:
   - `GET /funcionarios ✔`
   - `POST /funcionarios ✔`
   - mantenha `PUT /funcionarios/{id}` e `POST /funcionarios/{id}/redefinir-senha`
     sem o ✔.
2. Ainda na especificação, seção 3 (linha de **Senhas/RNF03**), acrescente que a
   senha temporária é gerada pelo servidor com **5 caracteres alfanuméricos**
   (`A-Z`, `a-z`, `0-9`), exibida uma única vez e substituída no primeiro acesso.
3. **Nenhuma alteração de schema.** A tabela `funcionarios` e
   `funcionario_funcoes` já atendem. Não é preciso apagar o volume do banco.
4. Não adicione este plano ao menu do MkDocs; ele é um documento de trabalho.

## 8. Verificação

### 8.1 Sintaxe

```bash
docker compose exec app php -l backend/src/core/http.php
docker compose exec app php -l backend/src/routes.php
docker compose exec app php -l backend/src/modules/funcionarios/rules.php
docker compose exec app php -l backend/src/modules/funcionarios/queries.php
docker compose exec app php -l backend/src/modules/funcionarios/handlers.php

cp frontend/features/funcionarios/index.js /tmp/funcionarios.mjs
node --check /tmp/funcionarios.mjs

docker compose run --rm docs build --strict
```

### 8.2 Teste manual pela interface

1. Suba o ambiente: `docker compose up --build`.
2. Entre como administrador (`00000000000` / `admin123`).
3. Troque a senha temporária quando o sistema pedir.
4. Abra **Funcionários**.
5. Cadastre `Fulano / Teste / 123.456.789-01 / Garçom`.
6. Confira:
   - aparece a senha temporária com 5 caracteres;
   - o botão **Copiar** funciona;
   - o funcionário aparece na tabela com CPF formatado, função “Garçom” e
     situação “Ativo”.
7. Cadastre outro com **duas funções** (ex.: Garçom + Caixa) e confira as duas
   na tabela.
8. Saia e entre com o CPF cadastrado e a senha gerada, respeitando
   maiúsculas/minúsculas.
9. Confirme que o sistema obriga a troca de senha e que a nova senha exige pelo
   menos 8 caracteres.
10. Depois da troca, confirme que o novo funcionário só acessa as telas das
    funções dele.

### 8.3 Teste dos erros

| Cenário | Resultado esperado |
| --- | --- |
| CPF já cadastrado | 409 “CPF já cadastrado no sistema.” |
| CPF com menos de 11 dígitos | 422 “O CPF deve ter 11 dígitos.” |
| Nenhuma função marcada | 422 “Selecione pelo menos uma função.” |
| Nome ou sobrenome vazio | 422 “Informe nome e sobrenome.” |
| `funcoes` enviado como texto | 400 “O campo `funcoes` deve ser uma lista.” |
| Sem login | 401 |
| Logado como garçom/caixa/cozinha | 403 |

### 8.4 Teste direto da API (opcional)

Com o ambiente no ar em `localhost:8090`:

```bash
# login do administrador (guarda o cookie)
curl -c /tmp/admin.txt -X POST localhost:8090/api/autenticacao/login \
  -H 'Content-Type: application/json' \
  -d '{"cpf":"00000000000","senha":"admin123"}'

# troca da senha temporária do administrador
curl -b /tmp/admin.txt -c /tmp/admin.txt -X POST localhost:8090/api/autenticacao/trocar-senha \
  -H 'Content-Type: application/json' \
  -d '{"senha_atual":"admin123","senha_nova":"admin1234"}'

# cadastro
curl -b /tmp/admin.txt -X POST localhost:8090/api/funcionarios \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Fulano","sobrenome":"Teste","cpf":"12345678901","funcoes":["garcom","caixa"]}'

# listagem (não pode conter senha nem hash)
curl -b /tmp/admin.txt localhost:8090/api/funcionarios

# tentativa sem permissão (login de garçom em outro cookie)
curl -c /tmp/garcom.txt -X POST localhost:8090/api/autenticacao/login \
  -H 'Content-Type: application/json' \
  -d '{"cpf":"11111111111","senha":"senha123"}'
curl -b /tmp/garcom.txt -i localhost:8090/api/funcionarios
```

### 8.5 Conferências finais

- [ ] A senha gerada casa com `/^[A-Za-z0-9]{5}$/`.
- [ ] Vários cadastros geram senhas diferentes.
- [ ] A senha funciona no login e é sensível a maiúsculas/minúsculas.
- [ ] `GET /api/funcionarios` não devolve `senha_temporaria` nem `senha_hash`.
- [ ] `docker compose logs app` não mostra a senha gerada.
- [ ] O novo funcionário não acessa nada antes de trocar a senha.
- [ ] A lista funciona com zero, um e vários funcionários.
- [ ] Nenhuma tela usa `innerHTML` com dados da API.

## 9. Commits e PR

Sugestão de commits pequenos:Letras maiúsculas: podem ser usadas para estética (ex: @NomeExemplo), mas a plataforma trata as letras de forma maiúscula e minúscula como iguais

```text
feat(funcionarios): cadastra funcionário com funções
feat(funcionarios): adiciona tela de cadastro e listagem
docs(funcionarios): registra endpoints implementados
```

PR de `feature/funcionarios-cadastro` para `dev`:

- Título: `HU09 — Cadastro de funcionários (criar e listar)`.
- Descrição com o checklist de `fluxo-de-desenvolvimento.md`.
- Peça revisão de outra pessoa do grupo antes do merge.

## 10. Armadilhas comuns

- **Função redeclarada:** não use o mesmo nome em `handlers.php` e
  `queries.php`. O PHP carrega todos os módulos no mesmo espaço global.
- **SQL no handler:** toda consulta fica em `queries.php`.
- **Checar permissão no handler:** desnecessário; o roteador já fez.
- **Usar `campo_texto()` para `funcoes`:** ele rejeita array de propósito; use
  `campo_lista()`.
- **Validar a senha temporária com mínimo de 8:** não faça. Os 8 caracteres são
  para a nova senha da troca.
- **Guardar a senha em texto puro:** só o hash vai para o banco.
- **Devolver a senha no GET:** ela aparece apenas na resposta 201.
- **Usar `rand()`/`mt_rand()`:** use `random_int()`.
- **Esquecer `transacao()`:** funcionário sem funções ficaria gravado se o
  segundo `INSERT` falhasse.
- **Usar `innerHTML`:** sempre `textContent`/`createElement`.
- **Adicionar `style=""` ou `<script>` inline:** a CSP do Apache bloqueia.
- **Alterar o schema sem necessidade:** esta HU não exige mudança de banco.

## 11. Próximos passos depois desta entrega

- `PUT /funcionarios/{id}` para editar nome e funções.
- Inativar/reativar funcionário (nunca apagar).
- HU12: redefinir senha temporária pelo administrador, reaproveitando
  `funcionarios_gerar_senha_temporaria()`.
- Limite de tentativas de login (S1) para reduzir o risco da senha de 5
  caracteres.
