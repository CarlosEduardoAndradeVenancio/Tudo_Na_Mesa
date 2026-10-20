# 🍕 TudoNaMesa

Sistema de gerenciamento para pizzarias, desenvolvido como projeto acadêmico para a disciplina de **Engenharia de Software II** da **FATEC Ourinhos**.

O **TudoNaMesa** tem como proposta centralizar e integrar processos essenciais de uma pizzaria, principalmente o **gerenciamento de comandas, pedidos, mesas e pagamentos**, buscando reduzir erros, agilizar o atendimento e facilitar a comunicação entre garçons, cozinha e caixa.

O projeto está sendo desenvolvido ao longo do semestre como parte das atividades acadêmicas da disciplina.

## 📖 Descrição

O projeto surgiu a partir da análise dos processos utilizados por uma pizzaria, onde foram identificados problemas relacionados ao controle manual de estoque e ao registro de pedidos em comandas de papel.

Entre os principais problemas identificados estão os erros de interpretação causados pela escrita manual, rasuras nas comandas, a possibilidade de perda de pedidos em períodos de grande movimento, a falta de organização das mesas disponíveis para reserva e a dificuldade de manter um histórico de pagamentos.

Como solução, o TudoNaMesa propõe um sistema integrado no qual os pedidos registrados pelos atendentes são encaminhados diretamente para a cozinha e associados a comandas digitais, com controle das mesas, das reservas e dos pagamentos.

> O controle de estoque, previsto no estudo de viabilidade, ficou **fora do escopo** do MVP (seção 1.7 da *Documentação de desenvolvimento*).

## ✨ Funcionalidades

As principais funcionalidades previstas para o projeto (histórias HU01–HU14) são:

* 🔐 Login por CPF com acesso conforme a função (garçom, caixa, cozinha e administrador);
* 👤 Cadastro de funcionários e de suas funções;
* 🍕 Cadastro do cardápio: itens, categorias e adicionais;
* 🪑 Cadastro de mesas e painel de mesas livres, ocupadas e reservadas;
* 📅 Reservas de mesas sem sobreposição de horários;
* 🧾 Criação de comandas de mesa e de balcão (pedidos online/retirada);
* 📝 Registro, edição e cancelamento de pedidos, com histórico;
* 👨‍🍳 Fila de pedidos da cozinha e alteração de status;
* 💰 Finalização de comandas e registro de pagamentos;
* 📊 Histórico de pagamentos e comandas encerradas.

As funcionalidades estão sujeitas a alterações caso seja necessário.

## 🛠️ Tecnologias Utilizadas

O projeto será desenvolvido utilizando:

* **HTML5** — estrutura das páginas;
* **CSS3** — estilização e construção da interface;
* **JavaScript** — funcionalidades e interações do sistema;
* **PHP 8.3** (procedural, sem frameworks) — desenvolvimento do Back-End e processamento das informações;
* **MariaDB 11.4** — banco de dados relacional;
* **Docker** — ambiente de desenvolvimento igual para toda a equipe.

Essas tecnologias podem mudar ao decorrer do desenvolvimento do projeto durante o semestre.

## 📚 Conceitos Praticados

Por se tratar de um projeto da disciplina de **Engenharia de Software II**, o desenvolvimento envolve não apenas programação, mas também a aplicação de conceitos relacionados ao processo de desenvolvimento de software.

Entre os principais conceitos trabalhados estão:

* Levantamento e análise de problemas;
* Identificação de requisitos;
* Definição de público-alvo e usuários;
* Definição de escopo;
* Desenvolvimento de MVP;
* Documentação de software;
* Modelagem e organização do sistema;
* Gerenciamento de configuração e versões;
* Desenvolvimento em equipe.

## 🚀 Como Executar

> **Status:** estrutura base pronta — login, permissões e cardápio funcionando de ponta a ponta.

```bash
cp .env.example .env          # ajuste as senhas
docker compose up --build
```

Acesse <http://localhost:8090> e entre com o CPF `000.000.000-00` e a senha `admin123` (a troca de senha é obrigatória no primeiro acesso).
Usuários de teste de cada função, comandos do dia a dia e problemas comuns estão em **[COMO-RODAR.md](COMO-RODAR.md)**.

## 🤖 Uso de Inteligência Artificial

