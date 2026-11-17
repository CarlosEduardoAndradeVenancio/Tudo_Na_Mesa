# Decisões e trade-offs — TudoNaMesa

Toda decisão técnica troca uma coisa por outra: ganhamos simplicidade e pagamos em flexibilidade, ganhamos segurança e pagamos em código, e assim por diante. Este documento mostra, para cada escolha da base, **o que poderíamos ter feito no lugar**, o que ganhamos, o que pagamos e **quando valeria a pena mudar**.

> **Por que isso importa:** saber o preço de cada escolha evita dois erros comuns: defender uma decisão em situações em que ela já não serve, e trocar uma decisão boa só porque a alternativa "parece mais moderna".

| Documento | Diferença |
| --- | --- |
| [`adr/`](adr/0001-monorepo-com-fronteiras-cliente-servidor.md) | Registro **formal e curto** de cada decisão (o que foi decidido e por quê) |
| **Este documento** | **Comparação aprofundada** com as alternativas, incluindo os pontos fracos da nossa escolha |
| [`guia-do-desenvolvedor.md`](../guia/guia-do-desenvolvedor.md) | Como usar o que foi decidido no dia a dia |
| [`melhorias-e-ideias.md`](melhorias-e-ideias.md) | Propostas concretas de melhoria, com exemplos |

**O contexto que pesa em quase todas as escolhas:**

- Equipe pequena, iniciante e com **um semestre** de prazo (RT02, RT03).
- **HTML, CSS, JavaScript e PHP** fixados pela RT01. A RT01 fixa as **linguagens**; não usar frameworks nem bibliotecas é uma **decisão nossa** (ADR 0003), não uma exigência da disciplina.
- Uma única pizzaria, com algumas dezenas de mesas e poucos aparelhos ao mesmo tempo. Escala **não** é o problema; **erros e perda de pedidos** são (seção 1.3 da documentação).
- O objetivo também é **aprender** engenharia de software, então clareza vale mais que esperteza.

## Sumário

