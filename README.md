# 🍕 TudoNaMesa

**Sistema web de gerenciamento interno para pizzarias**, desenvolvido como projeto acadêmico para as disciplinas de **Engenharia de Software II** e **Projeto Integrador II**, do curso de Análise e Desenvolvimento de Sistemas da **FATEC Ourinhos**.

O TudoNaMesa tem como objetivo automatizar e organizar os processos internos de uma pizzaria, centralizando o gerenciamento de funcionários, cardápio, mesas, reservas, comandas, pedidos e pagamentos em um único sistema.

A solução busca substituir processos manuais, reduzir erros no registro de pedidos, facilitar a comunicação entre atendimento e cozinha e proporcionar maior controle sobre a operação do estabelecimento.

---

## 📖 Sobre o projeto

O projeto surgiu a partir da análise dos processos utilizados em uma pizzaria, na qual foram identificadas dificuldades relacionadas ao registro manual de pedidos e ao gerenciamento das operações internas.

Entre os problemas identificados estavam:

- Erros de interpretação causados pela escrita manual;
- Rasuras e possíveis perdas de comandas;
- Dificuldade de acompanhar o andamento dos pedidos;
- Falta de organização no controle de mesas e reservas;
- Dificuldade de manter um histórico centralizado de pagamentos.

Como solução, foi desenvolvido o TudoNaMesa: um sistema web no qual os funcionários podem registrar pedidos, acompanhar seu andamento, administrar comandas e controlar as operações do estabelecimento.

O sistema possui diferentes níveis de acesso, de acordo com as funções dos funcionários, permitindo que cada perfil utilize os recursos correspondentes às suas responsabilidades.

> **Escopo:** o sistema foi desenvolvido com foco na gestão interna da pizzaria. O controle de estoque e o processamento de pagamentos online não fazem parte do MVP.

## ✨ Funcionalidades implementadas

O sistema contempla os principais processos operacionais da pizzaria, distribuídos entre os seguintes módulos:

### 🔐 Autenticação e funcionários
- Login por CPF e senha;
- Controle de acesso conforme as funções do funcionário;
- Cadastro e edição de funcionários;
- Gerenciamento de múltiplas funções por funcionário;
- Inativação e reativação de funcionários;
- Redefinição de senhas pelo administrador.

### 🍕 Cardápio
- Cadastro e gerenciamento de categorias;
- Cadastro e edição de itens;
- Gerenciamento de adicionais permitidos por produto;
- Inativação de itens e categorias;
- Suporte a pizzas meio a meio, com registro dos sabores selecionados.

### 🪑 Mesas e reservas
- Cadastro e gerenciamento de mesas físicas;
- Visualização da situação das mesas;
- Controle de mesas livres, ocupadas, reservadas e inativas;
- Registro e cancelamento de reservas;
- Associação de uma ou mais mesas a uma reserva;
- Validação de conflitos de horários nas reservas.

### 🧾 Comandas e pedidos
- Abertura de comandas para mesas;
- Abertura de comandas para retirada;
- Edição e transferência de comandas;
- Cancelamento de comandas com justificativa;
- Registro de pedidos e seus respectivos itens;
- Inclusão de quantidades, observações e adicionais;
- Preservação dos preços registrados no momento do pedido;
- Edição e cancelamento de pedidos com histórico de alterações.

### 👨‍🍳 Cozinha
- Visualização da fila de pedidos;
- Acompanhamento dos pedidos pendentes;
- Atualização dos status dos pedidos;
- Atualização periódica da tela para acompanhar o andamento da produção.

### 💰 Pagamentos e relatórios
- Finalização de comandas;
- Registro de pagamentos;
- Histórico de pagamentos e comandas encerradas;
- Consulta dos itens consumidos;
- Relatórios operacionais e financeiros;
- Impressão dos relatórios em PDF.

## 🛠️ Tecnologias utilizadas

| Tecnologia | Aplicação |
| --- | --- |
| HTML5 | Estrutura das páginas |
| CSS3 | Estilização e interface |
| JavaScript | Interações e funcionalidades do frontend |
| PHP 8.3 | Backend e processamento das requisições |
| MariaDB 11.4 | Banco de dados relacional |
| Docker | Containerização do ambiente |
| Docker Compose | Orquestração dos serviços |
| MkDocs Material | Documentação técnica navegável |

O backend utiliza PHP procedural, sem frameworks, com organização por módulos, regras de negócio, consultas e rotas.

## 🏗️ Arquitetura e organização

O projeto utiliza uma arquitetura em que o frontend se comunica com o backend por meio de uma API REST, responsável por validar as requisições, aplicar as regras de negócio e acessar o banco de dados.

