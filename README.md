# 🍕 TudoNaMesa

Sistema de gerenciamento para pizzarias, desenvolvido como projeto acadêmico para a disciplina de **Engenharia de Software II** da **FATEC Ourinhos**.

O **TudoNaMesa** tem como proposta centralizar e integrar processos essenciais de uma pizzaria, principalmente o **gerenciamento de estoque e pedidos**, buscando reduzir erros, agilizar o atendimento e facilitar a comunicação entre garçons, cozinha e caixa.

O projeto está sendo desenvolvido ao longo do semestre como parte das atividades acadêmicas da disciplina.

## 📖 Descrição

O projeto surgiu a partir da análise dos processos utilizados por uma pizzaria, onde foram identificados problemas relacionados ao controle manual de estoque e ao registro de pedidos em comandas de papel.

Entre os principais problemas identificados estão a falta de controle adequado do estoque, erros de interpretação causados pela escrita manual, rasuras nas comandas e a possibilidade de perda de pedidos em períodos de grande movimento.

Como solução, o TudoNaMesa propõe um sistema integrado no qual os pedidos registrados pelos atendentes sejam encaminhados diretamente para a cozinha e associados a comandas digitais, enquanto o estoque também é gerenciado pelo sistema.

## ✨ Funcionalidades

As principais funcionalidades previstas para o projeto são:

* 📦 Visualização do estoque;
* ✏️ Alteração do estoque;
* 📝 Registro de pedidos;
* 👀 Visualização dos pedidos;
* 🔄 Alteração do status dos pedidos;
* 💰 Finalização de comandas;
* 📋 Cardápio interativo nas comandas;
* 👤 Cadastro de funções;
* 🍕 Cadastro de produtos;
* 🧾 Criação de comandas.

As funcionalidades estão sujeitas a alterações caso seja necessario.

## 🛠️ Tecnologias Utilizadas

O projeto será desenvolvido utilizando:

* **HTML5** — estrutura das páginas;
* **CSS3** — estilização e construção da interface;
* **JavaScript** — funcionalidades e interações do sistema;
* **PHP** — desenvolvimento do Back-End e processamento das informações.
* **Docker** — ambiente de desenvolvimento reproduzível;
* **MariaDB** — banco de dados relacional.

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

> **Status:** Estrutura inicial configurada.

1. Instale o Docker com Docker Compose.
2. Crie seu arquivo local de ambiente: `cp .env.example .env`.
3. Ajuste as senhas no `.env`.
4. Execute `docker compose up --build`.
5. Acesse `http://localhost:8090` e confira a API em `http://localhost:8090/api/health`.

Se a porta 8090 já estiver ocupada, escolha outra no campo `WEB_PORT` do `.env`.

Para parar o ambiente, use `docker compose down`. Os dados do MariaDB permanecem no volume local.

## 🤖 Uso de Inteligência Artificial

Durante o desenvolvimento do projeto, ferramentas de **Inteligência Artificial** poderão ser utilizadas de forma responsável como recurso de apoio ao aprendizado e desenvolvimento.

A IA será utilizada principalmente para:

* Auxiliar na compreensão de conceitos desconhecidos;
* Apoiar a pesquisa e estudo de tecnologias;
* Auxiliar na implementação de recursos ainda não conhecidos pela equipe;
* Melhorar aspectos de organização e apresentação do sistema.

As soluções sugeridas serão analisadas, compreendidas, adaptadas e validadas pela equipe antes de serem incorporadas ao projeto.

## 📁 Estrutura do Projeto

A estrutura do projeto ainda está em desenvolvimento e poderá sofrer alterações conforme novas funcionalidades forem implementadas.

Uma estrutura inicial prevista é:

```text
TudoNaMesa/
├── frontend/              # páginas HTML e assets, por funcionalidade
├── backend/
│   ├── public/            # entrada pública da API
│   └── src/modules/       # handlers, regras e consultas por domínio
├── database/init/         # schema executado no primeiro start do MariaDB
├── docker/                # imagem PHP/Apache e configuração do servidor
├── docs/                  # arquitetura e decisões (ADRs)
├── compose.yaml
└── GLOSSARY.md
```

Veja [a arquitetura inicial](docs/arquitetura-inicial.md), o [glossário](GLOSSARY.md) e as [decisões de arquitetura](docs/adr/).
O fluxo de branches e commits do grupo está em [fluxo de desenvolvimento](docs/fluxo-de-desenvolvimento.md).

## 🎯 Aprendizados

O desenvolvimento do TudoNaMesa proporciona a aplicação prática dos conhecimentos adquiridos na disciplina de **Engenharia de Software II**, desde a identificação de um problema real até a definição de uma solução computacional.

Além dos conhecimentos técnicos, o projeto também permite desenvolver habilidades relacionadas ao **trabalho em equipe, organização, documentação, planejamento e desenvolvimento de um sistema de forma estruturada**.

Entre os benefícios esperados para a solução estão a redução de erros nos pedidos, o controle de estoque em tempo real, maior agilidade no atendimento e a centralização das informações de vendas, estoque e comandas.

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