| # | Decisão | Escolhemos | Principal alternativa | Facilidade de mudar depois |
| --- | --- | --- | --- | --- |
| 1 | [Organização do repositório](#1-monorepo--repositórios-separados) | Monorepo | Repositórios separados | 🟢 Fácil |
| 2 | [Estilo do PHP](#2-php-procedural--php-orientado-a-objetos--framework) | Procedural, sem framework | Laravel / Slim / OOP | 🔴 Difícil |
| 3 | [Como as telas são geradas](#3-api-json--html-estático--php-gerando-o-html) | API JSON + HTML estático | PHP gerando o HTML | 🔴 Difícil |
| 4 | [Frontend](#4-multipágina-com-js-puro--spa-com-framework) | Multipágina, JS puro | SPA com React/Vue | 🟡 Médio |
| 5 | [Servidor](#5-um-container-apache--mod_php--nginx--php-fpm-ou-containers-separados) | Um Apache com mod_php | Nginx + PHP-FPM | 🟢 Fácil |
| 6 | [Ambiente](#6-docker--xampp--servidor-embutido-do-php) | Docker | XAMPP | 🟢 Fácil |
| 7 | [Banco de dados](#7-mariadb--mysql--postgresql--sqlite) | MariaDB | PostgreSQL | 🔴 Difícil |
| 8 | [Tempo real](#8-polling--sse--websocket) | Polling a cada 3 s | SSE / WebSocket | 🟢 Fácil |
| 9 | [Roteamento e permissões](#9-tabela-de-rotas-central--um-arquivo-php-por-endpoint) | Tabela central de rotas | Um `.php` por endpoint | 🟡 Médio |
| 10 | [Autenticação](#10-sessão-php--jwt) | Sessão PHP com cookie | JWT | 🟡 Médio |
| 11 | [Dados do usuário logado](#11-reler-o-funcionário-a-cada-requisição--guardar-tudo-na-sessão) | Relidos a cada requisição | Guardados na sessão | 🟢 Fácil |
| 12 | [Carregamento dos módulos](#12-carregar-todos-os-módulos--carregar-só-o-necessário) | Todos, com `glob` | Só o da rota / autoload | 🟢 Fácil |
| 13 | [Camadas do módulo](#13-três-camadas-por-módulo--tudo-no-handler) | handler / rules / queries | Tudo no handler | 🟡 Médio |
| 14 | [Mensagens de erro](#14-mensagens-prontas-no-backend--códigos-traduzidos-no-frontend) | Prontas no backend | Códigos traduzidos no front | 🟢 Fácil |
| 15 | [Permissões no frontend](#15-permissões-das-telas-duplicadas--fonte-única-no-backend) | Lista duplicada (`TELAS`) | Fonte única no backend | 🟢 Fácil |
| 16 | [Política de segurança (CSP)](#16-csp-rígida--csp-flexível-ou-nenhuma) | Rígida, sem inline | Flexível / nenhuma | 🟢 Fácil |
| 17 | [Evolução do banco](#17-scripts-de-criação--down--v--migrations) | Scripts de criação + `down -v` | Migrations | 🟡 Médio |
| 18 | [Valores calculados](#18-calcular-na-hora--gravar-em-colunas) | Calcular na hora | Gravar em colunas | 🟡 Médio |
| 19 | [Preço no pedido](#19-copiar-o-preço-no-pedido--sempre-consultar-o-cardápio) | Cópia do preço no pedido | Consultar o cardápio | 🔴 Difícil |
| 20 | [Exclusão](#20-inativar--apagar) | Inativar / status | `DELETE` | 🟡 Médio |
| 21 | [Chaves primárias](#21-chave-artificial--chave-natural) | Artificiais (`id_mesa`) | Naturais (`numero`) | 🔴 Difícil |
| 22 | [Listas fixas](#22-enum--tabela-de-domínio) | `ENUM` | Tabela de domínio | 🟢 Fácil |
| 23 | [Regras no banco](#23-regras-no-php-e-no-banco--só-no-php) | PHP **e** `CHECK` | Só no PHP | 🟢 Fácil |
| 24 | [Concorrência](#24-trava-pessimista-for-update--otimista-ou-restrição-no-banco) | `FOR UPDATE` (pessimista) | Versão (otimista) / restrição | 🟢 Fácil |
| 25 | [Adicionais](#25-tabela-de-adicionais--item-pai-no-próprio-pedido) | Tabela própria | `id_item_pai` | 🟡 Médio |
| 26 | [Pagamento](#26-um-pagamento-por-comanda--pagamento-dividido) | Um por comanda | Pagamento dividido | 🟡 Médio |
| 27 | [Datas da reserva](#27-datetime-de-início-e-fim--data--horas-separadas) | `inicio_em`/`fim_em` | `data` + horas | 🟡 Médio |
| 28 | [Login](#28-login-pelo-cpf--nome-de-usuário-ou-e-mail) | CPF | Nome de usuário / e-mail | 🟡 Médio |
| 29 | [Testes](#29-testes-manuais--testes-automatizados) | Manuais (pelos CAs) | Automatizados | 🟢 Fácil |
| 30 | [Senhas](#30-bcrypt--argon2id) | bcrypt (`PASSWORD_DEFAULT`) | Argon2id | 🟢 Fácil |

🟢 Fácil: dá para trocar em um PR, sem afetar o resto. 🟡 Médio: exige mexer em vários lugares ou migrar dados. 🔴 Difícil: muda a base do projeto; trocar no meio do semestre custaria sprints.

---

## Parte 1 — Arquitetura e stack

### 1. Monorepo × repositórios separados

**Escolhemos:** um repositório com `frontend/`, `backend/`, `database/`, `docker/` e `docs/` ([ADR 0001](adr/0001-monorepo-com-fronteiras-cliente-servidor.md)).

| | Monorepo (nosso) | Repositórios separados |
| --- | --- | --- |
| Uma HU (tela + API + tabela) | Uma branch, um PR | Dois ou três PRs que precisam entrar juntos |
| Ambiente | Um `docker compose up` | Precisa juntar os repositórios para rodar |
| Versões front × back | Sempre combinam | Podem ficar incompatíveis |
| Permissões de acesso | Todos veem tudo | Dá para separar equipes |
| Tamanho | Cresce com tudo junto | Cada um fica menor |

**O preço que pagamos:** as fronteiras (o front não acessa o banco, o back não gera HTML) dependem de **disciplina e revisão**, porque nada na estrutura as impede.

**Quando rever:** só se surgirem equipes separadas para front e back ou um aplicativo móvel com ciclo de entrega próprio. Para este projeto, provavelmente nunca.

---

### 2. PHP procedural × PHP orientado a objetos × framework

**Escolhemos:** PHP 8.3 procedural, funções com prefixo do módulo, sem Composer ([ADR 0003](adr/0003-api-procedural-com-rotas-e-sessao.md)).

| | Procedural (nosso) | OOP sem framework | Framework (Laravel, Slim) |
| --- | --- | --- | --- |
| Curva de aprendizado | Baixa: é o que a equipe já sabe | Média: classes, interfaces, autoload | Alta: convenções, ORM, CLI, Composer |
| Código para começar | Já está pronto na base (~350 linhas de núcleo) | Teríamos que escrever o mesmo núcleo em classes | Quase nada: roteador, validação, sessão e ORM vêm prontos |
| Organização | Por convenção (prefixo, 3 arquivos) | Namespaces e classes | Imposta pelo framework |
| Segurança pronta | A que escrevemos (e testamos) | A que escrevermos | CSRF, validação, ORM, hash, *rate limit* |
| Migrations, testes, filas | Não temos | Não temos | Já vêm prontos |
| Entender o que acontece | Total: dá para ler o núcleo inteiro | Total | Parcial: muita "mágica" |
| Valor na apresentação | Mostra que a equipe entende HTTP, sessão e SQL | Idem | Mostra domínio de ferramenta de mercado |

**Por que escolhemos:** com um semestre e uma equipe iniciante, o tempo gasto aprendendo um framework seria tirado das HUs. E escrever o núcleo (roteador, sessão, transações) ensina justamente o que um framework esconde.

**O preço que pagamos:**
- Tudo que um framework daria de graça é **responsabilidade nossa**: migrations, limite de tentativas de login, validação mais rica.
- Sem namespaces, a disciplina de prefixos é **manual**.
- No mercado, quase ninguém começa um projeto PHP novo assim; o aprendizado de Laravel ficaria para depois.

**Quando rever:** se o sistema fosse continuar depois da disciplina, com mais desenvolvedores, valeria migrar para um framework. Durante o semestre, trocar no meio custaria mais do que ganharia.

---

### 3. API JSON + HTML estático × PHP gerando o HTML

Esta é a decisão mais estrutural do projeto, e a alternativa é o jeito "clássico" de fazer PHP (o que muitos já fizeram no XAMPP).

**Escolhemos:** o backend só responde **JSON**; as telas são arquivos HTML estáticos que buscam os dados com `fetch`.

**A alternativa:** cada tela é um `.php` que consulta o banco e **imprime o HTML** já com os dados (`<?php foreach ($mesas as $m): ?> ... <?php endforeach ?>`), e os formulários fazem `POST` para outro `.php`.

| | API JSON (nosso) | PHP gerando HTML |
| --- | --- | --- |
| Familiaridade da equipe | Menor: exige `fetch`, `async/await`, montar o DOM | Maior: é o PHP "de sempre" |
| Separação de responsabilidades | Clara: front cuida da tela, back cuida das regras | HTML, SQL e regra tendem a se misturar no mesmo arquivo |
| Telas que se atualizam sozinhas (RNF02) | Natural: o polling só busca JSON | Precisa de JS e de endpoints JSON **de qualquer jeito** |
| Proteção contra XSS | `textContent` no JS | `htmlspecialchars()` em **cada** `echo` (um esquecimento e já tem brecha) |
| Proteção contra CSRF | `SameSite=Strict` + JSON basta | Formulários precisam de token CSRF |
| Futuro aplicativo móvel (RT04) | A API já serve | Teria que criar uma API depois |
| Testar a regra sem a tela | `curl` na API | Mais difícil |
| Primeira carga da tela | HTML vazio + uma requisição de dados (um instante de "Carregando…") | Já chega pronta |
| Quantidade de código | Maior (front + back para cada tela) | Menor para telas simples |

**Por que escolhemos:** duas telas centrais (cozinha e mesas) **precisam** de JavaScript buscando dados de qualquer jeito. Com o PHP gerando HTML, teríamos os dois modelos misturados no mesmo projeto. Ficando só com a API, existe um modelo único, e as regras ficam isoladas da apresentação.

**O preço que pagamos:** mais JavaScript para escrever, e cada tela faz pelo menos duas requisições (`/autenticacao/me` + os dados).

**Quando rever:** dificilmente. Se a equipe tiver muita dificuldade com JavaScript, telas **administrativas** simples (cadastros) poderiam ser geradas em PHP, mas isso criaria dois jeitos de fazer a mesma coisa.

---

### 4. Multipágina com JS puro × SPA com framework

**Escolhemos:** uma página HTML por tela, JavaScript em módulos nativos (`import`), sem build.

| | Multipágina, JS puro (nosso) | SPA (React, Vue, Svelte) | JS puro + biblioteca leve (htmx, Alpine) |
| --- | --- | --- | --- |
| Ferramentas | Nenhuma: editor + navegador | Node, npm, bundler (Vite), build a cada mudança | Um `<script>` |
| Aprender | Só a linguagem e o DOM | JSX/templates, estado, componentes, hooks | Atributos da biblioteca |
| Telas com muito estado (montar um pedido com itens, adicionais e observações) | Trabalhoso: atualizar o DOM à mão | Natural: o estado gera a tela | Médio |
| Navegar entre telas | Recarrega a página (refaz `/me`) | Instantâneo | Recarrega |
| Perder o que foi digitado ao trocar de tela | Sim | Não | Sim |
| Dependências para atualizar | Nenhuma | Centenas de pacotes npm | Uma |
| Combina com "sem bibliotecas" | ✅ | ❌ | ❌ |

**O preço que pagamos:** a tela de **novo pedido** (HU05) será a mais trabalhosa: lista de itens, adicionais por item, quantidades, observações, total. Sem um framework, é preciso organizar bem o código (uma função que redesenha a lista a partir de um array, por exemplo) para não virar uma confusão de `createElement`.

**Quando rever:** se a tela de pedidos ficar difícil de manter. Uma saída intermediária, que não quebra a decisão, é criar um pequeno padrão próprio em `assets/js/` ("estado → função `desenhar()`").

---

### 5. Um container Apache + mod_php × Nginx + PHP-FPM ou containers separados

**Escolhemos:** um único container `php:8.3-apache` servindo o frontend e a API na mesma origem.

| | Apache + mod_php, um container (nosso) | Nginx + PHP-FPM | Front e back em containers/domínios separados |
| --- | --- | --- | --- |
| Configuração | Mínima (imagem oficial pronta) | Dois serviços e um arquivo de ligação | Precisa de CORS ou de um proxy |
| Cookie de sessão | Funciona direto (mesma origem) | Funciona direto | Exige `SameSite=None` + HTTPS ou proxy |
| Conexões longas (SSE) | Cada uma prende um processo do Apache | Mais eficiente | Depende |
| Desempenho em escala | Suficiente para uma pizzaria | Melhor sob muita carga | Escala front e back separadamente |

**Quando rever:** se um dia usarmos SSE (decisão 8) ou houver muito tráfego. Fora isso, a diferença é invisível para o projeto.

---

### 6. Docker × XAMPP × servidor embutido do PHP

**Escolhemos:** Docker Compose ([ADR 0002](adr/0002-php-apache-mariadb-em-docker.md)).

| | Docker (nosso) | XAMPP | `php -S` + banco local |
| --- | --- | --- | --- |
| Mesmo ambiente para todos | ✅ Versões fixas | ❌ Cada máquina com a sua | ❌ |
| Instalação | Docker Desktop (no Windows, com WSL 2) | Um instalador | PHP + banco instalados à mão |
| Consumo de memória | Maior (principalmente no Windows) | Menor | Menor |
| Configuração do Apache/PHP versionada | ✅ `docker/` no Git | ❌ Fica em cada máquina | ❌ |
| Curva de aprendizado | Comandos novos (`compose`, volumes) | Familiar | Baixa |
| Aproxima de produção | ✅ | ❌ | ❌ |

**O preço que pagamos:** computadores com pouca memória sofrem com o Docker no Windows, e o grupo precisa aprender o básico de `docker compose`. Problemas de "o banco não atualizou" vêm de não entender volumes (está no [guia](../guia/guia-do-desenvolvedor.md#3-ambiente-de-desenvolvimento-docker)).

**Quando rever:** se alguém do grupo não conseguir rodar o Docker. Como o código não depende do Docker, essa pessoa pode usar o XAMPP **temporariamente**, configurando as variáveis `DB_*` e apontando o Apache para as mesmas pastas.

---

### 7. MariaDB × MySQL × PostgreSQL × SQLite

**Escolhemos:** MariaDB 11.4.

| | MariaDB (nosso) | MySQL 8.4 | PostgreSQL | SQLite |
| --- | --- | --- | --- | --- |
| Familiaridade (XAMPP) | ✅ É o banco do XAMPP | ✅ Quase idêntico | ❌ Sintaxe e ferramentas diferentes | Média |
| `CHECK` | ✅ | ✅ | ✅ | ✅ |
| Impedir reservas sobrepostas **no próprio banco** | ❌ (precisa de `FOR UPDATE` no PHP) | ❌ | ✅ Restrição de exclusão (`EXCLUDE ... &&`) | ❌ |
| Índice único parcial ("número único só entre mesas ativas") | ❌ | ❌ | ✅ | ✅ |
| Escritas simultâneas | ✅ | ✅ | ✅ | ⚠️ Uma escrita por vez no arquivo |
| Precisa de servidor | Sim | Sim | Sim | Não (é um arquivo) |
| Hospedagem barata | ✅ Muito comum | ✅ | Comum | ✅ |

**O ponto mais interessante:** no PostgreSQL, a RN05 poderia ser garantida **pelo próprio banco** (exemplo ilustrativo):

```sql
-- PostgreSQL (ilustrativo: exige a extensão btree_gist e uma coluna "periodo" do tipo tsrange)
-- O banco recusaria sozinho duas reservas sobrepostas da mesma mesa.
ALTER TABLE reserva_mesas
  ADD CONSTRAINT sem_sobreposicao EXCLUDE USING gist (id_mesa WITH =, periodo WITH &&);
```

No MariaDB, a mesma garantia exige transação + `SELECT ... FOR UPDATE` no PHP ([guia, seção 9](../guia/guia-do-desenvolvedor.md#9-transações-e-concorrência-com-demonstração)). Funciona (testamos), mas depende de **todo** código que cria reservas lembrar de fazer isso.

**Por que escolhemos:** familiaridade e hospedagem fácil. As vantagens do PostgreSQL afetam só uma ou duas regras.

**Quando rever:** só no início de um projeto. Trocar de banco no meio exige revisar todo o SQL.

---

### 8. Polling × SSE × WebSocket

**Escolhemos:** a tela pergunta ao servidor a cada 3 s ([ADR 0006](adr/0006-polling-em-vez-de-sse.md)).

| | Polling (nosso) | Long polling | SSE | WebSocket |
| --- | --- | --- | --- | --- |
| Atraso | Até 3 s (o RNF02 aceita) | Quase imediato | Imediato | Imediato |
| Implementação | Trivial (`polling.js`) | Média | Média | Alta (servidor separado em PHP) |
| Funciona com Apache + mod_php comum | ✅ | ⚠️ Prende processos | ⚠️ Prende um processo por tela aberta | ❌ |
| Requisições sem novidade | Muitas (a maioria responde "nada mudou") | Poucas | Nenhuma | Nenhuma |
| Sessão PHP | Sem cuidado especial | Precisa liberar a sessão (`session_write_close`) senão trava as outras requisições do mesmo navegador | Idem | Autenticação própria |

**O preço que pagamos:** tráfego desperdiçado. Como estimativa, 10 aparelhos fazendo polling a cada 3 s dão de 3 a 4 requisições por segundo, cada uma com poucas consultas simples. Para uma pizzaria, isso é desprezível.

**Quando rever:** se o atraso de até 3 s incomodar na cozinha. A troca é localizada (ADR 0006): `polling.js` e os endpoints de listagem.

---

## Parte 2 — Backend

### 9. Tabela de rotas central × um arquivo PHP por endpoint

**Escolhemos:** todas as rotas em `routes.php`, com as funções permitidas em cada linha, e checagem no roteador antes do handler.

**A alternativa clássica:** `api/mesas_listar.php`, `api/mesas_cadastrar.php`..., cada um começando com um `require 'verifica_login.php'`.

| | Tabela central (nosso) | Um arquivo por endpoint |
| --- | --- | --- |
| Ver todas as permissões | Um arquivo | Abrir dezenas de arquivos |
| Esquecer de proteger um endpoint | Impossível: a permissão é obrigatória na `rota()` | Basta esquecer um `require` |
| URLs com parâmetro (`/mesas/7`) | ✅ | `?id=7` na query string |
| 404 e 405 corretos | Automáticos | Feitos à mão |
| Simplicidade para quem nunca viu | Precisa entender o roteador | Imediata |
| Conflito no Git | `routes.php` é editado por todos | Raro |

**O preço que pagamos:** `routes.php` vira um ponto de conflito no Git (todos adicionam linhas nele). Mitigação: cada módulo tem seu bloco comentado.

---

### 10. Sessão PHP × JWT

**Escolhemos:** sessão no servidor e cookie `HttpOnly` + `SameSite=Strict`.

| | Sessão (nosso) | JWT (token assinado) |
| --- | --- | --- |
| Inativar alguém **agora** | ✅ Imediato | ❌ O token vale até expirar (ou exige uma lista de bloqueio, o que é de novo uma sessão) |
| Onde fica no navegador | Cookie que o JS **não** lê | Normalmente no `localStorage`, que um XSS lê |
| CSRF | Resolvido com `SameSite=Strict` | Sem cookie, não há CSRF |
| Vários servidores | Precisa compartilhar as sessões | Qualquer servidor valida |
| App móvel | Possível, mas menos comum | Natural |
| Complexidade | Nativa do PHP | Biblioteca ou implementação de assinatura |

**Por que escolhemos:** front e API estão na mesma origem, há um único servidor e precisamos de inativação imediata. É exatamente o cenário em que a sessão é melhor.

**Quando rever:** se surgir um app móvel nativo ou vários servidores.

---

### 11. Reler o funcionário a cada requisição × guardar tudo na sessão

**Escolhemos:** a sessão guarda só o id; nome, funções e `ativo` são relidos do banco em toda requisição autenticada.

| | Reler (nosso) | Guardar na sessão | Sessão + "versão" do funcionário |
| --- | --- | --- | --- |
| Inativação e mudança de função | Valem na hora | Só no próximo login | Valem na hora |
| Custo | +2 consultas simples por requisição | Zero | +1 consulta leve |
| Complexidade | Baixa | Mínima | Média (incrementar a versão em toda alteração) |

**O preço que pagamos:** duas consultas a mais por requisição, irrelevantes nesse volume (e somadas ao polling, ainda são poucas).

**Quando rever:** só se o banco virar gargalo, o que não deve acontecer aqui.

---

### 12. Carregar todos os módulos × carregar só o necessário

**Escolhemos:** o `bootstrap.php` faz `require` de todos os arquivos de `modules/*/` em toda requisição.

| | Carregar tudo (nosso) | Só o módulo da rota | Autoload (Composer) |
| --- | --- | --- | --- |
| Chamar a regra de outro módulo | Simplesmente chamar | Precisa de `require` manual | Automático, mas só funciona com classes |
| Custo por requisição | ~30 arquivos (o OPcache torna isso barato) | Menor | Menor |
| Risco | Código solto num módulo roda em toda requisição | Esquecer um `require` | — |

**Quando rever:** nunca, para este tamanho de projeto.

---

### 13. Três camadas por módulo × tudo no handler

**Escolhemos:** `handlers.php` (HTTP), `rules.php` (regras puras) e `queries.php` (SQL).

| | Três camadas (nosso) | Tudo no handler | Mais camadas (services, repositories, DTOs…) |
| --- | --- | --- | --- |
| Arquivos para uma funcionalidade | 3 | 1 | 5 ou mais |
| Achar onde está a RN05 | `reservas/rules.php` | No meio de um handler grande | Em algum service |
| Testar a regra sem banco | ✅ | ❌ | ✅ |
| Funcionalidades triviais | Burocracia leve (às vezes o `rules.php` fica quase vazio) | Rápido | Muita burocracia |

**O preço que pagamos:** para um CRUD simples, separar em três arquivos parece exagero. Vale pela consistência: todos sabem onde procurar.

---

### 14. Mensagens prontas no backend × códigos traduzidos no frontend

**Escolhemos:** o backend responde `{"erro": "Já existe a mesa 7."}` e a tela exibe o texto como veio.

| | Mensagem pronta (nosso) | Código (`MESA_DUPLICADA`) traduzido no front |
| --- | --- | --- |
| Código na tela | Uma linha (`erro.textContent = e.message`) | Um dicionário de mensagens |
| Mensagens consistentes entre telas | ✅ Vêm de um lugar | ✅ |
| Vários idiomas | ❌ | ✅ |
| Front reagir a um erro específico | Precisa de `codigo` no corpo do erro | Natural |
| Quem decide o texto que o usuário vê | O backend | O frontend |

**Quando rever:** só se precisarmos de outro idioma. O campo `codigo` já permite casos específicos sem mudar o padrão.

---

## Parte 3 — Frontend

### 15. Permissões das telas duplicadas × fonte única no backend

**Escolhemos:** quem pode abrir cada tela fica em `TELAS` (`navegacao.js`), e quem pode chamar cada endpoint fica em `routes.php`. São **duas listas** que precisam bater.

| | Duas listas (nosso) | Backend informa as telas permitidas no `/autenticacao/me` |
| --- | --- | --- |
| Simplicidade | ✅ | Um mapa de telas no PHP |
| Risco de divergir | ⚠️ Alguém muda uma lista e esquece a outra | Nenhum |
| Gravidade de divergir | Baixa: no pior caso, a tela abre e a API responde 403 | — |

**Este é um ponto fraco conhecido da base.** A segurança não é afetada (o backend sempre confere), mas a experiência pode ficar inconsistente.

**Quando rever:** é uma melhoria barata e candidata para breve: o `/autenticacao/me` devolveria a lista de telas permitidas, calculada no PHP, e `TELAS` ficaria só com títulos e descrições.

---

### 16. CSP rígida × CSP flexível ou nenhuma

**Escolhemos:** `default-src 'self'`: só scripts e estilos vindos de **arquivos** do próprio sistema.

| | Rígida (nosso) | Com `'unsafe-inline'` | Sem CSP |
| --- | --- | --- | --- |
| Um XSS que escape vira ataque real? | Muito difícil | Sim | Sim |
| `onclick=""` e `<script>` inline | ❌ Bloqueados | ✅ | ✅ |
| Usar uma biblioteca de CDN | Precisa liberar o domínio | Precisa liberar | ✅ |
| Erros confusos para iniciantes ("o botão não faz nada") | ⚠️ Aparecem no Console | Não | Não |

**O preço que pagamos:** exemplos da internet com `onclick="..."` não funcionam sem adaptação, e a violação só aparece no Console.

---

## Parte 4 — Banco e modelagem

### 17. Scripts de criação + `down -v` × migrations

> **Revisto em 2026-11-17:** passamos a usar migrations (`database/migrations/` + `./scripts/migrar.sh`, tabela `migrations_aplicadas`). O `001-schema.sql` virou a linha de base congelada; o `down -v` ficou só para recriar o banco do zero ou depois de mudar o seed. Ver `database/README.md`.

**Escolhemos (até 2026-11-17):** `001-schema.sql` cria tudo do zero; mudou o schema, recria o banco (`docker compose down -v`).

**A alternativa:** *migrations*, ou seja, arquivos numerados com **cada mudança** (`003-adiciona-telefone-reserva.sql`) e uma tabela que registra quais já rodaram. O banco evolui sem perder dados.

| | Recriar (nosso) | Migrations |
| --- | --- | --- |
| Simplicidade | ✅ Um arquivo mostra o banco inteiro | O estado atual é a soma de vários arquivos |
| Dados locais | Perdidos a cada mudança | Preservados |
| Banco com dados reais (na pizzaria) | ❌ **Impossível** usar `down -v` | ✅ |
| Ferramenta | Nenhuma | Script próprio ou ferramenta (Phinx, Flyway…) |
| Ordem das mudanças entre colegas | Irrelevante | Pode conflitar (duas migrations "004") |

**O preço que pagamos:** cada mudança no schema apaga os dados de teste de todos. Hoje isso é aceitável, porque o seed recria tudo.

**Quando rever:** **antes da primeira instalação com dados reais.** A partir daí, `001-schema.sql` vira a "linha de base", e cada mudança passa a ser um arquivo novo aplicado sobre ela.

---

### 18. Calcular na hora × gravar em colunas

**Escolhemos:** situação da mesa (view), total do pedido e total da comanda são **calculados** na consulta ([ADR 0004](adr/0004-modelo-de-atendimento-e-permissoes.md)).

| | Calcular (nosso) | Gravar (`mesas.status_ocupacao`, `pedidos.valor_total`) |
| --- | --- | --- |
| Ficar desatualizado | Impossível | Basta um caminho esquecer de atualizar (abrir, pagar, cancelar, transferir, editar item…) |
| Consultas | Mais complexas (JOINs, SUM) | Simples |
| Desempenho | Mais trabalho por consulta | Mais rápido de ler |
| Relatórios grandes (HU11) | Somam muitas linhas | Imediatos |

**Nuance importante:** **gravamos** o total quando ele vira um **fato histórico**. `pagamentos.valor_total` guarda o valor efetivamente recebido, que não pode mudar depois. A regra é: **enquanto o dado pode mudar, calcule; quando vira registro do que aconteceu, grave.**

**Quando rever:** se os relatórios ficarem lentos, o que exigiria muitos anos de dados nessa escala. Antes disso, um índice resolve.

---

### 19. Copiar o preço no pedido × sempre consultar o cardápio

**Escolhemos:** `pedido_itens` e `pedido_item_adicionais` guardam o `preco_unitario` copiado no momento do pedido (RN03). O nome **não** é copiado (commit `91e43cd`): vem de `itens_cardapio` por `JOIN`.

| | Copiar (nosso) | Só referenciar o item |
| --- | --- | --- |
| Mudar o preço afeta pedidos antigos | ❌ Não | ✅ Sim (errado: contraria a RN03) |
| Renomear um item muda o histórico | Sim (o nome não é copiado) | Sim |
| Dados duplicados | Sim (intencional) | Não |
| Alternativa intermediária | — | Tabela de histórico de preços com vigência (complexa) |

Este é um caso em que **duplicar é o correto**: o pedido é um registro do que foi vendido, e não um reflexo do cardápio atual. Para o nome, o grupo aceitou o reflexo do cardápio atual (D1 em [Decisões para revisar](decisoes-para-revisar.md)); voltar a copiá-lo custa duas colunas e um `down -v`.

---

### 20. Inativar × apagar

**Escolhemos:** `ativo`/`ativa = FALSE` ou mudança de `status`; nunca `DELETE`.

| | Inativar (nosso) | Apagar |
| --- | --- | --- |
| Histórico (pedidos antigos apontam para o item) | ✅ Preservado | ❌ Quebra (as chaves estrangeiras impedem) |
| Auditoria (quem fez o quê) | ✅ | ❌ |
| Toda consulta precisa filtrar | ⚠️ `WHERE ativo = TRUE` em todo lugar | Não |
| Valores únicos | ⚠️ Uma mesa 7 inativa impede cadastrar outra mesa 7 (reativa-se a antiga) | Livres |
| LGPD: apagar dados pessoais a pedido | ⚠️ Precisa de anonimização | ✅ |

**O preço que pagamos:** esquecer o filtro `ativo` mostra itens inativos. Quanto à LGPD (RNF06), se um ex-funcionário pedir a exclusão dos dados, a solução seria **anonimizar** (trocar nome e CPF), não apagar a linha.

---

### 21. Chave artificial × chave natural

**Escolhemos:** `id_mesa` como chave, com `numero` único. O MR original usava o número como chave.

| | Artificial (nosso) | Natural (`numero` como PK) |
| --- | --- | --- |
| Renumerar uma mesa | Muda uma coluna | Precisa atualizar todas as referências |
| Legibilidade das tabelas | `id_mesa = 3` não diz qual mesa é | `numero_mesa = 12` é claro |
| JOINs para mostrar o número | Às vezes um JOIN a mais | Não |

O mesmo raciocínio vale para não usar o **CPF** como chave de `funcionarios`.

---

### 22. `ENUM` × tabela de domínio

**Escolhemos:** `ENUM` para funções (`'garcom', 'caixa'...`), status e formas de pagamento.

| | `ENUM` (nosso) | Tabela (`funcoes(id, codigo, nome)`) |
| --- | --- | --- |
| Simplicidade | ✅ Uma coluna | Tabela + JOIN |
| Adicionar um valor | `ALTER TABLE` | `INSERT` |
| Guardar dados do valor (nome exibido, ordem, cor) | ❌ | ✅ |
| Valor inválido | Recusado pelo banco | Recusado pela FK |

**Por que serve aqui:** adicionar uma função nova exige mudar o código de permissões **de qualquer jeito**, então a tabela não daria flexibilidade real.

**Quando rever:** se o administrador precisar **cadastrar** formas de pagamento ou status pela tela.

---

### 23. Regras no PHP e no banco × só no PHP

**Escolhemos:** validar no `rules.php` **e** ter `CHECK`/`UNIQUE` no banco (ex.: edição ou cancelamento de pedido exige motivo em `pedido_historico`).

| | Os dois (nosso) | Só PHP | Só banco |
| --- | --- | --- | --- |
| Mensagem amigável | ✅ (do PHP) | ✅ | ❌ Erro técnico do banco |
| Um bug no PHP grava dado impossível | ❌ O banco recusa | ⚠️ Grava | ❌ O banco recusa |
| Regra escrita duas vezes | ⚠️ Sim | Não | Não |

**O preço que pagamos:** mudar uma regra pode exigir mexer nos dois lugares. Por isso o banco guarda só as regras **estruturais** (o que nunca pode existir), e as regras de negócio que mudam ficam no PHP.

---

### 24. Trava pessimista (`FOR UPDATE`) × otimista ou restrição no banco

**Escolhemos:** para reservas (RN05), travar as mesas com `SELECT ... FOR UPDATE` antes de verificar conflitos.

| | Pessimista (nosso) | Otimista (coluna `versao`) | Restrição no banco | Isolamento `SERIALIZABLE` |
| --- | --- | --- | --- | --- |
| Como funciona | Quem chega depois **espera** | Quem chega depois **falha** e tenta de novo | O banco recusa o dado inválido | O banco detecta o conflito |
| Bom para | "Verificar se está livre e ocupar" | Editar um registro que raramente é editado ao mesmo tempo | Regras simples | Casos gerais |
| Disponível no MariaDB | ✅ | ✅ | ⚠️ Só `UNIQUE`/`CHECK` (sem exclusão de intervalos) | ✅, mas gera mais bloqueios e erros a tratar |
| Risco | Deadlock se travar em ordem diferente (por isso o `ORDER BY id_mesa`) | Tela precisa tratar o "alguém alterou antes" | — | — |

**Onde a trava otimista seria melhor:** na **edição de pedido** (HU07), dois garçons podem abrir o mesmo pedido, e o segundo a salvar apagaria a mudança do primeiro sem perceber. Uma coluna `versao` resolve:

```sql
UPDATE pedidos SET ..., versao = versao + 1 WHERE id_pedido = ? AND versao = ?
-- 0 linhas afetadas → alguém salvou antes → responder 409 "O pedido foi alterado; recarregue."
```

Essa é uma decisão a tomar quando a HU07 for implementada.

---

### 25. Tabela de adicionais × item pai no próprio pedido

**Escolhemos:** `item_adicionais_permitidos` (quais adicionais combinam com cada produto) e `pedido_item_adicionais` (os escolhidos em cada item). A versão anterior usava `id_item_pai` em `pedido_itens`.

| | Tabela de adicionais (nosso) | `id_item_pai` |
| --- | --- | --- |
| Restringir "borda só em pizza" | ✅ | ❌ Qualquer item vira filho de qualquer item |
| Adicional com quantidade própria (2× bacon) | ❌ Vale um por unidade do item | ✅ |
| Total do item | `quantidade × (preço + adicionais)` | Somar pai e filhos |
| Flexibilidade | Menor | Maior (e mais fácil de errar) |

**Limitação que nenhum dos dois modelos resolve: pizza meio a meio.** É muito comum em pizzarias e não está prevista na documentação. Com o modelo atual, seria preciso uma tabela de sabores por item (`pedido_item_sabores`) e uma regra de preço (o maior dos sabores? a média?). **Vale levar ao grupo antes da HU05.**

---

### 26. Um pagamento por comanda × pagamento dividido

**Escolhemos:** um pagamento integral (`UNIQUE` em `pagamentos.id_comanda`), como diz a documentação.

| | Um por comanda (nosso) | Vários pagamentos por comanda |
| --- | --- | --- |
| Simplicidade | ✅ | Calcular saldo, encerrar só quando quitado |
| "Metade no PIX, metade no cartão" | ❌ | ✅ |
| Mudança futura | Remover o `UNIQUE` + regra de saldo + tela | — |

Como cada pessoa já tem a **sua** comanda (RN04), a divisão entre clientes já está resolvida. O que falta é dividir **formas de pagamento** numa mesma comanda.

---

### 27. `DATETIME` de início e fim × data + horas separadas

**Escolhemos:** `inicio_em` e `fim_em` (`DATETIME`). O MR tinha `data` + `horario_inicio`.

| | `DATETIME` (nosso) | `DATE` + `TIME` |
| --- | --- | --- |
| Reserva que passa da meia-noite | ✅ | ❌ (`fim < inicio` no mesmo dia) |
| Verificar sobreposição | Uma comparação simples | Combinar data e hora em cada consulta |
| Filtrar "reservas do dia" | `inicio_em >= '2026-10-20' AND inicio_em < '2026-10-21'` | `data = '2026-10-20'` (mais simples) |

---

### 28. Login pelo CPF × nome de usuário ou e-mail

**Escolhemos:** CPF, como no UC01 e no protótipo (decisão a confirmar com o grupo, seção 7 da especificação).

| | CPF (nosso) | Nome de usuário | E-mail |
| --- | --- | --- | --- |
| Já existe e é único | ✅ | Precisa criar | Nem todo funcionário tem |
| Fácil de digitar no celular | ✅ Teclado numérico | Médio | Médio |
| Dado pessoal (LGPD) | ⚠️ Usado como identificador | ✅ Não é sensível | ⚠️ Pessoal |
| Recuperar senha por e-mail (UC08) | ❌ Precisa de outro contato | ❌ | ✅ |
| Erro de digitação do CPF no cadastro | Difícil de corrigir depois | — | — |

**Quando rever:** se a recuperação de senha por código/e-mail (HU12) for escolhida, será preciso guardar um e-mail ou telefone, e o e-mail poderia virar o login.

---

## Parte 5 — Processo e qualidade

### 29. Testes manuais × testes automatizados

**Escolhemos:** testes das regras puras com `verificar()` em PHP puro (`backend/testes/<modulo>_rules.php`, um arquivo por módulo) e validação manual pelos critérios de aceitação (CAs) para telas, queries e endpoints.

| | Só manual | Script simples nas regras (nosso, junto com o manual) | PHPUnit + testes de API |
| --- | --- | --- | --- |
| Custo para começar | Zero | Um script em PHP puro | Composer + configuração |
| Pega regressões (algo que funcionava e quebrou) | ❌ Só se alguém retestar tudo | ✅ Nas regras | ✅ Em tudo |
| Combina com "sem bibliotecas" | ✅ | ✅ | ❌ |
| Bom para | Telas e fluxos | RN05, RN06, cálculos de total | Projetos maiores |

**O preço que pagamos:** queries, permissões e telas continuam sem teste automático; a cada sprint alguém precisa retestar esses fluxos à mão. E sem CI ninguém é obrigado a rodar os testes antes do merge.

**Quando rever:** ao montar o CI, e se aparecerem bugs de SQL ou de permissão: aí vale um teste de fumaça da API. O formato que usamos (ver `backend/testes/cardapio_rules.php`) é parecido com este exemplo original:

```php
// Ilustrativo — testes/reservas.php, usando a função de exemplo do guia (seção 9)
// Rodar com: docker compose exec app php /var/www/backend/testes/reservas.php
require __DIR__ . '/../src/bootstrap.php';
$agora = new DateTimeImmutable('2026-10-20 12:00');
$inicio = new DateTimeImmutable('2026-10-21 19:00');
$fim = new DateTimeImmutable('2026-10-21 21:00');
assert(reservas_validar_periodo($inicio, $fim, 2, $agora) === null);
assert(reservas_validar_periodo($fim, $inicio, 2, $agora) === 'O término deve ser depois do início.');
```

Rodar `php -l` automaticamente a cada PR (GitHub Actions) também é barato e já evita erros de sintaxe na `dev`.

---

### 30. bcrypt × Argon2id

**Escolhemos:** `password_hash($senha, PASSWORD_DEFAULT)`, que hoje usa **bcrypt**.

| | bcrypt (nosso) | Argon2id |
| --- | --- | --- |
| Seguro para este uso | ✅ | ✅ (recomendação mais atual) |
| Limite de tamanho da senha | 72 bytes | Sem limite prático |
| Disponível sem configurar nada | ✅ | Depende de como o PHP foi compilado |
| Trocar depois | Fácil: `password_needs_rehash()` atualiza o hash no próximo login | — |

**Quando rever:** a qualquer momento, sem migrar dados: os hashes antigos continuam funcionando.

---

## Pontos fracos conhecidos da base atual

Em resumo, o que **sabemos** que poderia ser melhor, com a sugestão para cada ponto:

| Ponto fraco | Impacto | Sugestão | Quando |
| --- | --- | --- | --- |
| Permissões de tela duplicadas (decisão 15) | Baixo | `/autenticacao/me` devolve as telas permitidas | Quando for conveniente |
| Sem migrations (decisão 17) | Alto **em produção** | Migrations numeradas sobre o `001-schema.sql` | Antes da primeira instalação real |
| Testes só das regras e sem CI (decisão 29) | Médio | Rodar `backend/testes/*.php` e `php -l` no CI; teste de fumaça da API | Próxima sprint |
| Edição simultânea de pedido (decisão 24) | Médio | Coluna `versao` (trava otimista) | Na HU07 |
| Pizza meio a meio (decisão 25) | Alto se a pizzaria usar | Decidir com o grupo e modelar sabores | Antes da HU05 |
| Pagamento com duas formas (decisão 26) | Baixo | Remover o `UNIQUE` + saldo | Se a pizzaria pedir |
| Sem limite de tentativas de login | Médio | Contador de falhas por CPF com bloqueio temporário | Antes de produção |
| RN05 depende de lembrar o `FOR UPDATE` (decisão 24) | Médio | Criar reservas só por **uma** função do módulo `reservas` | Na HU03 |
| Tela de novo pedido sem framework (decisão 4) | Médio | Padrão "estado → `desenhar()`" em `assets/js/` | Na HU05 |

## Sinais de que é hora de rever uma decisão

- **"Toda vez que mexo em X, quebra Y"** → falta separação ou teste (decisões 13 e 29).
- **"Esquecemos de atualizar a outra lista"** → falta uma fonte única (decisão 15).
- **"Não dá para mudar o banco sem perder os dados"** → hora das migrations (decisão 17).
- **"A tela está muito difícil de manter"** → organizar o JS ou rever a decisão 4.
- **"A pizzaria pediu algo que o modelo não comporta"** (meio a meio, pagamento dividido) → rever a modelagem **antes** de implementar, registrando na seção 6 da especificação.
- **Nunca** por "a alternativa é mais moderna" sem um problema concreto que ela resolva.

Ao mudar uma decisão, registre: atualize o ADR correspondente (ou crie um novo, marcando o antigo como "substituído") e este documento.