Durante o desenvolvimento do projeto, ferramentas de **Inteligência Artificial** poderão ser utilizadas de forma responsável como recurso de apoio ao aprendizado e desenvolvimento.

A IA será utilizada principalmente para:

* Auxiliar na compreensão de conceitos desconhecidos;
* Apoiar a pesquisa e estudo de tecnologias;
* Auxiliar na implementação de recursos ainda não conhecidos pela equipe;
* Melhorar aspectos de organização e apresentação do sistema.

As soluções sugeridas serão analisadas, compreendidas, adaptadas e validadas pela equipe antes de serem incorporadas ao projeto.

## 📁 Estrutura do Projeto

```text
Tudo_Na_Mesa/
├── frontend/
│   ├── assets/            # CSS, JS e imagens compartilhados
│   └── features/          # uma pasta por tela (mesmos nomes dos módulos do backend)
├── backend/
│   ├── public/            # única entrada pública da API (/api)
│   └── src/
│       ├── core/          # HTTP, banco, sessão/permissões e roteador
│       ├── modules/       # handlers, regras e consultas por área do negócio
│       └── routes.php     # todas as rotas da API e quem pode acessá-las
├── database/init/         # schema e dados de teste (rodam na criação do banco)
├── docker/                # imagem PHP/Apache e configurações
├── docs/                  # arquitetura, especificação, fluxo de trabalho e ADRs
├── compose.yaml
└── GLOSSARY.md
```

Documentação técnica:

* [Entenda o projeto](docs/ENTENDA-O-PROJETO.md) — guia para quem está começando: o caminho de um dado, o mapa da codebase e por que a estrutura é assim (**comece por aqui se você é iniciante**);
* [Cartão de bolso](docs/CHEATSHEET.md) — resumo de uma página: fluxo, regras de ouro e comandos do dia a dia;
* [Roteiro de apresentação](docs/ROTEIRO-APRESENTACAO.md) — pauta de 40 min para apresentar o projeto ao time, com exercícios de onboarding;
* [Guia do desenvolvedor](docs/GUIA-DO-DESENVOLVEDOR.md) — como tudo funciona, com exemplos e um passo a passo para implementar uma HU;
* [Arquitetura](docs/arquitetura-inicial.md) — como o código é organizado e as boas práticas adotadas;
* [Especificação](docs/ESPECIFICACAO.md) — permissões, endpoints, regras, alterações da modelagem e pontos em aberto;
* [Fluxo de desenvolvimento](docs/fluxo-de-desenvolvimento.md) — branches, commits e pull requests;
* [Decisões e trade-offs](docs/DECISOES-E-TRADE-OFFS.md) — o que poderíamos ter escolhido no lugar, o preço de cada escolha e quando rever;
* [Melhorias e ideias](docs/MELHORIAS-E-IDEIAS.md) — o que poderíamos fazer diferente ou adicionar, com roteiro por sprint e exemplos testados;
* [Decisões de arquitetura (ADRs)](docs/adr/) e [glossário](GLOSSARY.md).

## 🎯 Aprendizados

O desenvolvimento do TudoNaMesa proporciona a aplicação prática dos conhecimentos adquiridos na disciplina de **Engenharia de Software II**, desde a identificação de um problema real até a definição de uma solução computacional.

Além dos conhecimentos técnicos, o projeto também permite desenvolver habilidades relacionadas ao **trabalho em equipe, organização, documentação, planejamento e desenvolvimento de um sistema de forma estruturada**.

Entre os benefícios esperados para a solução estão a redução de erros e perdas de pedidos, maior agilidade no atendimento, a organização das mesas e reservas e a centralização das informações de comandas e pagamentos.

## 👨‍💻 Equipe

Projeto desenvolvido por acadêmicos do curso de **Análise e Desenvolvimento de Sistemas — FATEC Ourinhos**:

* **Carlos Eduardo de Andrade Venancio**
* **Gabriel Lucrécio da Costa**
* **Lavínia Nardo Inocencio**
* **Ana Luisa Luvisoto**
* **Gabriel Asperti Coy**

Projeto desenvolvido para a disciplina de **Engenharia de Software II — 2026**.

---

📌 **Status do projeto:** Em desenvolvimento
🎓 **Projeto acadêmico — FATEC Ourinhos**
📅 **Versão:** 1.0
