# Roteiro de apresentação — TudoNaMesa para o time

Pauta de **40 minutos** para apresentar o projeto a quem está começando. A ideia não é ensinar tudo, e sim dar o **mapa**: onde ficam as coisas, por onde um dado passa e como vamos trabalhar.

- **Antes da reunião:** rode `docker compose up --build` e deixe o projeto aberto no navegador.
- **Material de apoio:** [`ENTENDA-O-PROJETO.md`](ENTENDA-O-PROJETO.md) e [`CHEATSHEET.md`](CHEATSHEET.md).
- **Sugestão:** compartilhe a tela e vá abrindo os arquivos conforme fala.

---

## 0–5 min — O problema e a solução

**Fale:**
> "Hoje a pizzaria anota pedidos em papel. A letra é difícil, a comanda se perde e o garçom não sabe quando o prato fica pronto. O TudoNaMesa troca o papel por um sistema: o garçom lança o pedido, a cozinha vê a fila e o caixa fecha a conta."

**Mostre:** o README (lista de funcionalidades) e a tela de login rodando.

**Ideia-chave:** não estamos fazendo "um site"; estamos resolvendo um problema real.

---

## 5–10 min — As quatro peças

**Fale (analogia do restaurante):**

| Peça | No projeto |
| --- | --- |
| Salão | Frontend (o que aparece na tela) |
| Garçom | API (leva e traz os dados) |
| Cozinha | Backend (decide e aplica as regras) |
| Despensa | Banco de dados (guarda tudo) |

> "O salão nunca entra na despensa. O frontend nunca fala direto com o banco: ele pede ao garçom (API), e a cozinha (backend) busca os dados."

**Mostre:** o diagrama da seção 2 do `ENTENDA-O-PROJETO.md`.

---

## 10–20 min — Demo: o caminho de um dado

**Objetivo:** provar que não é mágica; é um caminho.

1. Abra a tela de **Cardápio** no navegador.
2. Abra o **DevTools (F12) → Network** e recarregue.
3. Clique na requisição **`/api/cardapio`**:
   - mostre o **Request** (GET) e o **Response** (JSON com `itens`).
4. Abra os arquivos, nesta ordem:
   - `frontend/features/cardapio/index.js` → `api('/cardapio')`
   - `backend/public/index.php` → porta de entrada
   - `backend/src/routes.php` → a rota e a permissão
   - `backend/src/modules/cardapio/handlers.php` → recebe e responde
   - `backend/src/modules/cardapio/queries.php` → o `SELECT`
5. Volte ao navegador e mostre a tabela desenhada.

**Fale:**
> "O clique virou uma requisição; a requisição virou uma rota; a rota chamou um handler; o handler chamou uma consulta; o banco devolveu linhas; e o JavaScript desenhou com `textContent`. Esse é o caminho de quase tudo no sistema."

**Se sobrar tempo:** mostre o login e explique o cookie de sessão (seção 3.2 do guia).

---

## 20–28 min — Mapa da codebase

**Fale:**
> "A estrutura é a mesma em todos os módulos. Quando você aprende um, aprende todos."

**Mostre:** a árvore de pastas e a tabela "onde eu coloco meu código" (seção 4 do guia).

**Explique os três arquivos de um módulo:**
- `handlers.php` — recebe a requisição e devolve a resposta;
- `rules.php` — decide (sem HTTP e sem SQL);
- `queries.php` — o único lugar com SQL.

> "Não é para decorar: é para saber onde olhar. Se é SQL, está em `queries.php`. Se é regra, está em `rules.php`."

---

## 28–34 min — Por que não só arquivos PHP soltos?

**Fale:**
> "Dá para fazer o projeto em um arquivo por página, com HTML, SQL e regra juntos. Funciona no começo, mas quando o time cresce vira uma bola de neve: código repetido, difícil de achar, risco de segurança e conflito no Git."

**Mostre:** o exemplo "antes/depois" da seção 5 do guia.

**Liste o que ganhamos:**
- segurança centralizada (SQL com `?`, `textContent`, permissão no roteador);
- todo mundo acha as coisas;
- PRs pequenos e fáceis de revisar;
- menos conflito no Git;
- aprendizado de conceitos usados no mercado.

**Seja honesto:**
> "O preço é ter mais arquivos e seguir regras. A curva inicial parece maior, mas é curta — e evita que o projeto vire uma bagunça."

---

## 34–40 min — Como trabalhamos + tarefa de casa

**Explique o fluxo Git:**

```text
dev → branch feature/... → commits pequenos → push → PR → revisão → merge
```

**Mostre:** a seção 7 do guia e o `fluxo-de-desenvolvimento.md`.

**Tarefa de casa (onboarding):** os exercícios abaixo.

---

## Exercícios de onboarding

Faça em dupla ou em grupo, no próprio repositório. A ideia é **ler e rastrear**, não implementar.

### Exercício 1 — Rodar o projeto
- Siga o [`COMO-RODAR.md`](../COMO-RODAR.md).
- Faça login com o administrador (`000.000.000-00` / `admin123`) e troque a senha.
- **Entregue:** um print da tela inicial logada.

### Exercício 2 — Rastrear o `/api/saude`
- Abra <http://localhost:8090/api/saude> no navegador.
- Encontre, no código, os 4 pontos: a rota, o handler, a consulta e a resposta.
- **Entregue:** o caminho dos arquivos e a linha de cada um.

### Exercício 3 — Rastrear o cardápio
- Abra a tela de Cardápio e o DevTools (Network).
- Siga o caminho do clique até o banco, como na demo.
- **Entregue:** uma lista numerada dos arquivos por onde o dado passou.

### Exercício 4 — Onde eu colocaria?
Responda sem olhar o guia (depois confira):
1. Um `SELECT` novo para listar mesas.
2. A regra "não pode haver duas reservas no mesmo horário".
3. Um endpoint `GET /mesas`.
4. Uma tela nova de relatórios.
5. Uma cor nova usada em todas as telas.

**Gabarito:** 1. `queries.php` de `mesas`; 2. `rules.php` de `reservas`; 3. handler em `mesas/handlers.php` + linha em `routes.php`; 4. `frontend/features/relatorios/` + `TELAS`; 5. `frontend/assets/css/global.css`.

### Exercício 5 — Primeiro commit (em uma branch de teste)
- Crie uma branch `docs/onboarding-<seu-nome>`.
- Corrija um erro de português ou acrescente uma linha em um arquivo de documentação.
- Faça `git add`, `git commit -m "docs: ..."` e `git push`.
- **Entregue:** o link do commit. (Não abra PR sem combinar.)

### Exercício 6 — Segurança na prática
- Explique, com suas palavras, por que usamos `?` no SQL e `textContent` no lugar de `innerHTML`.
- **Entregue:** duas frases para cada um.

---

## Checklist do primeiro dia

- [ ] O projeto sobe com `docker compose up --build`
- [ ] Consigo fazer login e sair
- [ ] Sei abrir o DevTools e ver uma requisição da API
- [ ] Sei em qual arquivo está o SQL de um módulo
- [ ] Sei em qual arquivo está a regra de negócio
- [ ] Sei criar uma branch, commitar e dar push
- [ ] Li o `ENTENDA-O-PROJETO.md` até a seção 5
