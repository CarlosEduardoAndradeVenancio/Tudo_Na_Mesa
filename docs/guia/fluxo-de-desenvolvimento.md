# Fluxo de desenvolvimento

## Branches

- `main`: versão estável e pronta para entrega. Não recebe commits diretos.
- `dev`: branch de integração do grupo. As funcionalidades concluídas entram aqui antes de seguir para `main`.
- `feature/<modulo>-<resumo>`: uma funcionalidade, criada a partir de `dev`. Ex.: `feature/comandas-abertura`.
- `fix/<modulo>-<resumo>`: correção de um erro. Ex.: `fix/pedidos-status`.
- `docs/<resumo>` e `chore/<resumo>`: só documentação ou só configuração. Ex.: `docs/regras-reserva`.

Uma branch = uma história (ou parte dela). Branches pequenas são revisadas mais rápido e geram menos conflito.

## Rotina para uma tarefa

```bash
# começar na integração atual
git switch dev
git pull

# criar uma tarefa
git switch -c feature/comandas-abertura

# depois de alterar e testar
git add caminho/do/arquivo
git commit -m "feat(comandas): cria abertura de comanda"
git push -u origin feature/comandas-abertura
```

Se a `dev` andou enquanto você trabalhava, traga as mudanças antes de abrir o PR:

```bash
git switch dev && git pull
git switch feature/comandas-abertura
git merge dev        # resolva os conflitos, teste de novo e faça push
```

## Pull Request

Abra o PR da sua branch para `dev`, com a HU no título (ex.: `HU04 — Abertura de comandas`). **Outra pessoa do grupo** revisa e aprova antes do merge. Ao fim de cada sprint, ou quando a versão estiver estável, abra um PR de `dev` para `main`.

### Checklist do autor (copie na descrição do PR)

```markdown
- [ ] Testei no Docker os critérios de aceitação da HU (CAxx)
- [ ] A rota nova está em routes.php com as funções certas e a tela em TELAS (navegacao.js)
- [ ] Sem SQL em handlers.php e sem HTTP/SQL em rules.php
- [ ] SQL só com parâmetros (?), nunca concatenando valores
- [ ] Operações com mais de uma escrita usam transacao()
- [ ] Dados da API exibidos com textContent (nunca innerHTML)
- [ ] Mudança no schema registrada na seção 6 da especificacao.md
- [ ] Nenhuma senha, .env ou dado real no commit
```

### O que olhar ao revisar

- A regra está no `rules.php` do módulo certo? O handler ficou curto?
- Quem não tem a função recebe 403? E sem login, 401?
- Os casos de erro dos casos de uso (fluxos alternativos FAxx) devolvem mensagem clara?
- O nome das coisas segue o [glossário](../referencia/glossario.md)?

## Padrão de commits

Mensagens curtas, específicas e em português, no formato:

```text
tipo(área): descrição da alteração
```

| Tipo | Uso | Exemplo |
| --- | --- | --- |
| `feat` | nova funcionalidade | `feat(cardapio): cadastra item do cardápio` |
| `fix` | correção | `fix(reservas): impede sobreposição de horário` |
| `docs` | documentação | `docs: atualiza regras de negócio` |
| `style` | CSS, HTML ou aparência sem mudar regra | `style(login): ajusta contraste do formulário` |
| `refactor` | reorganização sem alterar o comportamento | `refactor(pedidos): separa validações` |
| `chore` | configuração e manutenção | `chore(docker): atualiza imagem do PHP` |

A área é o nome do módulo (`comandas`, `pedidos`…) ou de uma parte técnica (`docker`, `banco`, `estrutura`).

Não inclua senhas, `.env`, dados reais de clientes ou dumps do banco nos commits.