O Apache disponibiliza as páginas do frontend na raiz da aplicação e a API no caminho `/api`.

O ambiente é composto por dois serviços principais:

- **app:** aplicação PHP 8.3 com Apache;
- **db:** banco de dados MariaDB 11.4.

Também existem serviços opcionais para administração do banco e visualização da documentação.

### Estrutura do projeto

```text
Tudo_Na_Mesa/
├── frontend/
│   ├── assets/                 # Arquivos compartilhados de CSS, JS e imagens
│   └── features/               # Telas e funcionalidades do sistema
│
├── backend/
│   ├── public/                 # Entrada pública da API
│   └── src/
│       ├── core/                # Núcleo da aplicação
│       ├── modules/             # Módulos e regras de negócio
│       └── routes.php           # Definição das rotas e permissões
│
├── database/
│   ├── init/                    # Estrutura inicial e dados de desenvolvimento
│   └── migrations/              # Migrações do banco de dados
│
├── docker/                      # Configurações do PHP e Apache
├── scripts/                     # Scripts de manutenção e backup
├── docs/                        # Documentação técnica
├── mkdocs.yml                   # Configuração do MkDocs
├── compose.yaml                 # Serviços Docker Compose
└── .env.example                 # Modelo das variáveis de ambiente
```

## 🚀 Como executar o projeto

### Pré-requisitos

Antes de iniciar, é necessário ter instalado:

- [Git](https://git-scm.com/);
- [Docker](https://www.docker.com/);
- Docker Compose (incluído no Docker Desktop).

Não é necessário instalar PHP, Apache ou MariaDB diretamente na máquina, pois esses serviços são executados em contêineres.

### 1. Clonar o repositório

```bash
git clone https://github.com/CarlosEduardoAndradeVenancio/Tudo_Na_Mesa.git

cd Tudo_Na_Mesa
```

A documentação de desenvolvimento utiliza a branch `main`:

```bash
git switch main
```

### 2. Configurar as variáveis de ambiente

Crie o arquivo `.env` a partir do modelo disponibilizado:

```bash
cp .env.example .env
```

Abra o arquivo `.env` e configure as credenciais do banco de dados:

```env
WEB_PORT=8090

ADMINER_PORT=8091
PHPMYADMIN_PORT=8082
DOCS_PORT=8092

DB_NAME=tudonamesa
DB_USER=tudonamesa
DB_PASSWORD=sua_senha
DB_ROOT_PASSWORD=sua_senha_root
```

**Importante:** substitua as senhas de exemplo por valores próprios. O arquivo `.env` não deve ser enviado ao Git.

### 3. Inicializar o sistema

Na raiz do projeto, execute:

```bash
docker compose up --build
```

O Docker irá construir a aplicação, iniciar os contêineres e configurar o banco de dados na primeira execução.

### 4. Acessar a aplicação

Após a inicialização, acesse:

**Aplicação:** http://localhost:8090

**Verificação da API:** http://localhost:8090/api/saude

### 5. Usuários de teste

O projeto disponibiliza usuários de desenvolvimento para testar os diferentes níveis de acesso:

| Perfil | CPF | Senha |
| --- | --- | --- |
| Administrador | `000.000.000-00` | `admin123` |
| Garçom | `111.111.111-11` | `senha123` |
| Caixa | `222.222.222-22` | `senha123` |
| Cozinha | `333.333.333-33` | `senha123` |

> **Atenção:** essas credenciais são destinadas exclusivamente ao ambiente de desenvolvimento e demonstração. Não devem ser utilizadas em uma implantação real.

## 🧰 Serviços opcionais

O projeto disponibiliza serviços adicionais por meio dos perfis do Docker Compose.

### Administração do banco de dados

Para iniciar o Adminer e o phpMyAdmin:

```bash
docker compose --profile dev up
```

Acessos:

- **Adminer:** http://localhost:8091
- **phpMyAdmin:** http://localhost:8082

Utilize o serviço `db` como servidor e as credenciais configuradas no `.env`.

### Documentação técnica

O projeto possui uma documentação navegável desenvolvida com MkDocs Material.

Para iniciar:

```bash
docker compose --profile docs up
```

Acesse:

http://localhost:8092

## 📚 Documentação

A documentação técnica reúne informações sobre os requisitos, arquitetura, organização do código, regras de negócio e decisões tomadas durante o desenvolvimento.

**Começando:**

- [Entenda o projeto](docs/comecando/entenda-o-projeto.md) — visão geral do funcionamento e da organização do sistema;
- [Como executar](docs/comecando/como-rodar.md) — instruções de instalação e execução;
- [Cartão de bolso](docs/comecando/cheatsheet.md) — resumo de comandos e regras importantes;
- [Roteiro de apresentação](docs/comecando/roteiro-apresentacao.md) — material de apoio para apresentação e integração.

**Desenvolvimento:**

- [Guia do desenvolvedor](docs/guia/guia-do-desenvolvedor.md) — orientação para compreender e implementar funcionalidades;
- [Fluxo de desenvolvimento](docs/guia/fluxo-de-desenvolvimento.md) — organização de branches, commits e pull requests.

**Arquitetura:**

- [Visão geral da arquitetura](docs/arquitetura/arquitetura-inicial.md);
- [Especificação técnica](docs/arquitetura/especificacao.md);
- [Diagramas](docs/arquitetura/diagramas.md);
- [Decisões e trade-offs](docs/arquitetura/decisoes-e-trade-offs.md);
- [Decisões para revisar](docs/arquitetura/decisoes-para-revisar.md);
- [Melhorias e ideias](docs/arquitetura/melhorias-e-ideias.md);
- [ADRs — Registros de Decisões de Arquitetura](docs/arquitetura/adr/).

**Referência:**

- [Glossário](docs/referencia/glossario.md).

## 🔮 Trabalhos futuros

Embora o sistema contemple os principais processos definidos para o projeto, existem possibilidades de evolução que podem ampliar seus recursos.

Entre as melhorias previstas estão:

- Implementação de testes automatizados para consultas e endpoints;
- Atualização em tempo real utilizando WebSocket ou SSE;
- Desenvolvimento de uma versão PWA para dispositivos móveis;
- Implementação de autenticação em dois fatores;
- Recuperação de senha por e-mail;
- Ampliação dos registros de auditoria;
- Backup em armazenamento externo;
- Painéis com gráficos e indicadores gerenciais;
- Exportação de relatórios e dados;
- Suporte ao gerenciamento de múltiplas unidades.

Essas melhorias representam possibilidades de continuidade e não fazem parte das funcionalidades atualmente entregues.

## 🤖 Uso de Inteligência Artificial

Durante o desenvolvimento do projeto, foram utilizadas ferramentas de Inteligência Artificial, como **ChatGPT, Claude e Gemini**, como recursos auxiliares.

As ferramentas foram utilizadas para apoiar atividades como:

- Revisão ortográfica e gramatical;
- Organização de informações;
- Esclarecimento de dúvidas;
- Compreensão de conceitos técnicos;
- Identificação de inconsistências;
- Revisão de conteúdos;
- Geração da identidade visual do sistema.

Seu uso teve caráter exclusivamente auxiliar, sem substituir a pesquisa, a análise crítica, as decisões técnicas ou a responsabilidade dos integrantes. Todas as sugestões foram avaliadas e revisadas pela equipe, responsável pela versão final do trabalho.

## 🎓 Aprendizados e objetivos alcançados

O desenvolvimento do TudoNaMesa proporcionou a aplicação prática dos conhecimentos adquiridos ao longo da formação acadêmica, integrando diferentes áreas do desenvolvimento de software.

Entre os principais conhecimentos trabalhados estão:

- Levantamento e análise de requisitos;
- Definição de regras de negócio e critérios de aceitação;
- Modelagem de banco de dados;
- Desenvolvimento frontend e backend;
- Integração com banco de dados relacional;
- Organização de código e arquitetura de software;
- Containerização com Docker;
- Controle de versão com Git e GitHub;
- Planejamento e acompanhamento de atividades utilizando Scrum;
- Documentação técnica de software.

O projeto também contribuiu para o desenvolvimento de habilidades relacionadas ao trabalho em equipe, comunicação, organização e resolução de problemas.

## 👥 Equipe

Projeto desenvolvido por acadêmicos do curso de **Análise e Desenvolvimento de Sistemas — FATEC Ourinhos**.

**Integrantes:**

- Ana Luisa Luvisoto
- Carlos Eduardo de Andrade Venancio
- Gabriel Lucrécio da Costa
- Lavínia Nardo Inocencio
 

Projeto desenvolvido no contexto acadêmico das disciplinas de **Engenharia de Software II**, **Banco de Dados I**, **Projeto Integrador II** e **Desenvolvimento Web — 2026**.

---

<p align="center">
  <strong>🍕 TudoNaMesa</strong><br>
  Sistema web de gerenciamento interno para pizzarias.<br>
  Projeto acadêmico — FATEC Ourinhos
</p>
